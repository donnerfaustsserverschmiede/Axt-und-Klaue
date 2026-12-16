import {getClan} from "./clans.js";
import {friendView} from "./friends.js";

const LANGUAGES=new Set(["de","en","fr","es","it","pt","nl","pl","tr","ru","uk","da","sv","no","fi","ar","zh","ja","ko","other"]);
const KEEP_MS=30*86400000, MAX_ROOM=200, PAGE=60;
const err=(status,error)=>({status,data:{error}});
const ok=data=>({status:200,data});
const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(id);
const validClientId=id=>typeof id==="string"&&/^[a-zA-Z0-9-]{8,80}$/.test(id);
const validText=text=>typeof text==="string"&&text.trim().length>0&&text.length<=500&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text);
const keyForPrivate=(a,b)=>[a,b].sort().join(":");
function scope(clans,friends,actor,args){
 switch(args.channel){
 case "global":return {channel:"global",room:"global",title:"Global",recipient:null};
 case "language":return LANGUAGES.has(args.language)?{channel:"language",room:args.language,title:args.language,recipient:null}:null;
 case "clan":{const clan=getClan(clans,actor.id);return clan?{channel:"clan",room:clan.id,title:clan.name,recipient:null}:false}
 case "private":{const target=args.targetId;
   return validId(target)&&target!==actor.id&&args.target?.id===target&&typeof args.target.name==="string"?{channel:"private",room:keyForPrivate(actor.id,target),title:args.target.name,recipient:target}:false}
 default:return null;
 }
}

export class ChatStore{
 constructor(sql){
  if(!sql)throw Error("Chat-Datenbank nicht verfügbar");
  this.sql=sql;
  sql.exec("CREATE TABLE IF NOT EXISTS axt_chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, channel TEXT NOT NULL, room TEXT NOT NULL, author_id TEXT NOT NULL, author_name TEXT NOT NULL, recipient_id TEXT, recipient_name TEXT, message TEXT NOT NULL, at INTEGER NOT NULL, client_id TEXT NOT NULL, UNIQUE(author_id,client_id))");
  sql.exec("CREATE INDEX IF NOT EXISTS axt_chat_room ON axt_chat_messages(channel,room,id)");
  sql.exec("CREATE INDEX IF NOT EXISTS axt_chat_author_time ON axt_chat_messages(author_id,at)");
  sql.exec("CREATE INDEX IF NOT EXISTS axt_chat_time ON axt_chat_messages(at)");
  sql.exec("CREATE INDEX IF NOT EXISTS axt_chat_recipient ON axt_chat_messages(recipient_id)");
  sql.exec("CREATE TABLE IF NOT EXISTS axt_chat_private_read (reader_id TEXT NOT NULL, sender_id TEXT NOT NULL, last_id INTEGER NOT NULL, PRIMARY KEY(reader_id,sender_id))");
 }
 rows(query,...args){return this.sql.exec(query,...args).toArray()}
 deleteAccount(id){this.sql.exec("DELETE FROM axt_chat_messages WHERE author_id=? OR recipient_id=?",id,id);this.sql.exec("DELETE FROM axt_chat_private_read WHERE reader_id=? OR sender_id=?",id,id)}
 unread(actor,now){
  const unreadByPlayer=this.rows("SELECT m.author_id AS id, COUNT(*) AS count FROM axt_chat_messages m LEFT JOIN axt_chat_private_read r ON r.reader_id=m.recipient_id AND r.sender_id=m.author_id WHERE m.channel='private' AND m.recipient_id=? AND m.at>=? AND m.id>COALESCE(r.last_id,0) GROUP BY m.author_id",actor.id,now-KEEP_MS);
  return {privateUnread:unreadByPlayer.reduce((sum,row)=>sum+Number(row.count),0),unreadByPlayer:unreadByPlayer.map(row=>({id:row.id,count:Number(row.count)}))};
 }
 read(actor,s,args,now){
  const roomKey=s.channel+":"+s.room;
  const after=args.roomKey===roomKey&&Number.isSafeInteger(args.after)&&args.after>0?args.after:0;
  // Latest messages are bounded; delta reads take new messages in ascending order.
  const columns="id,author_id,author_name,message,at";
  const recent=this.rows("SELECT "+columns+" FROM axt_chat_messages WHERE channel=? AND room=? AND at>=? ORDER BY id DESC LIMIT ?",s.channel,s.room,now-KEEP_MS,PAGE);
  const items=recent.reverse().filter(row=>row.id>after).map(r=>({id:r.id,name:r.author_name,playerId:r.author_id,message:r.message,at:r.at,mine:r.author_id===actor.id}));
  if(s.channel==="private"){
   const seen=recent.filter(r=>r.author_id===s.recipient).at(-1)?.id;
   if(seen)this.sql.exec("INSERT INTO axt_chat_private_read(reader_id,sender_id,last_id) VALUES(?,?,?) ON CONFLICT(reader_id,sender_id) DO UPDATE SET last_id=MAX(last_id,excluded.last_id)",actor.id,s.recipient,seen);
  }
  return {roomKey,title:s.title,messages:items,visibleIds:recent.map(r=>r.id),visibleAuthors:[...new Set(recent.map(r=>r.author_id))],reset:after===0||!!(recent.length&&after<recent[0].id&&recent.length===PAGE),...this.unread(actor,now)};
 }
 action(clans,friends,actor,args,now=Date.now()){
  if(!validId(actor?.id)||typeof actor.name!=="string")return err(401,"Anmeldung erforderlich.");
  if(args.action==="contacts"){
   const clan=getClan(clans,actor.id);
   const entries=this.rows("SELECT CASE WHEN author_id=? THEN recipient_id ELSE author_id END AS partner_id, CASE WHEN author_id=? THEN recipient_name ELSE author_name END AS partner_name, MAX(at) AS lastAt FROM axt_chat_messages WHERE channel='private' AND (author_id=? OR recipient_id=?) AND at>=? GROUP BY partner_id ORDER BY lastAt DESC LIMIT 100",actor.id,actor.id,actor.id,actor.id,now-KEEP_MS);
   const contacts=new Map(entries.map(v=>[v.partner_id,{id:v.partner_id,name:v.partner_name,lastAt:v.lastAt}]));
   for(const f of friendView(friends,actor,now).friends)if(!contacts.has(f.id))contacts.set(f.id,{id:f.id,name:f.name});
   return ok({clan:clan?{name:clan.name}:null,contacts:[...contacts.values()],...this.unread(actor,now)});
  }
  if(!["read","send"].includes(args.action))return err(400,"Unbekannte Chat-Aktion.");
  const s=scope(clans,friends,actor,args);
  if(s===false)return err(403,args.channel==="clan"?"Du bist derzeit in keinem Clan.":"Spieler nicht verfügbar.");
  if(!s)return err(400,"Ungültiger Chatkanal.");
  if(args.action==="send"){
   if(!validText(args.message)||!validClientId(args.clientId))return err(400,"Bitte eine Nachricht mit 1–500 Zeichen eingeben.");
   const existing=this.rows("SELECT channel,room,message FROM axt_chat_messages WHERE author_id=? AND client_id=?",actor.id,args.clientId)[0];
   if(existing){
    if(existing.channel!==s.channel||existing.room!==s.room||existing.message!==args.message.trim())return err(409,"Nachrichten-ID bereits verwendet.");
    return ok(this.read(actor,s,args,now));
   }
   const rate=this.rows("SELECT COUNT(*) AS n FROM axt_chat_messages WHERE author_id=? AND at>=?",actor.id,now-10000)[0].n;
   if(rate>=5)return err(429,"Bitte warte einen Moment, bevor du erneut schreibst.");
   this.sql.exec("INSERT INTO axt_chat_messages(channel,room,author_id,author_name,recipient_id,recipient_name,message,at,client_id) VALUES(?,?,?,?,?,?,?,?,?)",s.channel,s.room,actor.id,actor.name,s.recipient,s.recipient?s.title:null,args.message.trim(),now,args.clientId);
   this.sql.exec("DELETE FROM axt_chat_messages WHERE at<?",now-KEEP_MS);
   this.sql.exec("DELETE FROM axt_chat_messages WHERE channel=? AND room=? AND id NOT IN (SELECT id FROM axt_chat_messages WHERE channel=? AND room=? ORDER BY id DESC LIMIT ?)",s.channel,s.room,s.channel,s.room,MAX_ROOM);
  }
  return ok(this.read(actor,s,args,now));
 }
}
