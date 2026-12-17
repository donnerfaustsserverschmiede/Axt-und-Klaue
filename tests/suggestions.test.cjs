const test=require('node:test'),assert=require('node:assert/strict'),{DatabaseSync}=require('node:sqlite');
function setup(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY, login_name TEXT NOT NULL); INSERT INTO accounts VALUES (\'a\',\'Jarl A\'), (\'b\',\'Jarl B\')');
 const db={prepare(q){let args=[];return{bind(...a){args=a;return this},async run(){return {meta:sqlite.prepare(q).run(...args)}},async all(){return {results:sqlite.prepare(q).all(...args)}},async first(){return sqlite.prepare(q).get(...args)||null}}},async batch(stmts){return Promise.all(stmts.map(s=>s.run()))}};return {db,sqlite};
}
const actor=id=>({id,name:'name'}),example={action:'suggestionsSubmit',id:'suggestion-0001',title:'Neuer Modus',body:'Ich wünsche mir einen weiteren Modus.'};
test('suggestions are saved once, scoped to the submitting account, visible to admins only on review',async()=>{
 const {suggestionsAction,ensureSuggestions,suggestionAccountStatements}=await import('../server/suggestions.js');const {db,sqlite}=setup();
 const call=(id,role,args,now=100000000)=>suggestionsAction(db,actor(id),role,args,now);
 assert.equal((await call('a','player',example)).status,201);assert.equal((await call('a','player',example)).status,200);
 assert.equal((await call('a','player',{...example,title:'changed'})).status,409);
 assert.equal((await call('b','player',{action:'suggestionsList'})).data.suggestions.length,0);
 const own=(await call('a','player',{action:'suggestionsList'})).data;assert.equal(own.suggestions.length,1);assert.equal(own.suggestions[0].author,'Jarl A');assert.equal(own.canReview,false);
 assert.equal((await call('b','player',{action:'suggestionsReview'})).status,403);
 assert.equal((await call('b','moderator',{action:'suggestionsReview'})).status,403);
 assert.equal((await call('b','admin',{action:'suggestionsReview'})).data.suggestions.length,1);
 assert.equal((await call('b','master',{action:'suggestionsReview'})).data.canReview,true);
 assert.equal((await call('a','player',{...example,title:' ' })).status,400);
 assert.equal((await call('a','player',{...example,body:'a'.repeat(801)})).status,400);
 for(let i=2;i<=5;i++)assert.equal((await call('a','player',{...example,id:`suggestion-000${i}`})).status,201);
 assert.equal((await call('a','player',{...example,id:'suggestion-0006'})).status,429);
 assert.equal((await call('a','player',{...example,id:'suggestion-0006'},200000000)).status,201);
 await ensureSuggestions(db);await db.batch(suggestionAccountStatements(db,'a'));assert.equal((await call('a','player',{action:'suggestionsList'})).data.suggestions.length,0);sqlite.close();
});
test('suggestion lists page without exposing account IDs',async()=>{
 const {suggestionsAction}=await import('../server/suggestions.js');const {db,sqlite}=setup();
 for(let i=0;i<30;i++)assert.equal((await suggestionsAction(db,actor('a'),'player',{...example,id:`suggestion-${String(i).padStart(3,'0')}`},100000000+i*86400000)).status,201);
 const first=(await suggestionsAction(db,actor('b'),'admin',{action:'suggestionsReview'})).data,second=(await suggestionsAction(db,actor('b'),'admin',{action:'suggestionsReview',offset:25})).data;
 assert.equal(first.suggestions.length,25);assert.equal(first.hasMore,true);assert.equal(second.suggestions.length,5);assert.equal(second.hasMore,false);assert.equal(Object.hasOwn(first.suggestions[0],'account_id'),false);sqlite.close();
});
test('all players see public suggestions and vote once per account; earlier private suggestions remain private',async()=>{
 const {suggestionsAction,suggestionAccountStatements}=await import('../server/suggestions.js');const {db,sqlite}=setup();
 const call=(id,args,role='player')=>suggestionsAction(db,actor(id),role,args,100000000);
 assert.equal((await call('a',example)).status,201);
 const publicSuggestion={...example,action:'suggestionsSubmitPublic',id:'community-0001'};
 assert.equal((await call('a',publicSuggestion)).status,201);
 assert.equal((await call('a',{action:'suggestionsList'})).data.suggestions.length,2);
 const list=async id=>(await call(id,{action:'suggestionsCommunity'})).data.suggestions;
 assert.equal((await list('b')).length,1);assert.equal((await list('b'))[0].id,publicSuggestion.id);
 const vote=(account,value,id=publicSuggestion.id)=>call(account,{action:'suggestionsVote',id,value});
 assert.equal((await vote('b',1,example.id)).status,404);assert.equal((await vote('b',2)).status,400);
 assert.equal((await vote('a',1)).data.suggestion.yesVotes,1);assert.equal((await vote('a',1)).data.suggestion.yesVotes,1);
 let row=(await vote('b',-1)).data.suggestion;assert.equal(row.yesVotes,1);assert.equal(row.noVotes,1);assert.equal(row.myVote,-1);
 row=(await vote('b',1)).data.suggestion;assert.equal(row.yesVotes,2);assert.equal(row.noVotes,0);assert.equal(row.myVote,1);
 row=(await vote('b',0)).data.suggestion;assert.equal(row.yesVotes,1);assert.equal(row.noVotes,0);assert.equal(row.myVote,0);assert.equal((await list('a'))[0].myVote,1);
 assert.equal((await list('b'))[0].myVote,0);assert.equal((await call('b',{action:'suggestionsList'})).data.suggestions.length,0);
 await db.batch(suggestionAccountStatements(db,'a'));assert.equal((await list('b')).length,0);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM axt_suggestion_votes').get().n,0);sqlite.close();
});
