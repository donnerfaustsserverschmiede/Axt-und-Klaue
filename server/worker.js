export {LobbyDirectory} from "./lobbies.js";
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
async function password(s,salt){const key=await crypto.subtle.importKey("raw",enc.encode(s),"PBKDF2",false,["deriveBits"]);return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(salt),iterations:100000},key,256))}
function equal(a,b){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
async function session(db,id,remember=false){const token=random();await db.prepare("INSERT INTO account_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)").bind(await digest(token),id,remember?253402300799000:Date.now()+30*86400000).run();return token}
const cors={"Access-Control-Allow-Origin":"https://app.axtundklaue.local","Access-Control-Allow-Methods":"GET,POST,DELETE,OPTIONS","Access-Control-Allow-Headers":"Content-Type,Authorization"};
const handler={async fetch(req,env){const u=new URL(req.url),p=u.pathname;if(!p.startsWith("/api/"))return env.ASSETS.fetch(req);try{
const db=env.DB;
if(p==="/api/news"&&req.method==="GET"){const upstream=await fetch("https://donnerfausts-interactive.donnergardfollowers.workers.dev/api/game-status/axt-und-klaue");if(!upstream.ok)return json({error:"News momentan nicht verfügbar"},503);const data=await upstream.json();return json({announcements:Array.isArray(data.announcements)?data.announcements:[]})}
if(p==="/api/health"&&req.method==="GET"){await db.prepare("SELECT 1 FROM accounts LIMIT 1").all();const st=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const res=await st.fetch("https://internal/clan-health");return json({ok:true,clans:res.ok?(await res.json()).clans:0})}
if(req.method==="POST"&&(p==="/api/register"||p==="/api/login")){
const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);
const {name,email,password:pw,remember}=JSON.parse(raw);if(typeof name!=="string"||typeof pw!=="string"||name.trim().length<3||name.trim().length>(p==="/api/register"?24:254)||pw.length<10||pw.length>128)return json({error:"Ungültige Zugangsdaten"},400);
const login=name.trim();
if(p==="/api/register"){if(typeof email!=="string"||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return json({error:"Gültige E-Mail-Adresse erforderlich"},400);const mail=email.trim().toLowerCase();const id=crypto.randomUUID(),salt=random(),hash=await password(pw,salt),profile={id,name:login,xp:0,wins:0,losses:0,draws:0,played:0,title:"wanderer",banner:"",frame:"",history:[]};const result=await db.prepare("INSERT OR IGNORE INTO accounts(id,login_name,email,password_hash,password_salt,profile_json) VALUES(?,?,?,?,?,?)").bind(id,login,mail,hash,salt,JSON.stringify(profile)).run();if(!result.meta.changes)return json({error:"Spielername oder E-Mail bereits vergeben"},409);return json({profile,token:await session(db,id)},201)}
const a=await db.prepare("SELECT * FROM accounts WHERE login_name=? OR email=? ORDER BY CASE WHEN login_name=? THEN 0 ELSE 1 END LIMIT 1").bind(login,login.toLowerCase(),login).first();if(!a||!equal(await password(pw,a.password_salt),a.password_hash))return json({error:"Ungültige Zugangsdaten"},401);return json({profile:JSON.parse(a.profile_json),token:await session(db,a.id,remember===true)});
}
const token=(req.headers.get("Authorization")||"").replace(/^Bearer /,"");if(!/^[a-f0-9]{64}$/.test(token))return json({error:"Anmeldung erforderlich"},401);
const th=await digest(token),a=await db.prepare("SELECT a.* FROM accounts a JOIN account_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?").bind(th,Date.now()).first();if(!a)return json({error:"Anmeldung erforderlich"},401);
if(p==="/api/lobby"&&req.method==="POST"){const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);const args=JSON.parse(raw);const profile=JSON.parse(a.profile_json);const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));return stub.fetch("https://internal/lobby",{method:"POST",body:JSON.stringify({...args,actor:{id:a.id,name:a.login_name,avatar:profile.avatar||null}})})}
if(p==="/api/profile"&&req.method==="GET")return json({profile:JSON.parse(a.profile_json)});
if(p==="/api/logout"&&req.method==="POST"){await db.prepare("DELETE FROM account_sessions WHERE token_hash=?").bind(th).run();return json({ok:true})}
if(p==="/api/account"&&req.method==="DELETE"){const raw=await req.text();if(raw.length>4096)return json({error:"Anfrage zu groß"},413);const {password:pw}=JSON.parse(raw);if(typeof pw!=="string"||pw.length>128||!equal(await password(pw,a.password_salt),a.password_hash))return json({error:"Passwort falsch"},403);const stub=env.LOBBIES.get(env.LOBBIES.idFromName("directory"));const cleanup=await stub.fetch("https://internal/clan-account-delete",{method:"POST",body:JSON.stringify({actor:{id:a.id,name:a.login_name}})});if(!cleanup.ok)return json({error:"Clan-Daten konnten nicht entfernt werden. Bitte erneut versuchen."},503);await db.batch([db.prepare("DELETE FROM account_sessions WHERE account_id=?").bind(a.id),db.prepare("DELETE FROM accounts WHERE id=?").bind(a.id)]);return json({ok:true})}
return json({error:"Nicht gefunden"},404);
}catch(e){return json({error:"Serveranfrage fehlgeschlagen"},500)}}};
export default {async fetch(req,env){if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});const res=await handler.fetch(req,env);if(!new URL(req.url).pathname.startsWith("/api/"))return res;const h=new Headers(res.headers);for(const [k,v] of Object.entries(cors))h.set(k,v);return new Response(res.body,{status:res.status,headers:h})}};
