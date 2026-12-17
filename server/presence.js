// A foreground client reports activity regardless of single-/multiplayer mode.
// A session by itself is not evidence that the game is currently open.
export const ACTIVE_WINDOW_MS=60000;
export const ACTIVITY_SCHEMA="CREATE TABLE IF NOT EXISTS axt_player_activity (account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, last_active_at INTEGER NOT NULL)";
const schema=[ACTIVITY_SCHEMA,"CREATE INDEX IF NOT EXISTS axt_player_activity_time ON axt_player_activity(last_active_at)","CREATE TABLE IF NOT EXISTS axt_player_presence (token_hash TEXT NOT NULL REFERENCES account_sessions(token_hash) ON DELETE CASCADE, client_id TEXT NOT NULL, seq INTEGER NOT NULL, active INTEGER NOT NULL, last_seen_at INTEGER NOT NULL, PRIMARY KEY(token_hash,client_id))","CREATE INDEX IF NOT EXISTS axt_player_presence_time ON axt_player_presence(last_seen_at)"];
const ready=new WeakMap();
function ensure(db){if(!ready.has(db)){ready.set(db,db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{ready.delete(db);throw e;}));}return ready.get(db);}
// Token hash and account ID come from the already authenticated server session.
export async function reportPresence(db,sessionHash,accountId,args,now=Date.now()){
 if(typeof args.clientId!=="string"||!/^[a-zA-Z0-9-]{12,80}$/.test(args.clientId)||!Number.isSafeInteger(args.seq)||args.seq<1||typeof args.active!=="boolean")return {status:400,data:{error:"Ungültige Aktivitätsmeldung."}};
 await ensure(db);
 await db.batch([
  db.prepare("INSERT INTO axt_player_presence(token_hash,client_id,seq,active,last_seen_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM account_sessions WHERE token_hash=? AND account_id=? AND expires_at>?) ON CONFLICT(token_hash,client_id) DO UPDATE SET seq=excluded.seq,active=excluded.active,last_seen_at=excluded.last_seen_at WHERE excluded.seq>axt_player_presence.seq").bind(sessionHash,args.clientId,args.seq,args.active?1:0,now,sessionHash,accountId,now),
  db.prepare("INSERT INTO axt_player_activity(account_id,last_active_at) SELECT ?,? WHERE EXISTS(SELECT 1 FROM axt_player_presence WHERE token_hash=? AND client_id=? AND seq=? AND active=1 AND last_seen_at=?) ON CONFLICT(account_id) DO UPDATE SET last_active_at=MAX(axt_player_activity.last_active_at,excluded.last_active_at)").bind(accountId,now,sessionHash,args.clientId,args.seq,now),
  db.prepare("DELETE FROM axt_player_presence WHERE last_seen_at<?").bind(now-300000)
 ]);
 return {status:200,data:{ok:true}};
}
export async function activePlayers(db,ids,now=Date.now()){
 if(!ids.length)return new Set();await ensure(db);
 const {results}=await db.prepare("SELECT DISTINCT s.account_id FROM axt_player_presence p JOIN account_sessions s ON s.token_hash=p.token_hash WHERE p.active=1 AND p.last_seen_at>? AND p.last_seen_at<=? AND s.expires_at>? AND s.account_id IN ("+ids.map(()=>"?").join(",")+")").bind(now-ACTIVE_WINDOW_MS,now,now,...ids).all();
 return new Set(results.map(r=>r.account_id));
}
export async function withPresence(db,players){
 try{const active=await activePlayers(db,players.map(p=>p.id));return players.map(p=>({...p,active:!p.banUntil&&active.has(p.id)}));}catch{return players.map(p=>({...p,active:null}));}
}
