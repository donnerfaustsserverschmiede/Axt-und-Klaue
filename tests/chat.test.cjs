const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{DatabaseSync}=require("node:sqlite");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const actor=id=>({id,name:"Spieler "+id});
function sqlite(){
 const db=new DatabaseSync(":memory:");return {db,sql:{exec(q,...args){const s=db.prepare(q);if(/^\s*SELECT/i.test(q))return {toArray:()=>s.all(...args)};s.run(...args);return {toArray:()=>[]}}}};
}
const now=Date.parse("2026-12-16T10:00:00Z");
const base={clans:{},wars:{}},friends={relations:{},presence:{},invites:{}};
const send=(channel,message,id,extra={})=>({action:"send",channel,message,clientId:"message-"+id,...extra});
const get=(channel,extra={})=>({action:"read",channel,...extra});
test("chat stores real global and language messages, isolates language rooms, handles deltas and retries",async()=>{
 const {ChatStore}=await import("../server/chat.js"),{db,sql}=sqlite();try{
 let s=new ChatStore(sql);
 let res=s.action(base,friends,actor("a"),send("global","Hallo",1),now);
 assert.equal(res.status,200);assert.equal(res.data.messages[0].mine,true);const id=res.data.messages[0].id;
 s=new ChatStore(sql); // persistent SQL after a new DO instance
 res=s.action(base,friends,actor("b"),get("global"),now);assert.equal(res.data.messages[0].name,"Spieler a");assert.equal(res.data.messages[0].mine,false);
 assert.equal(s.action(base,friends,actor("a"),send("global","Hallo",1),now).data.messages.length,1);
 assert.equal(s.action(base,friends,actor("a"),send("global","Anders",1),now).status,409);
 assert.equal(s.action(base,friends,actor("b"),get("global",{roomKey:"global:global",after:id}),now).data.messages.length,0);
 assert.equal(s.action(base,friends,actor("a"),send("language","Deutsch",2,{language:"de"}),now).status,200);
 assert.equal(s.action(base,friends,actor("b"),get("language",{language:"en"}),now).data.messages.length,0);
 assert.equal(s.action(base,friends,actor("b"),get("language",{language:"de"}),now).data.messages[0].message,"Deutsch");
 assert.equal(s.action(base,friends,actor("b"),get("language",{language:"fake"}),now).status,400);
 assert.equal(s.action(base,friends,actor("b"),get("global"),now).data.messages.length,1);
 }finally{db.close()}
});
test("clan access requires current membership and private conversations are limited to the two participants, including non-friends",async()=>{
 const {ChatStore}=await import("../server/chat.js"),{db,sql}=sqlite();try{
 const s=new ChatStore(sql),clans={clans:{red:{id:"red",name:"Raben",members:[actor("a"),actor("b")]},blue:{id:"blue",name:"Wölfe",members:[actor("c")]}},wars:{}};
 assert.equal(s.action(clans,friends,actor("a"),send("clan","Nur Raben",1,{clanId:"blue"}),now).status,200);
 assert.equal(s.action(clans,friends,actor("b"),get("clan"),now).data.messages[0].message,"Nur Raben");
 assert.equal(s.action(clans,friends,actor("c"),get("clan",{roomKey:"clan:red"}),now).data.messages.length,0);
 assert.equal(s.action(clans,friends,actor("d"),get("clan",{clanId:"red"}),now).status,403);
 clans.clans.red.members=clans.clans.red.members.filter(m=>m.id!=="b");
 assert.equal(s.action(clans,friends,actor("b"),get("clan"),now).status,403);
 let r=s.action(clans,friends,actor("a"),send("private","Hallo ohne Freundschaft",2,{targetId:"b",target:actor("b")}),now);assert.equal(r.status,200);
 assert.equal(s.action(clans,friends,actor("b"),get("private",{targetId:"a",target:actor("a")}),now).data.messages[0].message,"Hallo ohne Freundschaft");
 assert.equal(s.action(clans,friends,actor("c"),get("private",{targetId:"b",target:actor("b"),roomKey:r.data.roomKey}),now).data.messages.length,0);
 assert.equal(s.action(clans,friends,actor("c"),get("private",{targetId:"b",target:actor("a")}),now).status,403);
 assert.deepEqual(s.action(clans,friends,actor("b"),{action:"contacts"},now).data.contacts.map(c=>c.id),["a"]);
 assert.deepEqual(s.action(clans,friends,actor("c"),{action:"contacts"},now).data.contacts,[]);
 s.deleteAccount("a");assert.equal(s.action(clans,friends,actor("b"),get("private",{targetId:"a",target:actor("a")}),now).data.messages.length,0);
 assert.equal(s.action(clans,friends,actor("b"),{action:"contacts"},now).data.contacts.length,0);
 }finally{db.close()}
});
test("chat validates content, rate limits, clears expired and deleted messages",async()=>{
 const {ChatStore}=await import("../server/chat.js"),{db,sql}=sqlite();try{
 const s=new ChatStore(sql);
 for(const msg of ["","  ","a".repeat(501),"x\u202e"])assert.equal(s.action(base,friends,actor("a"),send("global",msg,"bad"),now).status,400);
 for(let i=0;i<5;i++)assert.equal(s.action(base,friends,actor("a"),send("global","Nachricht "+i,i),now).status,200);
 assert.equal(s.action(base,friends,actor("a"),send("global","Spam",5),now).status,429);
 assert.equal(s.action(base,friends,actor("a"),send("global","Nachricht 0",0),now).status,200);
 assert.equal(s.action(base,friends,actor("b"),send("global","<script>alert(1)</script>",6),now).status,200);
 assert.equal(s.action(base,friends,actor("b"),get("global"),now+31*86400000).data.messages.length,0);
 s.deleteAccount("a");const r=s.action(base,friends,actor("b"),get("global"),now);assert.equal(r.data.messages.length,1);assert.equal(r.data.messages[0].name,"Spieler b");
 }finally{db.close()}
});
test("authenticated worker derives sender and target from accounts, ignores forged actor/recipient names, and delegates to protected chat",async()=>{
 const worker=(await import("../server/worker.js")).default,{LobbyDirectory}=await import("../server/lobbies.js"),{db,sql}=sqlite();try{
 const kv=new Map(),storage={sql,async get(k){return kv.get(k)},async put(k,v){if(typeof k==="string")kv.set(k,v);else for(const [a,b] of Object.entries(k))kv.set(a,b)}};
 const lobby=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
 const account={id:"a",login_name:"Echter Name",profile_json:JSON.stringify({tutorialVersion:1})};
 const dbMock={async batch(){},prepare(q){return {bind(...args){this.args=args;return this},async all(){return {results:[]}},async first(){if(q.includes("JOIN account_sessions"))return account;if(q.includes("WHERE id=?"))return this.args[0]==="b"?{id:"b",name:"Echter Empfänger"}:null;throw Error("unexpected query")}}}};
 const env={DB:dbMock,LOBBIES:{idFromName:()=>1,get:()=>({fetch:(url,opts)=>lobby.fetch(new Request(url,opts))})}};
 const req=(args,auth=true)=>new Request("https://game.example/api/chat",{method:"POST",headers:auth?{Authorization:"Bearer "+"a".repeat(64)}:{},body:JSON.stringify(args)});
 assert.equal((await worker.fetch(req(get("global"),false),env)).status,401);
 account.profile_json="{}";assert.equal((await worker.fetch(req(get("global")),env)).status,200);const blocked=await worker.fetch(req(send("global","Test","blocked")),env);assert.equal(blocked.status,403);assert.equal((await blocked.json()).code,"TUTORIAL_REQUIRED");account.profile_json=JSON.stringify({tutorialVersion:1});
 let res=await worker.fetch(req(send("private","Test","abc",{targetId:"b",actor:actor("c"),target:actor("c")})),env);assert.equal(res.status,200);
 let data=await res.json();assert.equal(data.title,"Echter Empfänger");assert.equal(data.messages[0].name,"Echter Name");
 assert.equal((await worker.fetch(req(get("private",{targetId:"missing",target:actor("b")})),env)).status,404);
 assert.equal((await worker.fetch(req(get("private",{targetId:"a"})),env)).status,400);
 }finally{db.close()}
});
test("preview is between match and footer, modal has four channels, close, search and safe rendering",()=>{
 const html=read("public/index.html"),css=read("public/style.css"),menu=read("public/menu.js"),client=read("public/chat-view.js");
 assert.ok(html.indexOf('id="chatPreview"')>html.indexOf("MATCH STARTEN"));assert.ok(html.indexOf('id="chatPreview"')<html.indexOf('class="norse-footer"'));
 for(const ch of ["global","language","clan","private"])assert.match(html,new RegExp('data-channel="'+ch+'"'));
 assert.match(html,/id="chatClose"[^>]+aria-label="Chat schließen"/);assert.match(html,/id="chatSearchForm"/);
 assert.match(css,/\.norse-chat-slot\{order:3;flex:1 0 100px;min-height:100px;display:flex;align-items:center;justify-content:center/);
 assert.match(menu,/chatUI\?\.close\(\)/);assert.match(client,/a\.textContent=text/);assert.doesNotMatch(client,/innerHTML/);
 const {merge}=require("../public/chat-view.js");let a=merge({roomKey:"g",messages:[{id:1},{id:2}]},{roomKey:"g",visibleIds:[2,3],messages:[{id:3}],reset:false,title:"Global"});assert.deepEqual(a.messages.map(x=>x.id),[2,3]);
 a=merge(a,{roomKey:"clan:new",visibleIds:[4],messages:[{id:4}],reset:true,title:"Clan"});assert.deepEqual(a.messages.map(x=>x.id),[4]);
});

test("active round blocks private reading and sending, but profile and table-scoped match chat remain available",async()=>{
 const {LobbyDirectory,inActiveRound}=await import("../server/lobbies.js"),{db,sql}=sqlite();
 try{
  const time=Date.now(),season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date(time)),E=globalThis.AxtKlaue;
  const players=["a","b","c","d"].map(id=>({...actor(id),lastSeen:time}));
  const table=(id,seats)=>({matchId:id,seats,status:"active",game:E.initial(),revision:0,drawOffer:null,matchChat:[]});
  const room={code:"123456789abc",name:"Test",private:true,host:"a",players,tables:[table("one",["a","b"]),table("two",["c","d"])],chat:[]};
  const kv=new Map([["season",season],["rooms",{[room.code]:room}],["wallets",{b:{xp:400,coins:99,owned:[],onlineStats:{played:1,wins:1}}}]]);
  const storage={sql,async get(k){const v=kv.get(k);return v===undefined?v:structuredClone(v)},async put(k,v){if(typeof k==="string")kv.set(k,structuredClone(v));else for(const [a,b] of Object.entries(k))kv.set(a,structuredClone(b))}};
  const l=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
  const call=async(id,route,args)=>{const r=await l.fetch(new Request("https://internal"+route,{method:"POST",body:JSON.stringify({actor:actor(id),...args})}));return {status:r.status,data:await r.json()}};
  assert.equal(inActiveRound({[room.code]:room},"a",time),true);
  assert.equal(inActiveRound({[room.code]:room},"e",time),false);
  assert.equal((await call("a","/chat",send("private","Verboten",1,{targetId:"b",target:actor("b")}))).data.code,"IN_MATCH");
  for(const [ch,args] of [["global",{}],["language",{language:"de"}],["clan",{}],["private",{targetId:"b",target:actor("b")}]]){
   for(const action of [get(ch,args),send(ch,"Gesperrt","blocked-"+ch,args)]){
    const blocked=await call("a","/chat",action);assert.equal(blocked.status,409);assert.equal(blocked.data.code,"IN_MATCH");
   }
  }
  assert.equal((await call("a","/chat",{action:"contacts"})).data.code,"IN_MATCH");

  assert.equal((await call("e","/chat",get("private",{targetId:"b",target:actor("b")}))).status,409);
  let profile=(await call("a","/player-profile",{target:actor("b")})).data.profile;
  assert.equal(profile.level,5);assert.equal(profile.privateAllowed,false);assert.equal(profile.onlineStats.wins,1);assert.equal(profile.coins,99);assert.equal(profile.xp,400);assert.equal(profile.profileSynced,false);assert.equal("owned" in profile,false);
  assert.equal((await call("a","/lobby",{action:"friendRequest",targetId:"b",target:actor("b")})).status,200);
  assert.equal((await call("a","/player-profile",{target:actor("b")})).data.profile.friendship,"outgoing");
  assert.equal((await call("a","/lobby",{action:"matchChat",matchId:"one",message:"Gute Partie!"})).status,200);
  let b=(await call("b","/lobby",{action:"state"})).data.room;assert.equal(b.tables[0].matchChat[0].message,"Gute Partie!");
  let c=(await call("c","/lobby",{action:"state"})).data.room;assert.equal("matchChat" in c.tables[0],false);assert.equal((await call("c","/lobby",{action:"matchChat",matchId:"one",message:"Eindringling"})).status,409);
  assert.equal((await call("a","/lobby",{action:"resign",matchId:"one"})).status,200);
  assert.equal((await call("a","/chat",send("private","Jetzt möglich",2,{targetId:"b",target:actor("b")}))).status,200);
 }finally{db.close()}
});
test("public profiles can be opened from chat and participant list, with private action disabled in game",()=>{
 const html=read("public/index.html"),menu=read("public/menu.js"),app=read("public/app.js"),card=read("public/player-card.js"),chat=read("public/chat-view.js");
 assert.match(html,/id="playerCardDialog"/);assert.match(html,/id="matchParticipants"/);assert.match(html,/id="matchChatSection"/);
 assert.match(app,/AxtRenderMatchParticipants\?\.\(\)/);
 assert.match(chat,/onPlayer\?\.\(m.playerId\)/);
 assert.match(menu,/canMessage:\(\)=>screen==="menu"/);
 assert.match(menu,/playerCardUI\?\.open\(p.id\)/);
 assert.match(card,/privateDisabled=!canMessage\(\)\|\|!p.privateAllowed/);
 assert.match(card,/Freund hinzufügen/);
 assert.match(menu,/onMessage:p=>\{if\(screen==="panel"&&room&&!room.mode\)chatUI.setActive\(true\);return chatUI.openPrivate\(p\)\}/);
});

test("private lobby chat switches to the table chat, stays live for waiting members and is restored after the match",async()=>{
 const {LobbyDirectory}=await import("../server/lobbies.js"),{db,sql}=sqlite();
 try{
  const time=Date.now(),season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date(time));
  const kv=new Map([["season",season]]);
  const storage={sql,async get(k){const v=kv.get(k);return v===undefined?v:structuredClone(v)},async put(k,v){if(typeof k==="string")kv.set(k,structuredClone(v));else for(const [a,b] of Object.entries(k))kv.set(a,structuredClone(b))}};
  const l=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
  const call=async(id,action,args={})=>{const r=await l.fetch(new Request("https://internal/lobby",{method:"POST",body:JSON.stringify({actor:actor(id),action,...args})}));return {status:r.status,data:await r.json()}};
  const created=await call("a","create",{name:"Private Runde",private:true});assert.equal(created.status,200);const code=created.data.room.code;
  for(const id of ["b","c","d"])assert.equal((await call(id,"join",{code})).status,200);
  assert.equal((await call("a","chat",{message:"Hallo an alle"})).status,200);
  for(const id of ["b","c","d"])assert.equal((await call(id,"state")).data.room.chat[0].message,"Hallo an alle");
  assert.equal((await call("a","seat",{table:0,seat:0})).status,200);
  const started=await call("b","seat",{table:0,seat:1}),mid=started.data.room.tables[0].matchId;
  assert.equal(started.data.room.chat.length,0);assert.equal((await call("a","state")).data.room.chat.length,0);
  assert.equal((await call("a","chat",{message:"Kein Lobby-Chat"})).data.code,"IN_MATCH");
  assert.equal((await call("a","returnLobby")).status,409);
  assert.equal((await call("c","chat",{message:"Wir warten"})).status,200);
  assert.equal((await call("d","state")).data.room.chat.at(-1).message,"Wir warten");
  assert.equal((await call("a","matchChat",{matchId:mid,message:"Nur Tisch 1"})).status,200);
  assert.equal((await call("b","state")).data.room.tables[0].matchChat[0].message,"Nur Tisch 1");
  assert.equal("matchChat" in (await call("c","state")).data.room.tables[0],false);
  assert.equal((await call("c","matchChat",{matchId:mid,message:"Fremder Tisch"})).status,409);
  assert.equal((await call("a","resign",{matchId:mid})).status,200);
  assert.equal((await call("a","returnLobby")).status,200);
  let state=(await call("b","state")).data.room;assert.equal(state.tables[0].status,"finished");assert.deepEqual(state.tables[0].participantIds,["a","b"]);
  state=(await call("b","returnLobby")).data.room;assert.equal(state.tables[0].status,"waiting");assert.equal(state.players.length,4);assert.deepEqual(state.tables[0].seats,[null,null]);assert.equal(state.chat.at(-1).message,"Wir warten");
  assert.equal((await call("a","chat",{message:"Wieder in der Lobby"})).status,200);
 }finally{db.close()}
});

test("private unread alert persists across service instances and clears only the conversation actually read",async()=>{
 const {ChatStore}=await import("../server/chat.js"),{db,sql}=sqlite();try{
 let s=new ChatStore(sql);
 assert.equal(s.action(base,friends,actor("a"),send("private","Hallo",1,{targetId:"b",target:actor("b")}),now).data.privateUnread,0);
 assert.equal(s.action(base,friends,actor("c"),send("private","Auch hallo",2,{targetId:"b",target:actor("b")}),now).status,200);
 s=new ChatStore(sql);
 let r=s.action(base,friends,actor("b"),get("global"),now);assert.equal(r.data.privateUnread,2);assert.equal(r.data.unreadByPlayer.length,2);
 assert.equal(s.action(base,friends,actor("d"),get("global"),now).data.privateUnread,0);
 assert.equal(s.action(base,friends,actor("b"),{action:"contacts"},now).data.privateUnread,2);
 r=s.action(base,friends,actor("b"),get("private",{targetId:"a",target:actor("a")}),now);assert.equal(r.data.privateUnread,1);assert.deepEqual(r.data.unreadByPlayer,[{id:"c",count:1}]);
 s=new ChatStore(sql);
 assert.equal(s.action(base,friends,actor("b"),get("global"),now).data.privateUnread,1);
 assert.equal(s.action(base,friends,actor("b"),get("private",{targetId:"c",target:actor("c")}),now).data.privateUnread,0);
 assert.equal(s.action(base,friends,actor("a"),send("private","Neue Nachricht",3,{targetId:"b",target:actor("b")}),now+1).status,200);
 assert.equal(s.action(base,friends,actor("b"),get("global"),now+1).data.privateUnread,1);
 s.deleteAccount("a");assert.equal(s.action(base,friends,actor("b"),get("global"),now+1).data.privateUnread,0);
 }finally{db.close()}
 const html=read("public/index.html"),css=read("public/style.css"),client=read("public/chat-view.js");
 assert.match(html,/id="chatUnread"[^>]+hidden/);assert.match(html,/id="privateTabUnread"/);assert.match(css,/\.chat-unread\{color:#ff4848/);assert.match(client,/badge.hidden=unread===0/);
});

test("synced public profile shares actual cosmetics, statistics and permitted history only, without modifying wallet progression",async()=>{
 const {LobbyDirectory}=await import("../server/lobbies.js");
 const season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date());
 const kv=new Map([["season",season],["wallets",{b:{xp:480,coins:270,owned:["daily-item-12-2-1"],seasonCredits:[],onlineStats:{played:1,wins:1}}}]]);
 const storage={async get(k){return structuredClone(kv.get(k))},async put(k,v){if(typeof k==="string")kv.set(k,structuredClone(v));else for(const [a,b] of Object.entries(k))kv.set(a,structuredClone(b))}};
 const l=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
 const call=async(id,route,args)=>{const r=await l.fetch(new Request("https://internal"+route,{method:"POST",body:JSON.stringify({actor:actor(id),...args})}));return {status:r.status,data:await r.json()}};
 const profile={title:"shield",frame:"bronze",banner:"raven",avatar:"daily-item-12-2-1",played:10,wins:5,losses:3,draws:2,history:[{result:"blue",xp:999,date:"2026-12-16T10:00:00Z",private:"not shared"}],xp:99999,coins:99999,email:"private@example.invalid",game:{private:true}};
 assert.equal((await call("b","/lobby",{action:"syncProfile",profile,targetId:"a"})).status,200);
 const data=(await call("a","/player-profile",{target:actor("b")})).data.profile;
 assert.equal(data.xp,480);assert.equal(data.coins,270);assert.equal(data.level,5);assert.equal(data.profileSynced,true);assert.equal(data.wins,5);assert.equal(data.played,10);
 assert.equal(data.equipmentNames.title,"Schildträger");assert.equal(data.equipmentNames.frame,"Bronzerahmen");assert.equal(data.equipmentNames.banner,"Rabenbanner");assert.equal(data.avatar,"daily-item-12-2-1");
 assert.deepEqual(data.history,[{result:"blue",xp:60,date:"2026-12-16T10:00:00.000Z"}]);assert.equal(data.onlineStats.wins,1);
 for(const key of ["email","owned","game","password","publicProfile","seasonCredits"])assert.equal(key in data,false);
 assert.equal(kv.get("wallets").b.xp,480);
 assert.equal((await call("a","/player-profile",{target:actor("a")})).data.profile.profileSynced,false);
 await call("b","/lobby",{action:"syncProfile",profile:{...profile,frame:"gold",avatar:"daily-item-12-2-5"}});
 const updated=(await call("a","/player-profile",{target:actor("b")})).data.profile;
 assert.equal(updated.frame,"");assert.equal(updated.avatar,"");assert.equal(updated.coins,270);
});
