import "../public/engine.js";
import "../public/tutorial-rules.js";
const Tutorial=globalThis.AxtTutorialRules;
import {reportPresence,withPresence} from "./presence.js";
import {suggestionsAction,ensureSuggestions,suggestionAccountStatements} from "./suggestions.js";
import {registerInstallation} from "./installations.js";
import {ensureModeration,moderationStatus,banError,timeoutError,staffRole,rolesForPlayers,queryOptions,playerList,playerDetail,applyModeration,moderationAccountStatements} from "./moderation.js";
import {readGameConfig,requiresGameConfig,blockedByConfig} from "./game-control.js";
export {LobbyDirectory} from "./lobbies.js";
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
async function password(s,salt){const key=await crypto.subtle.importKey("raw",enc.encode(s),"PBKDF2",false,["deriveBits"]);return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(salt),iterations:100000},key,256))}
function equal(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function session(db,id,remember=false){const token=random();await db.prepare("INSERT INTO account_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)").bind(await digest(token),id,remember?253402300799000:Date.now()+30*86400000).run();return token}
async function plusModeration(res,moderation,db){
 if(!res.ok)return res;const data=await res.json(),messages=[...(Array.isArray(data.messages)?data.messages:[]),...(data.room?.chat||[]),...(data.room?.tables||[]).flatMap(t=>t.matchChat||[])],ids=[...messages.map(m=>m.playerId),...(Array.isArray(data.visibleAuthors)?data.visibleAuthors:[])];
 if(ids.length){const roleByPlayer=await rolesForPlayers(db,ids);for(const m of messages)m.staffRole=roleByPlayer[m.playerId]||"player";if(Array.isArray(data.messages))data.roleByPlayer=roleByPlayer}
 delete data.visibleAuthors;return json({...data,moderation},res.status);
}
const cors={"Access-Control-Allow-Origin":"https://app.axtundklaue.local","Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"};
const handler={async fetch(req,env){const u=new URL(req.url),p=u.pathname;if(!p.startsWith("/api/"))return env.ASSETS.fetch(req);try{
const db=env.DB;
if(p==="/api/installations"&&req.method==="POST"){const len=Number(req.headers.get("Content-Length")||0);if(len>256)return json({error:"Anfrage zu groß"},413);const result=await registerInstallation(db,await req.text());return json(result.data,result.status)}
if(p==="/api/news"&&req.method==="GET"){try{const data=await readGameConfig(env);return json({announcements:data.announcements})}catch{return json({error:"News momentan nicht verfügbar"},503)}}
if(p==="/api/health"&&req.method==="GET"){await db.prepare("SELECT 1 FROM accounts LIMIT 1").all();await ensureModeration(db);const st=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const [res,control]=await Promise.all([st.fetch("https://internal/clan-health"),readGameConfig(env).then(c=>({connected:true,maintenanceRequested:c.maintenanceRequested,maintenanceMessage:c.maintenanceMessage,plannedModes:c.plannedModes})).catch(()=>({connected:false}))]);if(!res.ok)return json({ok:false,clans:0,control},503);const d=await res.json();return json({ok:d.clans===1,version:"1.0-beta",clans:d.clans,chat:d.chat===1?1:0,chatRevision:Number(d.chatRevision)||0,profileRevision:Number(d.profileRevision)||0,moderationRevision:1,installationRevision:1,crossplayRevision:Number(d.crossplayRevision)||0,stats:d.stats,control},d.clans===1?200:503)}
if(req.method==="POST"&&(p==="/api/register"||p==="/api/login")){
const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);
const {name,email,password:pw,remember}=JSON.parse(raw);if(typeof name!=="string"||typeof pw!=="string"||name.trim().length<3||name.trim().length>(p==="/api/register"?24:254)||pw.length<10||pw.length>128)return json({error:"Ungültige Zugangsdaten"},400);
const login=name.trim();
if(p==="/api/register"){if(/\[(?:MASTER|ADMIN(?:ISTRATOR)?|MOD(?:ERATOR)?)\]/i.test(login))return json({error:"Teamkennzeichen sind für das Spielteam reserviert."},400);if(typeof email!=="string"||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return json({error:"Gültige E-Mail-Adresse erforderlich"},400);const mail=email.trim().toLowerCase();const id=crypto.randomUUID(),salt=random(),hash=await password(pw,salt),profile={id,name:login,xp:0,wins:0,losses:0,draws:0,played:0,title:"wanderer",banner:"",frame:"",history:[]};const result=await db.prepare("INSERT OR IGNORE INTO accounts(id,login_name,email,password_hash,password_salt,profile_json) VALUES(?,?,?,?,?,?)").bind(id,login,mail,hash,salt,JSON.stringify(profile)).run();if(!result.meta.changes)return json({error:"Spielername oder E-Mail bereits vergeben"},409);return json({profile,token:await session(db,id),moderation:await moderationStatus(db,id)},201)}
const a=await db.prepare("SELECT * FROM accounts WHERE login_name=? OR email=? ORDER BY CASE WHEN login_name=? THEN 0 ELSE 1 END LIMIT 1").bind(login,login.toLowerCase(),login).first();if(!a||!equal(await password(pw,a.password_salt),a.password_hash))return json({error:"Ungültige Zugangsdaten"},401);const moderation=await moderationStatus(db,a.id);if(moderation.banUntil)return json(banError(moderation),403);return json({profile:JSON.parse(a.profile_json),token:await session(db,a.id,remember===true),moderation});
}
const token=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");if(!/^[a-f0-9]{64}$/.test(token))return json({error:"Anmeldung erforderlich"},401);
const th=await digest(token),a=await db.prepare("SELECT a.* FROM accounts a JOIN account_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?").bind(th,Date.now()).first();if(!a)return json({error:"Anmeldung erforderlich"},401);
const moderation=await moderationStatus(db,a.id);
if(moderation.banUntil&&!(p==="/api/logout"&&req.method==="POST")&&!(p==="/api/account"&&req.method==="DELETE"))return json(banError(moderation),403);
if(p==="/api/moderation"&&(req.method==="GET"||req.method==="POST")){
 if(!staffRole(moderation.role))return json({error:"Nur das Moderationsteam hat Zugang."},403);
 if(req.method==="GET"){
  const targetId=u.searchParams.get("id");if(targetId){const result=await playerDetail(db,targetId);if(result.status===200)result.data.player=(await withPresence(db,[result.data.player]))[0];return json({...result.data,viewerRole:moderation.role},result.status)}
  const data=await playerList(db,queryOptions(u));data.players=await withPresence(db,data.players);return json({...data,viewerRole:moderation.role});
 }
 let body;try{const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);body=JSON.parse(raw)}catch{return json({error:"Ungültige Anfrage"},400)}
 const result=await applyModeration(db,{id:a.id,name:a.login_name},body);return json(result.data,result.status);
}
if(p==="/api/players"&&req.method==="GET"){const q=(u.searchParams.get("q")||"").trim();if(q.length<2||q.length>24)return json({error:"Bitte 2–24 Zeichen eingeben."},400);const {results}=await db.prepare("SELECT id, login_name AS name FROM accounts WHERE id<>? AND instr(lower(login_name),lower(?))>0 ORDER BY login_name COLLATE NOCASE LIMIT 20").bind(a.id,q).all();return json({players:results})}
if(p==="/api/player-profile"&&req.method==="GET"){
 const id=u.searchParams.get("id")||"";
 if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return json({error:"Ungültiger Spieler"},400);
 const target=await db.prepare("SELECT id, login_name AS name FROM accounts WHERE id=?").bind(id).first();
 if(!target)return json({error:"Spieler nicht gefunden"},404);
 const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));
 const [res,targetState]=await Promise.all([stub.fetch("https://internal/player-profile",{method:"POST",body:JSON.stringify({target,actor:{id:a.id,name:a.login_name}})}),moderationStatus(db,id)]);
 if(!res.ok)return res;const data=await res.json();const rank={player:0,moderator:1,admin:2,master:3};return json({profile:{...data.profile,staffRole:targetState.role,canModerate:a.id!==id&&rank[moderation.role]>rank[targetState.role]}});

}
if(p==="/api/chat"&&req.method==="POST"){
let args;try{const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);args=JSON.parse(raw)}catch{return json({error:"Ungültige Anfrage"},400)}
if(!args||!["read","send","contacts"].includes(args.action))return json({error:"Ungültige Chat-Aktion"},400);
if(args.action==="send"&&moderation.timeoutUntil)return json(timeoutError(moderation),403);
if(args.action==="send"&&JSON.parse(a.profile_json).tutorialVersion!==Tutorial.VERSION)return json({error:"Bitte schließe erst das Tutorial ab, um im Chat zu schreiben.",code:"TUTORIAL_REQUIRED"},403);
let target=null;
if(args.channel==="private"&&args.action!=="contacts"){
 if(typeof args.targetId!=="string"||args.targetId===a.id||!/^[a-zA-Z0-9-]{1,80}$/.test(args.targetId))return json({error:"Ungültiger Spieler"},400);
 target=await db.prepare("SELECT id, login_name AS name FROM accounts WHERE id=?").bind(args.targetId).first();
 if(!target)return json({error:"Spieler nicht gefunden"},404);
}
const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));
return plusModeration(await stub.fetch("https://internal/chat",{method:"POST",body:JSON.stringify({action:args.action,channel:args.channel,language:args.language,targetId:args.targetId,target,roomKey:args.roomKey,after:args.after,message:args.message,clientId:args.clientId,actor:{id:a.id,name:a.login_name}})}),moderation,db);
}
if(p==="/api/lobby"&&req.method==="POST"){const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);const args=JSON.parse(raw);if(!args||typeof args.action!=="string")return json({error:"Ungültige Aktion"},400);delete args.target;if(args.action==="tutorialReward")return json({error:"Ungültige Aktion"},400);if(args.action==="tutorialComplete"){const profile=JSON.parse(a.profile_json);if(profile.tutorialVersion!==Tutorial.VERSION&&!Tutorial.validateProof(args.proof))return json({error:"Bitte schließe alle Übungsaufgaben ab."},400);const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const awarded=await stub.fetch("https://internal/tutorial-reward",{method:"POST",body:JSON.stringify({action:"tutorialReward",actor:{id:a.id,name:a.login_name}})});if(!awarded.ok)return json({error:"Tutorialbelohnung nicht verfügbar. Bitte erneut versuchen."},503);const reward=await awarded.json();if(profile.tutorialVersion!==Tutorial.VERSION)await db.prepare("UPDATE accounts SET profile_json=json_set(profile_json,'$.tutorialVersion',?) WHERE id=?").bind(Tutorial.VERSION,a.id).run();return json({tutorialVersion:Tutorial.VERSION,reward:reward.reward,moderation});}if(args.action==="presence"){const result=await reportPresence(db,th,a.id,args);return json({...result.data,moderation},result.status)}if(["suggestionsList","suggestionsReview","suggestionsSubmit","suggestionsCommunity","suggestionsSubmitPublic","suggestionsVote"].includes(args.action)){if(["suggestionsSubmit","suggestionsSubmitPublic"].includes(args.action)&&moderation.timeoutUntil)return json(timeoutError(moderation),403);const result=await suggestionsAction(db,{id:a.id,name:a.login_name},moderation.role,args);return json(result.data,result.status)}if(["chat","matchChat"].includes(args.action)&&moderation.timeoutUntil)return json(timeoutError(moderation),403);if(["chat","matchChat"].includes(args.action)&&JSON.parse(a.profile_json).tutorialVersion!==Tutorial.VERSION)return json({error:"Bitte schließe erst das Tutorial ab, um im Chat zu schreiben.",code:"TUTORIAL_REQUIRED"},403);if(args.action==="friendRequest"){if(typeof args.targetId!=="string")return json({error:"Ungültiger Spieler"},400);const target=await db.prepare("SELECT id, login_name AS name FROM accounts WHERE id=?").bind(args.targetId).first();if(!target)return json({error:"Spieler nicht gefunden"},404);args.target=target}let startBlocked=null;if(requiresGameConfig(args.action)&&!(args.action==="friendInvitation"&&args.accept===false)){let c=null;try{c=await readGameConfig(env)}catch{}startBlocked=blockedByConfig(c,args.action)}const profile=JSON.parse(a.profile_json);if(!startBlocked&&requiresGameConfig(args.action)&&!(args.action==="friendInvitation"&&args.accept===false)&&profile.tutorialVersion!==Tutorial.VERSION)return json({error:"Bitte aktualisiere das Spiel und schließe zuerst das Tutorial ab.",code:"TUTORIAL_REQUIRED"},403);const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const res=await stub.fetch("https://internal/lobby",{method:"POST",body:JSON.stringify({...args,startBlocked,actor:{id:a.id,name:a.login_name,avatar:profile.avatar||null}})});if(args.action==="seasonRewards"&&res.ok)return json({...await res.json(),tutorialVersion:profile.tutorialVersion||0,moderation},res.status);return plusModeration(res,moderation,db)}
if(p==="/api/profile"&&req.method==="GET")return json({profile:JSON.parse(a.profile_json),moderation});
if(p==="/api/logout"&&req.method==="POST"){await db.prepare("DELETE FROM account_sessions WHERE token_hash=?").bind(th).run();return json({ok:true})}
if(p==="/api/account"&&req.method==="DELETE"){const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);const {password:pw}=JSON.parse(raw);if(typeof pw!=="string"||pw.length>128||!equal(await password(pw,a.password_salt),a.password_hash))return json({error:"Passwort falsch"},403);const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const cleanup=await stub.fetch("https://internal/clan-account-delete",{method:"POST",body:JSON.stringify({actor:{id:a.id,name:a.login_name}})});if(!cleanup.ok)return json({error:"Clan-Daten konnten nicht entfernt werden. Bitte erneut versuchen."},503);await ensureSuggestions(db);await db.batch([...moderationAccountStatements(db,a.id),...suggestionAccountStatements(db,a.id),db.prepare("DELETE FROM account_sessions WHERE account_id=?").bind(a.id),db.prepare("DELETE FROM accounts WHERE id=?").bind(a.id)]);return json({ok:true})}
return json({error:"Nicht gefunden"},404);
}catch(e){return json({error:"Serveranfrage fehlgeschlagen"},500)}}};
export default {async fetch(req,env){if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});const res=await handler.fetch(req,env);if(!new URL(req.url).pathname.startsWith("/api/"))return res;const h=new Headers(res.headers);for(const [k,v] of Object.entries(cors))h.set(k,v);return new Response(res.body,{status:res.status,headers:h})}};

