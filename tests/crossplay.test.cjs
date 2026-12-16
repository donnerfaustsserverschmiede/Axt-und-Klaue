const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{DatabaseSync}=require("node:sqlite");
const E=require("../public/engine.js"),PC=require("../public/pc-app.js"),SW=require("../public/pc-sw.js");
const root=path.join(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const android="https://app.axtundklaue.local",pc=PC.ORIGIN;
test("PC app manifest and static cache contain the actual game, not API or account data",()=>{
 const m=JSON.parse(read("public/pc-manifest.json"));
 assert.equal(m.display,"standalone");assert.equal(m.start_url,"/");assert.equal(m.scope,"/");assert.equal(m.id,"/");
 for(const icon of m.icons){const png=fs.readFileSync(path.join(root,"public",icon.src.slice(1))),[w,h]=icon.sizes.split("x").map(Number);assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h)}
 assert.ok(SW.ASSETS.has("/engine.js"));assert.ok(SW.ASSETS.has("/menu.js"));assert.ok(SW.ASSETS.has("/pc-manifest.json"));
 for(const file of SW.ASSETS)if(file!=="/")assert.ok(fs.existsSync(path.join(root,"public",file.slice(1))),file);
 const qualifies=(url,options)=>SW.eligible(new Request(url,options),pc);
 assert.equal(qualifies(pc+"/"),true);assert.equal(qualifies(pc+"/menu.js"),true);
 for(const url of [pc+"/api/profile",pc+"/api/lobby",pc+"/menu.js?token=secret",android+"/menu.js"])assert.equal(qualifies(url),false);
 assert.equal(qualifies(pc+"/menu.js",{headers:{Authorization:"Bearer private"}}),false);
 assert.equal(qualifies(pc+"/api/lobby",{method:"POST"}),false);
 assert.match(read("public/index.html"),/id="pcInstallLogin"/);
 assert.doesNotMatch(read("public/pc-app.js"),/beforeinstallprompt/);
 assert.match(read("public/pc-app.js"),/location.origin!==ORIGIN/);
 assert.match(read("scripts/build-content.py"),/pc-icon-192.png/);
});
test("Android, PC and iOS share real account credentials, wallet, inventory, equipment, one match queue and authoritative moves",async()=>{
 const sql=new DatabaseSync(":memory:");sql.exec("CREATE TABLE accounts(id TEXT PRIMARY KEY, login_name TEXT UNIQUE COLLATE NOCASE,email TEXT UNIQUE,password_hash TEXT,password_salt TEXT,profile_json TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP); CREATE TABLE account_sessions(token_hash TEXT PRIMARY KEY,account_id TEXT,expires_at INTEGER)");
 const db={prepare(q){let a=[];return{bind(...v){a=v;return this},async all(){return {results:sql.prepare(q).all(...a)}},async first(){return sql.prepare(q).get(...a)||null},async run(){return {meta:sql.prepare(q).run(...a)}}}},async batch(stmts){sql.exec("BEGIN");try{const result=[];for(const s of stmts)result.push(await s.run());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
 const data=new Map(),storage={async get(k){return structuredClone(data.get(k))},async put(k,v){if(typeof k==="string")data.set(k,structuredClone(v));else for(const [a,b] of Object.entries(k))data.set(a,structuredClone(b))}};
 const {LobbyDirectory}=await import("../server/lobbies.js"),lobby=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()}),worker=(await import("../server/worker.js")).default;
 const env={DB:db,WEBSITE:{fetch:async()=>Response.json({maintenanceRequested:false,maintenanceMessage:"",plannedModes:{single:true,multi:true,private:true},announcements:[]})},LOBBIES:{idFromName:v=>v,get:()=>({fetch:(url,init)=>lobby.fetch(new Request(url,init))})}};
 async function req(origin,route,body,token,method=body?"POST":"GET"){const r=await worker.fetch(new Request(pc+"/api/"+route,{method,headers:{Origin:origin,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})}),env);return{status:r.status,data:await r.json(),cors:r.headers.get("Access-Control-Allow-Origin")}}
 const act=(origin,token,action,args={})=>req(origin,"lobby",{action,...args},token);
 try{
  const a=await req(android,"register",{name:"PhoneTester",email:"phone@example.invalid",password:"valid-password-phone"});
  const b=await req(pc,"register",{name:"ComputerTester",email:"pc@example.invalid",password:"valid-password-pc"});
  assert.equal(a.status,201);assert.equal(b.status,201);assert.equal(a.cors,android);
  const aPC=await req(pc,"login",{name:"PhoneTester",password:"valid-password-phone"});assert.equal(aPC.status,200);assert.equal(aPC.data.profile.id,a.data.profile.id);
  const aIOS=await req(pc,"login",{name:"phone@example.invalid",password:"valid-password-phone"});
  assert.equal(aIOS.status,200);assert.equal(aIOS.data.profile.id,a.data.profile.id);
  const aId=a.data.profile.id,aToken=a.data.token,bToken=b.data.token,aPCToken=aPC.data.token,aIOSToken=aIOS.data.token;
  assert.notEqual(aIOSToken,aPCToken);
  const matches=Array.from({length:30},(_,i)=>({id:"offline-match-"+i,result:"blue"}));
  assert.equal((await act(android,aToken,"syncOffline",{matches})).status,200);
  assert.equal((await act(pc,aPCToken,"syncOffline",{matches})).status,200);
  let wallet=(await act(pc,aPCToken,"seasonRewards")).data.wallet;assert.equal(wallet.xp,1800);assert.equal(wallet.coins,450);
  const shop=(await act(android,aToken,"shop")).data,offer=shop.catalog.find(i=>i.price<=450);assert.ok(offer);
  assert.equal((await act(android,aToken,"buy",{id:offer.id})).status,200);
  assert.equal((await act(android,aToken,"syncEquipment",{changes:{frame:"bronze",title:"shield"}})).status,200);
  assert.equal((await act(android,aToken,"syncProfile",{equipmentMode:"shared",profile:{title:"shield",frame:"bronze",played:10,wins:5,losses:3,draws:2,history:[{result:"blue",date:"2026-12-16T10:00:00Z"}]}})).status,200);
  assert.equal((await act(pc,aPCToken,"syncProfile",{equipmentMode:"shared",profile:{title:"wanderer",frame:"",played:0,wins:0,losses:0,draws:0}})).status,200);
  const profile=(await req(pc,"player-profile?id="+aId,null,bToken)).data.profile;assert.equal(profile.played,10);assert.equal(profile.history.length,1);
  const shared=(await act(pc,aIOSToken,"seasonRewards")).data;assert.ok(shared.wallet.owned.includes(offer.id));assert.equal(shared.wallet.coins,450-offer.price);assert.equal(shared.equipment.frame,"bronze");assert.equal(shared.equipment.title,"shield");
  assert.equal((await act(pc,aPCToken,"syncEquipment",{changes:{frame:"shop-dragon"}})).status,403);
  const wait=await act(android,aToken,"search",{mode:"casual",deadline:Date.now()+600000,platform:"Android"});assert.equal(wait.data.waiting,true);
  const joined=await act(pc,bToken,"search",{mode:"casual",deadline:Date.now()+600000,platform:"PC"});assert.equal(joined.status,200);
  const table=joined.data.room.tables[0];assert.deepEqual(table.seats,[aId,b.data.profile.id]);assert.equal(table.revision,0);
  const game=table.game,move=game.pieces.filter(p=>p.side===game.turn).flatMap(p=>E.actions(game,p.id)).find(a=>a.type==="move");assert.ok(move);
  const iosState=(await act(pc,aIOSToken,"state")).data.room.tables[0];
  assert.equal(iosState.matchId,table.matchId);
  const result=await act(pc,aIOSToken,"move",{matchId:table.matchId,revision:0,move});assert.equal(result.status,200);
  assert.equal((await act(android,aToken,"state")).data.room.tables[0].revision,1);
  assert.equal((await act(android,aToken,"move",{matchId:table.matchId,revision:0,move})).status,409);
  const state=(await act(pc,bToken,"state")).data.room.tables[0];assert.equal(state.revision,1);assert.deepEqual(state.game,result.data.room.tables[0].game);
  assert.equal((await act(pc,bToken,"resign",{matchId:table.matchId})).status,200);
  assert.equal((await act(pc,aPCToken,"seasonRewards")).data.wallet.onlineStats.wins,1);
  assert.equal((await act(pc,aIOSToken,"seasonRewards")).data.wallet.onlineStats.wins,1);

  const c=await req(pc,"register",{name:"IOSTester",email:"ios@example.invalid",password:"valid-password-ios"});
  const d=await req(android,"register",{name:"AndroidTester",email:"android@example.invalid",password:"valid-password-android"});
  assert.equal(c.status,201);assert.equal(d.status,201);
  assert.equal((await act(pc,c.data.token,"search",{mode:"casual",deadline:Date.now()+600000,platform:"iOS"})).data.waiting,true);
  const cross=await act(android,d.data.token,"search",{mode:"casual",deadline:Date.now()+600000,platform:"Android"});
  assert.equal(cross.status,200);
  assert.deepEqual(cross.data.room.tables[0].seats,[c.data.profile.id,d.data.profile.id]);
  assert.equal((await act(pc,c.data.token,"state")).data.room.tables[0].matchId,cross.data.room.tables[0].matchId);
 }finally{sql.close()}
});
