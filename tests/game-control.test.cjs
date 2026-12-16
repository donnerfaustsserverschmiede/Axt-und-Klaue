const test=require("node:test");
const assert=require("node:assert/strict");
const E=require("../public/engine.js");
const config={maintenanceRequested:false,maintenanceMessage:"",plannedModes:{single:true,multi:true,private:true},announcements:[{id:1,title:"News",body:"Test"}]};
test("configuration comes from the website and validates the contract",async()=>{
 const {readGameConfig,blockedByConfig}=await import("../server/game-control.js");
 const env={WEBSITE:{fetch:async req=>{assert.equal(new URL(req.url).pathname,"/api/game-config/axt-und-klaue");return Response.json(config)}}};
 assert.deepEqual(await readGameConfig(env),config);
 for(const a of ["create","join","seat","search"]) {
  assert.equal(blockedByConfig(config,a),null);
  assert.equal(blockedByConfig({...config,maintenanceRequested:true,maintenanceMessage:"Wartung"},a),"Wartung");
  assert.ok(blockedByConfig(null,a));
 }
 assert.ok(blockedByConfig({...config,plannedModes:{...config.plannedModes,multi:false}},"search"));
 assert.ok(blockedByConfig({...config,plannedModes:{...config.plannedModes,private:false}},"seat"));
 for(const a of ["state","move","draw","resign","leave","searchCancel","rankings","shop","syncOffline"])assert.equal(blockedByConfig(null,a),null);
 await assert.rejects(readGameConfig({WEBSITE:{fetch:async()=>Response.json({})}}));
});
test("health and news use website configuration; unhealthy lobby is not reported healthy",async()=>{
 const {default:worker}=await import("../server/worker.js");
 const env={DB:{batch:async()=>[],prepare:()=>({bind(){return this},all:async()=>({results:[]})})},WEBSITE:{fetch:async()=>Response.json(config)},LOBBIES:{idFromName:v=>v,get:()=>({fetch:async()=>Response.json({clans:1,stats:{completed:2,draws:1,decisive:1,active:0}})})}};
 const request=path=>new Request("https://game.example"+path);
 const health=await worker.fetch(request("/api/health"),env);assert.equal(health.status,200);assert.equal((await health.json()).control.connected,true);
 assert.deepEqual(await (await worker.fetch(request("/api/news"),env)).json(),{announcements:config.announcements});
 env.LOBBIES.get=()=>({fetch:async()=>Response.json({error:"unavailable"},{status:503})});
 assert.equal((await worker.fetch(request("/api/health"),env)).status,503);
});
test("authenticated lobby gate blocks new matches but not active moves",async()=>{
 const {default:worker}=await import("../server/worker.js");
 let forwarded=[];
 const env={DB:{batch:async()=>[],prepare:()=>({bind(){return this},all:async()=>({results:[]}),first:async()=>({id:"test",login_name:"Player",profile_json:"{}"})})},WEBSITE:{fetch:async()=>Response.json({...config,maintenanceRequested:true})},LOBBIES:{idFromName:v=>v,get:()=>({fetch:async(_,init)=>{const b=JSON.parse(init.body);forwarded.push(b);return b.startBlocked?Response.json({error:b.startBlocked},{status:503}):Response.json({ok:true})}})}};
 const act=action=>worker.fetch(new Request("https://game.example/api/lobby",{method:"POST",headers:{Authorization:"Bearer "+"a".repeat(64)},body:JSON.stringify({action})}),env);
 for(const a of ["create","join","seat","search"])assert.equal((await act(a)).status,503);
 for(const a of ["move","draw","resign","state","leave"])assert.equal((await act(a)).status,200);
 assert.deepEqual(forwarded.map(b=>b.action),["create","join","seat","search","move","draw","resign","state","leave"]);assert.ok(forwarded.slice(0,4).every(b=>b.startBlocked));assert.ok(forwarded.slice(4).every(b=>b.startBlocked===null));
});
test("online aggregates count each completed game once, without players",async()=>{
 const {LobbyDirectory}=await import("../server/lobbies.js");
 const now=Date.now(),season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date(now)),blue={id:"blue",name:"B",lastSeen:now},red={id:"red",name:"R",lastSeen:now};
 const room={code:"123456789abc",name:"Test",host:blue.id,players:[blue,red],tables:[{seats:[blue.id,red.id],game:E.initial(),matchId:"m",status:"active",revision:0,drawOffer:null}],chat:[]};
 const data=new Map([["season",season],["rooms",{[room.code]:room}]]),storage={async get(k){return data.has(k)?structuredClone(data.get(k)):undefined},async put(k,v){if(typeof k==="string")data.set(k,structuredClone(v));else for(const [key,value] of Object.entries(k))data.set(key,structuredClone(value))}};
 const lobby=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
 const stats=async()=>(await (await lobby.fetch(new Request("https://internal/clan-health"))).json()).stats;
 const act=(actor, action, args={})=>lobby.fetch(new Request("https://internal/lobby",{method:"POST",body:JSON.stringify({actor,action,matchId:"m",...args})}));
 assert.deepEqual(await stats(),{active:1,completed:0,decisive:0,draws:0});
 assert.equal((await act(blue,"search",{startBlocked:"Wartung",mode:"ranked"})).status,200);
 assert.equal((await act({id:"third",name:"C"},"search",{startBlocked:"Wartung",mode:"ranked"})).status,503);
 assert.equal((await act(blue,"draw")).status,200);
 assert.equal((await act(red,"draw",{accept:true})).status,200);
 assert.deepEqual(await stats(),{active:0,completed:1,decisive:0,draws:1});
 assert.equal((await act(red,"draw",{accept:true})).status,409);
 assert.deepEqual(await stats(),{active:0,completed:1,decisive:0,draws:1});
});
