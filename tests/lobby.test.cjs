const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8"),html=read("public/index.html"),menu=read("public/menu.js"),css=read("public/style.css");
test("portrait lobby includes all navigation and only one match entry",()=>{const main=html.slice(html.indexOf('<section id="mainMenu"'),html.indexOf('<section id="menuPanel"'));for(const name of ["profile","collection","clans","ranked","missions","rewards","friends","settings"])assert.match(main,new RegExp('data-panel="'+name+'"'));assert.equal((main.match(/data-panel="match"/g)||[]).length,1);assert.doesNotMatch(main,/Singleplayer|Multiplayer|Private Partie/);assert.match(main,/hero-menu\.webp/);assert.ok(main.indexOf('class="norse-play-area"')>main.indexOf('class="norse-grid"'));});
test("match selection has three choices and private allows local play",()=>{const match=menu.slice(menu.indexOf('case "match":'),menu.indexOf('case "single":'));for(const label of ["Singleplayer","Multiplayer","Private Partie"])assert.ok(match.includes(label));assert.match(menu,/case "private":[\s\S]*?startLocal/);});
test("approved artwork is bundled and permitted by Android",()=>{const b=fs.readFileSync(path.join(__dirname,"../public/hero-menu.webp"));assert.equal(b.toString("ascii",0,4),"RIFF");assert.equal(b.toString("ascii",8,12),"WEBP");assert.match(read("android/app/src/main/java/de/donnerfaust/axtundklaue/ContentUpdater.java"),/case "webp":return "image\/webp"/);assert.match(css,/\.norse-play\.match-button\{width:100%/);});
test("authoritative lobby applies the same three-turn camouflage timer and persists it",async()=>{
 const E=require("../public/engine.js"),{LobbyDirectory}=await import("../server/lobbies.js"),now=Date.now(),season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date(now));
 const blue={id:"blue-player",name:"Blau",lastSeen:now},red={id:"red-player",name:"Rot",lastSeen:now};
 const game={...E.initial(),pieces:[{id:"h",kind:"warrior",side:"blue",x:5,y:6},{id:"b",kind:"jarl",side:"blue",x:7,y:14},{id:"r",kind:"jarl",side:"red",x:7,y:0}],axes:[],repetitions:{},log:[]},table={seats:[blue.id,red.id],game,matchId:"test-match",status:"active",revision:0,drawOffer:null},room={code:"123456789abc",name:"Test",host:blue.id,players:[blue,red],tables:[table],chat:[]};
 const data=new Map([["season",season],["rooms",{[room.code]:room}]]),storage={async get(k){return data.get(k)},async put(k,v){if(typeof k==="string")data.set(k,v);else for(const [name,value] of Object.entries(k))data.set(name,value)}},lobby=new LobbyDirectory({storage,blockConcurrencyWhile:f=>f()});
 let current=game,revision=0;
 for(const [actor,id,x,y] of [[blue,"h",6,6],[red,"r",8,0],[blue,"h",6,7],[red,"r",9,0],[blue,"h",6,6],[red,"r",8,0]]){
  const move=E.actions(current,id).find(a=>a.type==="move"&&a.x===x&&a.y===y);assert.ok(move);
  const response=await lobby.fetch(new Request("https://internal/lobby",{method:"POST",body:JSON.stringify({actor,action:"move",matchId:"test-match",revision,move})}));assert.equal(response.status,200);
  const answer=await response.json();current=answer.room.tables[0].game;revision++;assert.equal(E.forestRemaining(E.get(current,"h")),3-Math.floor(revision/2));
 }
 assert.equal(E.concealed(current,E.get(current,"h"),"red"),false);assert.equal(data.get("rooms")[room.code].tables[0].game.pieces[0].coverTurns,0);
});
