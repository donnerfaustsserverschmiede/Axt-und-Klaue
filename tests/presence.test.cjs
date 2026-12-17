const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
function setup(){const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY, login_name TEXT, profile_json TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE account_sessions(token_hash TEXT PRIMARY KEY,account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,expires_at INTEGER); INSERT INTO accounts VALUES (\'a\',\'Jarl A\',\'{}\',CURRENT_TIMESTAMP),(\'b\',\'Jarl B\',\'{}\',CURRENT_TIMESTAMP)');const db={prepare(q){let a=[];return{bind(...v){a=v;return this},async all(){return {results:sql.prepare(q).all(...a)}},async first(){return sql.prepare(q).get(...a)||null},async run(){return {meta:sql.prepare(q).run(...a)}}}},async batch(stmts){sql.exec('BEGIN');try{const rows=[];for(const s of stmts)rows.push(await s.run());sql.exec('COMMIT');return rows}catch(e){sql.exec('ROLLBACK');throw e}}};return {db,sql};}
const report=(clientId,seq,active=true)=>({clientId,seq,active});
test('presence requires foreground heartbeat, handles multiple devices, background, stale requests, session expiry and logout',async()=>{
 const {reportPresence,activePlayers,withPresence,ACTIVE_WINDOW_MS}=await import('../server/presence.js');const {db,sql}=setup(),now=100000000;
 sql.prepare('INSERT INTO account_sessions VALUES(?,?,?)').run('s1','a',now+600000);sql.prepare('INSERT INTO account_sessions VALUES(?,?,?)').run('s2','a',now+600000);sql.prepare('INSERT INTO account_sessions VALUES(?,?,?)').run('sb','b',now+600000);
 const ids=['a','b'];assert.deepEqual([...await activePlayers(db,ids,now)],[]);
 assert.equal((await reportPresence(db,'s1','a',report('client-instance-1',1),now)).status,200);
 assert.deepEqual([...await activePlayers(db,ids,now)],['a']);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axt_player_activity').get().n,1);
 await reportPresence(db,'s1','a',report('client-instance-2',1),now+1000);
 await reportPresence(db,'s1','a',report('client-instance-1',2,false),now+2000);
 assert.equal((await activePlayers(db,ids,now+2000)).has('a'),true);
 await reportPresence(db,'s1','a',report('client-instance-2',2,false),now+3000);
 assert.equal((await activePlayers(db,ids,now+3000)).has('a'),false);
 await reportPresence(db,'s1','a',report('client-instance-2',1,true),now+4000);
 assert.equal((await activePlayers(db,ids,now+4000)).has('a'),false);
 assert.equal(sql.prepare('SELECT last_active_at FROM axt_player_activity WHERE account_id=?').get('a').last_active_at,now+1000);
 await reportPresence(db,'s2','a',report('client-instance-3',1),now+5000);
 assert.equal((await activePlayers(db,ids,now+5000+ACTIVE_WINDOW_MS)).has('a'),false);
 await reportPresence(db,'sb','b',report('client-instance-4',1),now+5000);
 sql.prepare('DELETE FROM account_sessions WHERE token_hash=?').run('sb');assert.equal((await activePlayers(db,ids,now+5000)).has('b'),false);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM axt_player_activity').get().n,2);
 assert.equal((await reportPresence(db,'s1','a',report('bad',1),now)).status,400);
 assert.equal((await withPresence(db,[{id:'a',banUntil:1}]))[0].active,false);sql.close();
});
test('moderation label distinguishes presence and sanctions; missing status is never active',()=>{
 const {presenceLabel}=require('../public/moderation-view.js');assert.equal(presenceLabel({active:true}).text,'Aktiv');assert.equal(presenceLabel({active:true,timeoutUntil:100}).text,'Aktiv');assert.equal(presenceLabel({active:true,banUntil:-1}).text,'Nicht aktiv');assert.equal(presenceLabel({active:false}).text,'Nicht aktiv');assert.equal(presenceLabel({}).text,'Status unbekannt');
});
