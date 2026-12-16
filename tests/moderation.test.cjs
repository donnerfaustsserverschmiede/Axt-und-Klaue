const test=require("node:test"),assert=require("node:assert/strict"),{DatabaseSync}=require("node:sqlite"),fs=require("node:fs"),path=require("node:path");
function d1(){
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY, login_name TEXT UNIQUE COLLATE NOCASE,email TEXT UNIQUE,password_hash TEXT,password_salt TEXT,profile_json TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE account_sessions(token_hash TEXT PRIMARY KEY,account_id TEXT,expires_at INTEGER)");
 const db={prepare(q){let args=[];return {bind(...a){args=a;return this},async all(){return {results:sql.prepare(q).all(...args)}},async first(){return sql.prepare(q).get(...args)||null},async run(){return {meta:sql.prepare(q).run(...args)}}}},async batch(stmts){sql.exec("BEGIN");try{const result=[];for(const s of stmts)result.push(await s.run());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 return {db,sql};
}
const master={master:true},actor=id=>({id,name:"Name "+id}),form=(targetId,action,extra={})=>({targetId,action,reason:"Regelverstoß",...extra});
test("role hierarchy and atomic audit, timeouts, expiry, unban and permanent account ban",async()=>{
 const M=await import("../server/moderation.js"),{db,sql}=d1();
 try{
  for(const id of ["admin","admin2","mod","p","m2"])sql.prepare("INSERT INTO accounts(id,login_name) VALUES(?,?)").run(id,"Name "+id);
  const now=Date.now();
  const act=(who,target,action,extra={})=>M.applyModeration(db,who,form(target,action,extra),now);
  assert.equal((await act(actor("p"),"p","role",{role:"admin"})).status,403);
  assert.equal((await act(actor("p"),"mod","timeout",{minutes:5})).status,403);
  assert.equal((await act(master,"admin","role",{role:"admin"})).status,200);
  assert.equal((await act(master,"admin2","role",{role:"admin"})).status,200);
  assert.equal((await act(master,"mod","role",{role:"moderator"})).status,200);
  assert.equal((await act(actor("mod"),"p","ban",{minutes:-1})).status,403);
  assert.equal((await act(actor("mod"),"admin","timeout",{minutes:5})).status,403);
  assert.equal((await act(actor("mod"),"mod","timeout",{minutes:5})).status,403);
  assert.equal((await act(actor("admin"),"admin2","ban",{minutes:60})).status,403);
  assert.equal((await act(actor("admin"),"p","role",{role:"admin"})).status,403);
  assert.equal((await act(actor("mod"),"p","timeout",{minutes:7})).status,400);
  assert.equal((await act(actor("mod"),"p","timeout",{minutes:5,reason:""})).status,400);
  assert.equal((await act(actor("mod"),"p","timeout",{minutes:5})).status,200);
  assert.equal((await M.moderationStatus(db,"p",now)).timeoutUntil,now+300000);
  assert.equal((await M.moderationStatus(db,"p",now+300001)).timeoutUntil,0);
  assert.equal((await act(actor("admin"),"mod","ban",{minutes:-1})).status,200);
  assert.equal((await M.moderationStatus(db,"mod",now+99999999)).banUntil,-1);
  assert.equal((await act(actor("mod"),"p","timeout",{minutes:60})).status,403);
  assert.equal((await act(actor("admin"),"mod","unban")).status,200);
  assert.equal((await M.moderationStatus(db,"mod",now)).banUntil,0);
  assert.equal((await act(actor("mod"),"p","untimeout")).status,200);
  assert.equal((await M.moderationStatus(db,"p",now)).timeoutUntil,0);
  assert.equal((await act(master,"mod","role",{role:"player"})).status,200);
  assert.equal((await act(actor("mod"),"p","timeout",{minutes:5})).status,403);
  const audits=await M.auditList(db);assert.equal(audits.total,8);assert.equal(audits.events[0].actorName,"Website-Master");assert.equal(audits.events.find(e=>e.action==="timeout").actorName,"Name mod");assert.equal(audits.events.find(e=>e.action==="ban").until,-1);
  const result=await M.playerList(db,{q:"Name p"});assert.equal(result.players.length,1);assert.equal(result.players[0].id,"p");assert.equal(result.players[0].email,undefined);
  await db.batch(M.moderationAccountStatements(db,"mod"));assert.equal((await M.auditList(db,{targetId:"mod"})).total,0);assert.equal((await M.auditList(db)).total,8);assert.ok((await M.auditList(db)).events.some(e=>e.targetName==="Gelöschtes Spielerkonto"));assert.equal((await M.auditList(db,{targetId:"p"})).events[0].actorName,"Gelöschtes Teamkonto");
 }finally{sql.close()}
});
test("worker fails closed on moderation API, blocks every chat sender when muted and all online activity when banned",async()=>{
 const M=await import("../server/moderation.js"),worker=(await import("../server/worker.js")).default,{db,sql}=d1();
 const enc=new TextEncoder();const hex=x=>Buffer.from(x).toString("hex");
 const tokens={},calls=[];
 try{
  for(const id of ["p","mod","admin","other"]){const token=hex(await crypto.subtle.digest("SHA-256",enc.encode(id)));tokens[id]=token;sql.prepare("INSERT INTO accounts(id,login_name,profile_json) VALUES(?,?,?)").run(id,"Name "+id,"{}");sql.prepare("INSERT INTO account_sessions VALUES(?,?,?)").run(hex(await crypto.subtle.digest("SHA-256",enc.encode(token))),id,Date.now()+600000)}
  const env={DB:db,WEBSITE:{fetch:async()=>Response.json({maintenanceRequested:false,plannedModes:{single:true,multi:true,private:true}})},LOBBIES:{idFromName:v=>v,get:()=>({fetch:async(u,init)=>{calls.push(JSON.parse(init.body));return Response.json({ok:true,profile:{}})}})}};
  async function req(id,path,method="GET",body){const r=await worker.fetch(new Request("https://a.example/api/"+path,{method,headers:id?{Authorization:"Bearer "+tokens[id]}:{},...(body?{body:JSON.stringify(body)}:{})}),env);return {status:r.status,data:await r.json()}}
  assert.equal((await req(null,"moderation")).status,401);
  assert.equal((await req("p","moderation","POST",{...form("other","ban",{minutes:-1}),actor:{master:true}})).status,403);
  await M.applyModeration(db,master,form("mod","role",{role:"moderator"}));
  await M.applyModeration(db,master,form("admin","role",{role:"admin"}));
  assert.equal((await req("mod","moderation")).data.viewerRole,"moderator");
  assert.equal((await req("mod","moderation","POST",form("p","ban",{minutes:-1}))).status,403);
  assert.equal((await req("mod","moderation","POST",form("p","timeout",{minutes:15,actor:{master:true}}))).status,200);
  for(const channel of ["global","language","clan","private"]){const r=await req("p","chat","POST",{action:"send",channel,message:"x",targetId:"other"});assert.equal(r.status,403);assert.equal(r.data.code,"CHAT_TIMEOUT")}
  for(const action of ["chat","matchChat"]){const r=await req("p","lobby","POST",{action,message:"x",matchId:"m"});assert.equal(r.status,403);assert.equal(r.data.code,"CHAT_TIMEOUT")}
  assert.equal(calls.length,0);
  assert.equal((await req("p","chat","POST",{action:"read",channel:"global"})).status,200);
  assert.equal((await req("p","lobby","POST",{action:"state"})).status,200);
  assert.equal((await req("p","profile")).data.moderation.role,"player");
  assert.equal((await req("p","player-profile?id=mod")).data.profile.staffRole,"moderator");
  assert.equal((await req("mod","player-profile?id=p")).data.profile.canModerate,true);
  assert.equal((await req("admin","moderation","POST",form("p","ban",{minutes:-1}))).status,200);
  for(const [route,method,body] of [["profile","GET"],["players?q=Na","GET"],["chat","POST",{action:"read",channel:"global"}],["lobby","POST",{action:"state"}]]){const r=await req("p",route,method,body);assert.equal(r.status,403);assert.equal(r.data.code,"ACCOUNT_BANNED")}
  assert.equal((await req("admin","moderation","POST",form("p","unban"))).status,200);
  assert.equal((await req("p","profile")).status,200);
  const audit=await M.auditList(db);assert.equal(audit.total,5);assert.equal(audit.events.find(e=>e.action==="timeout").actorName,"Name mod");
 }finally{sql.close()}
});
test("UI conditional controls and moderation module included in the live content package",()=>{
 const view=require("../public/moderation-view.js"),read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
 assert.equal(view.canManage("moderator",{id:"p",role:"player"},"mod"),true);
 assert.equal(view.canManage("moderator",{id:"a",role:"admin"},"mod"),false);
 assert.equal(view.canManage("admin",{id:"a",role:"admin"},"me"),false);
 assert.equal(view.canManage("admin",{id:"mod",role:"moderator"},"me"),true);
 assert.match(read("public/index.html"),/id="moderationButton"[^>]+hidden/);
 assert.match(read("public/index.html"),/src="moderation-view.js"/);
 assert.match(read("scripts/build-content.py"),/"moderation-view.js"/);
 assert.match(read("public/menu.js"),/ACCOUNT_BANNED.*handleBan/);
 assert.match(read("public/chat-view.js"),/CHAT_TIMEOUT/);
});
test("banned account cannot log in again, but an unban restores login without deleting progress",async()=>{
 const M=await import("../server/moderation.js"),worker=(await import("../server/worker.js")).default,{db,sql}=d1();
 try{
  const env={DB:db};const payload={name:"TestKeeper",email:"testkeeper@example.invalid",password:"secure-test-password-123"};
  const request=async(route,body)=>{const r=await worker.fetch(new Request("https://a.example/api/"+route,{method:"POST",body:JSON.stringify(body)}),env);return {status:r.status,data:await r.json()}};
  const registration=await request("register",payload);assert.equal(registration.status,201);const id=registration.data.profile.id;
  assert.equal((await request("login",{name:payload.name,password:payload.password})).status,200);
  await M.applyModeration(db,master,form(id,"ban",{minutes:-1}));
  const banned=await request("login",{name:payload.name,password:payload.password});assert.equal(banned.status,403);assert.equal(banned.data.code,"ACCOUNT_BANNED");assert.equal(banned.data.token,undefined);
  await M.applyModeration(db,master,form(id,"unban"));
  assert.equal((await request("login",{name:payload.name,password:payload.password})).data.profile.id,id);
 }finally{sql.close()}
});
test("fixed Master identity is seeded once, cannot be sanctioned or changed, and outranks admins",async()=>{
 const M=await import("../server/moderation.js"),{db,sql}=d1();
 try{
  for(const [id,n] of [[M.MASTER_ACCOUNT_ID,"ThorsonDonnerfaust"],["admin","AdminTest"],["p","PlayerTest"]])sql.prepare("INSERT INTO accounts(id,login_name) VALUES(?,?)").run(id,n);
  await M.ensureModeration(db);await M.ensureModeration(db);
  assert.equal((await M.moderationStatus(db,M.MASTER_ACCOUNT_ID)).role,"master");
  assert.equal((await M.auditList(db,{targetId:M.MASTER_ACCOUNT_ID})).total,1);
  assert.equal((await M.applyModeration(db,master,form("admin","role",{role:"admin"}))).status,200);
  assert.equal((await M.applyModeration(db,master,form("p","role",{role:"master"}))).status,400);
  for(const who of [master,actor("admin"),actor(M.MASTER_ACCOUNT_ID)]){
   for(const [action,extra] of [["role",{role:"player"}],["timeout",{minutes:5}],["ban",{minutes:-1}],["untimeout",{}],["unban",{}]])assert.equal((await M.applyModeration(db,who,form(M.MASTER_ACCOUNT_ID,action,extra))).status,403);
  }
  assert.equal((await M.applyModeration(db,actor(M.MASTER_ACCOUNT_ID),form("admin","ban",{minutes:60}))).status,200);
  assert.equal((await M.applyModeration(db,actor(M.MASTER_ACCOUNT_ID),form("p","role",{role:"admin"}))).status,403);
  assert.deepEqual(await M.rolesForPlayers(db,[M.MASTER_ACCOUNT_ID,"admin","p"]),{[M.MASTER_ACCOUNT_ID]:"master",admin:"admin",p:"player"});
  assert.equal((await M.auditList(db,{targetId:M.MASTER_ACCOUNT_ID})).total,1);
 }finally{sql.close()}
});
test("chat role labels are displayed only for server-issued team roles and demotion updates retained messages",()=>{
 const view=require("../public/chat-view.js"),prev={roomKey:"global",messages:[{id:1,playerId:"mod",staffRole:"moderator"}]};
 assert.equal(view.merge(prev,{roomKey:"global",visibleIds:[1],messages:[],roleByPlayer:{mod:"player"}}).messages[0].staffRole,"player");
 const old=global.document;try{global.document={createElement:()=>({})};const badges=[],parent={append:x=>badges.push(x)};for(const role of ["player","master","admin","moderator","__proto__","fake"])view.appendRole(parent,role);assert.deepEqual(badges.map(x=>x.textContent),["[MASTER]","[ADMINISTRATOR]","[MODERATOR]"])}finally{global.document=old}
});
