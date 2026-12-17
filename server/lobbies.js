import "../public/engine.js";
import "../public/cosmetics.js";
import {emptyClans,getClan,clanAction,cleanupClanAccount,advanceWars,warForPlayer,recordClanGame,clanBonuses,bonusAmount} from "./clans.js";
import {recordProgress,progressView,claimProgress} from "./beta-progress.js";
import {emptyFriends,touchFriends,friendView,friendAction,cleanupFriends,areFriends} from "./friends.js";
import {ChatStore} from "./chat.js";
const E=globalThis.AxtKlaue;
const league=p=>p>=3000?3:p>=1500?2:p>=500?1:0;
const catalog=[{id:"shop-rune",kind:"frame",name:"Runenrahmen",price:250},{id:"shop-dragon",kind:"frame",name:"Drachenrahmen",price:750},{id:"shop-raven",kind:"banner",name:"Rabenbanner",price:400},{id:"shop-aurora",kind:"banner",name:"Nordlichtbanner",price:1200},{id:"shop-jarl",kind:"title",name:"Runenmeister",price:600},{id:"shop-avatar",kind:"avatar",name:"Rabenemblem",price:300}];
const monthlyNames=["Eisrunenrahmen","Odins Rabenbanner","Weltenbaumrahmen","Sturmwappen","Blütenbanner","Sonnenrahmen","Drachenbootbanner","Ährenrahmen","Ernterunenbanner","Nebelrahmen","Wolfsbanner","Frostfeuerrahmen"];
const themes=["Frost und Eis","Odins Raben","Erwachen der Natur","Frühlingsstürme","Blütezeit","Sommersonnenwende","Seefahrer","Sommerernte","Erntedank","Nebel und Ahnen","Dunkle Zeit","Julfest"];
const monthlyItem=month=>{const i=Number(month.slice(-2))-1;return {id:"month-"+month,kind:[0,2,5,7,9,11].includes(i)?"frame":"banner",name:monthlyNames[i]+" · "+month,price:900,theme:themes[i],month}};
const reply=(data,status=200)=>Response.json(data,{status});
export function inActiveRound(rooms,id,now=Date.now()){
 return Object.values(rooms).some(r=>r.players.some(p=>p.id===id&&now-(p.lastSeen||now)<=45000)&&r.tables.some(t=>t.status==="active"&&!t.game?.winner&&t.seats.includes(id)));
}
const P=globalThis.AxtProgress,C=globalThis.AxtCosmetics;
const statNumber=v=>Number.isSafeInteger(v)&&v>=0?Math.min(v,1000000000):0;
function profileStats(raw={}){const wins=statNumber(raw.wins),losses=statNumber(raw.losses),draws=statNumber(raw.draws);return {wins,losses,draws,played:Math.max(statNumber(raw.played),wins+losses+draws)}}
function sanitizedSnapshot(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const fields=Object.fromEntries(["title","frame","banner","avatar"].map(k=>[k,typeof raw[k]==="string"&&/^[a-zA-Z0-9:_-]{1,160}$/.test(raw[k])?raw[k]:""]));
 const history=(Array.isArray(raw.history)?raw.history:[]).slice(0,30).filter(h=>h&&Object.hasOwn(P.points,h.result)&&typeof h.date==="string"&&h.date.length<=40&&Number.isFinite(Date.parse(h.date))).map(h=>({result:h.result,xp:P.points[h.result],date:new Date(h.date).toISOString()}));
 return {...fields,...profileStats(raw),history};
}
function publicEquipment(snapshot,w,rewards,id){
 const owned=new Set(w.owned||[]),level=P.level(w.xp||0);
 const season=Object.values(rewards).filter(r=>r.accountId===id).flatMap(r=>[{id:r.id+":title",kind:"title",name:r.title},...(r.items||[]).filter(x=>x!=="abzeichen").map(x=>({id:r.id+":"+x,kind:x.includes("rahmen")?"frame":"banner",name:["Bronze","Silber","Gold","Platin"][r.league]+" "+(r.theme||"Saison")+" "+x+" · "+r.season}))]);
 const result={},names={};
 for(const kind of ["title","frame","banner","avatar"]){
  const value=snapshot?.[kind],daily=C.daily(value),monthly=typeof value==="string"&&/^month-\d{4}-(0[1-9]|1[0-2])$/.test(value)?monthlyItem(value.slice(6)):null;
  const item=P.rewards.find(r=>r.id===value&&r.kind===kind&&r.level<=level)||season.find(r=>r.id===value&&r.kind===kind)||(owned.has(value)?[daily,monthly,...catalog].find(r=>r?.id===value&&r.kind===kind):null);
  result[kind]=item?.id||(kind==="title"?"wanderer":"");names[kind]=item?.name||(kind==="title"?"Wanderer":"Standard");
 }
 return {...result,equipmentNames:names};
}
function publicPlayerProfile(target,clans,friends,wallets,rooms,actor,now,rewards){
 const wallet=wallets[target.id]||{},stats=profileStats(wallet.onlineStats),clan=getClan(clans,target.id),view=friendView(friends,actor,now),snapshot=wallet.publicProfile;
 return {id:target.id,name:target.name,xp:statNumber(wallet.xp),coins:statNumber(wallet.coins),level:P.level(wallet.xp||0),onlineStats:stats,...(snapshot?profileStats(snapshot):stats),history:snapshot?.history||[],profileSynced:!!snapshot,...publicEquipment(wallet.equipment||snapshot,wallet,rewards,target.id),clan:clan?{name:clan.name,tag:clan.tag}:null,friendship:target.id===actor.id?"self":view.friends.some(p=>p.id===target.id)?"accepted":view.incoming.some(p=>p.id===target.id)?"incoming":view.outgoing.some(p=>p.id===target.id)?"outgoing":"none",privateAllowed:target.id!==actor.id&&!inActiveRound(rooms,actor.id,now)&&!inActiveRound(rooms,target.id,now)};
}

export class LobbyDirectory {
 constructor(ctx){this.ctx=ctx}
 chatStorage(){return this.chatStore??=new ChatStore(this.ctx.storage.sql)}
 async scheduleClanAlarm(clans){const store=this.ctx.storage;if(typeof store.setAlarm!=="function")return;const deadlines=Object.values(clans.wars).map(w=>w.endsAt);const target=deadlines.length?Math.min(...deadlines):null;const current=typeof store.getAlarm==="function"?await store.getAlarm():null;if(target!==null&&current!==target)await store.setAlarm(target);else if(target===null&&current!==null&&typeof store.deleteAlarm==="function")await store.deleteAlarm()}
 async alarm(){return this.ctx.blockConcurrencyWhile(async()=>{const clans=await this.ctx.storage.get("clans-v1")||emptyClans();advanceWars(clans,Date.now());await this.ctx.storage.put("clans-v1",clans);await this.scheduleClanAlarm(clans)})}
 async fetch(req){return this.ctx.blockConcurrencyWhile(async()=>{
 const route=new URL(req.url).pathname;if(route==="/clan-health"){
 const m=await this.ctx.storage.get("admin-match-stats-v1")||{completed:0,decisive:0,draws:0};
 const rooms=await this.ctx.storage.get("rooms")||{};const now=Date.now();
 const active=Object.values(rooms).reduce((n,r)=>n+r.tables.filter(t=>t.status==="active"&&t.seats.every(id=>r.players.some(p=>p.id===id&&now-(p.lastSeen||now)<=45000))).length,0);
 let chat=0;try{this.chatStorage().rows("SELECT COUNT(*) AS ok FROM axt_chat_private_read");chat=1}catch{}
 return reply({clans:1,chat,chatRevision:chat===1?2:0,profileRevision:1,crossplayRevision:1,stats:{...m,active}});
 }
 const {actor,action,startBlocked,...args}=await req.json();
 const clans=await this.ctx.storage.get("clans-v1")||emptyClans();
 if(route==="/chat"){
  const now=Date.now();
  const rooms=await this.ctx.storage.get("rooms")||{};
  if(inActiveRound(rooms,actor.id,now))return reply({error:"Während einer laufenden Partie ist ausschließlich der Partie-Chat verfügbar.",code:"IN_MATCH"},409);
  if(args.channel==="private"&&["read","send"].includes(action)&&inActiveRound(rooms,args.targetId,now))return reply({error:"Der Spieler ist in einer laufenden Partie. Private Nachrichten sind derzeit nicht verfügbar.",code:"IN_MATCH"},409);
  const friends=await this.ctx.storage.get("friends-v1")||emptyFriends();
  const result=this.chatStorage().action(clans,friends,actor,{action,...args},now);return reply(result.data,result.status)
 }
 if(route==="/player-profile"){
  const target=args.target;if(!target?.id||typeof target.name!=="string")return reply({error:"Spieler nicht gefunden"},404);
  const [friends,wallets,rooms,rewards]=await Promise.all([this.ctx.storage.get("friends-v1"),this.ctx.storage.get("wallets"),this.ctx.storage.get("rooms"),this.ctx.storage.get("seasonRewards")]);
  return reply({profile:publicPlayerProfile(target,clans,friends||emptyFriends(),wallets||{},rooms||{},actor,Date.now(),rewards||{})});
 }
 if(route==="/clan-account-delete"){if(this.ctx.storage.sql)this.chatStorage().deleteAccount(actor.id);cleanupClanAccount(clans,actor.id,Date.now());const friends=await this.ctx.storage.get("friends-v1")||emptyFriends();cleanupFriends(friends,actor.id);const fields={"clans-v1":clans,"friends-v1":friends};for(const key of ["wallets","scores","queue","outcomes"]){const value=await this.ctx.storage.get(key)||{};delete value[actor.id];fields[key]=value}const rewards=await this.ctx.storage.get("seasonRewards")||{};for(const [key,row] of Object.entries(rewards))if(row.accountId===actor.id)delete rewards[key];fields.seasonRewards=rewards;const rooms=await this.ctx.storage.get("rooms")||{};for(const [code,room] of Object.entries(rooms))if(room.players.some(p=>p.id===actor.id))delete rooms[code];fields.rooms=rooms;await this.ctx.storage.put(fields);await this.scheduleClanAlarm(clans);return reply({ok:true});}
 const rooms=await this.ctx.storage.get("rooms")||{};
 const metrics=await this.ctx.storage.get("admin-match-stats-v1")||{completed:0,decisive:0,draws:0};
 const now=Date.now(), outcomes=await this.ctx.storage.get("outcomes")||{},scores=await this.ctx.storage.get("scores")||{},queue=await this.ctx.storage.get("queue")||{},rewards=await this.ctx.storage.get("seasonRewards")||{};
 const wallets=await this.ctx.storage.get("wallets")||{};const wallet=id=>wallets[id]??={coins:0,owned:[],xp:0,seasonCredits:[]};
 const season=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit"}).format(new Date(now));const previousSeason=await this.ctx.storage.get("season");
 if(previousSeason!==season){if(previousSeason)for(const [id,row] of Object.entries(scores)){if((row.played||0)<10)continue;const l=league(row.points),key=previousSeason+":"+id;rewards[key]??={id:key,accountId:id,season:previousSeason,league:l,coins:[250,750,1500,3000][l],xp:[200,500,1000,2000][l],title:["Krieger der Nordsee","Veteran der Nordsee","Champion der Nordsee","Legende der Nordsee"][l],theme:themes[Number(previousSeason.slice(-2))-1],items:[["abzeichen"],["abzeichen","rahmen"],["abzeichen","rahmen","banner"],["abzeichen","animierter-rahmen","animiertes-banner"]][l]};}for(const id of Object.keys(scores))delete scores[id];for(const id of Object.keys(queue))if(queue[id].mode==="ranked")delete queue[id];for(const r of Object.values(rooms))if(r.mode==="ranked"){for(const p of r.players)outcomes[p.id]={cancelled:true,at:now};delete rooms[r.code]}await this.ctx.storage.put({season,scores,queue,rooms,outcomes,seasonRewards:rewards})}
 const friends=await this.ctx.storage.get("friends-v1")||emptyFriends();touchFriends(friends,actor,now);await this.ctx.storage.put("friends-v1",friends);
 const personal=Object.values(rewards).filter(r=>r.accountId===actor.id);const w=wallet(actor.id);for(const r of personal){if(!w.seasonCredits.includes(r.id)){w.coins+=r.coins??[250,750,1500,3000][r.league];w.xp+=r.xp;w.seasonCredits.push(r.id)}}await this.ctx.storage.put("wallets",wallets);
 if(typeof action==="string"&&action.startsWith("clan")){const result=clanAction(clans,actor,w.xp,action,args,now);await this.ctx.storage.put("clans-v1",clans);await this.scheduleClanAlarm(clans);return reply(result.data,result.status)}
 if(action==="seasonRewards"){const clan=getClan(clans,actor.id);return reply({rewards:personal,wallet:w,equipment:(w.equipment||w.publicProfile)?publicEquipment(w.equipment||w.publicProfile,w,rewards,actor.id):null,clan:clan?{name:clan.name,tag:clan.tag}:null})}
 if(action==="syncProfile"){const snapshot=sanitizedSnapshot(args.profile);if(!snapshot)return reply({error:"Ungültiges Spielerprofil"},400);if(args.equipmentMode==="shared"&&!w.equipment)w.equipment=publicEquipment(w.publicProfile||snapshot,w,rewards,actor.id);const previous=w.publicProfile;if(w.equipment&&previous){const priorStats=profileStats(previous);if(priorStats.played>snapshot.played)Object.assign(snapshot,priorStats);const history=new Map([...previous.history||[],...snapshot.history].map(h=>[h.date+":"+h.result,h]));snapshot.history=[...history.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,30)}w.publicProfile=snapshot;await this.ctx.storage.put("wallets",wallets);return reply({ok:true});}
 if(action==="syncEquipment"){
  const changes=args.changes,kinds=["title","frame","banner","avatar"];
  if(!changes||typeof changes!=="object"||Array.isArray(changes)||Object.keys(changes).length===0||Object.keys(changes).some(k=>!kinds.includes(k)||typeof changes[k]!=="string"))return reply({error:"Ungültige Ausrüstung"},400);
  const old=publicEquipment(w.equipment||w.publicProfile,w,rewards,actor.id);
  const next=publicEquipment({...old,...changes},w,rewards,actor.id);
  if(Object.keys(changes).some(k=>next[k]!==changes[k]))return reply({error:"Ausrüstung noch nicht freigeschaltet.",equipment:old},403);
  w.equipment=next;await this.ctx.storage.put("wallets",wallets);return reply({ok:true,equipment:next});
 }
 if(action==="progress"){const data=progressView(w,now);await this.ctx.storage.put("wallets",wallets);return reply(data)}
 if(action==="claimProgress"){const result=claimProgress(w,now,args);await this.ctx.storage.put("wallets",wallets);return reply(result.data||{error:result.error},result.status)}
 if(["friendState","friendRequest","friendRespond","friendRemove"].includes(action)){const result=friendAction(friends,actor,action,args,now);await this.ctx.storage.put("friends-v1",friends);return reply(result.data,result.status)}
 if(route==="/tutorial-reward"&&action==="tutorialReward"){if(!w.tutorialReward){w.coins+=15;w.xp+=60;w.tutorialReward={version:1,coins:15,xp:60,date:new Date(now).toISOString()};recordProgress(w,"win",now);await this.ctx.storage.put("wallets",wallets);}return reply({reward:w.tutorialReward});}
 if(action==="syncOffline"){if(!Array.isArray(args.matches)||args.matches.length>30)return reply({error:"Ungültige Partien"},400);w.offlineMatches??={};for(const m of args.matches){if(!m||typeof m.id!=="string"||!/^[a-zA-Z0-9-]{8,80}$/.test(m.id)||!["blue","red","draw"].includes(m.result))continue;if(Object.hasOwn(w.offlineMatches,m.id))continue;w.offlineMatches[m.id]=true;w.coins+=m.result==="blue"?15:m.result==="red"?5:10;w.xp+=m.result==="blue"?60:m.result==="red"?30:45;recordProgress(w,m.result==="blue"?"win":m.result==="red"?"loss":"draw",now)}await this.ctx.storage.put("wallets",wallets);return reply({wallet:w,accepted:args.matches.filter(m=>m&&Object.hasOwn(w.offlineMatches,m.id)).map(m=>m.id)})}
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
 const types=[["frame","Runenrahmen",250],["banner","Wappenbanner",400],["avatar","Rabenemblem",300],["title","Hüter",600],["frame","Schildrahmen",500],["banner","Drachenbanner",750],["avatar","Wolfsemblem",350],["frame","Jarlrahmen",900],["banner","Runenbanner",650],["title","Meister",800]];
 const variants=["Bronze","Silber","Gold","Eisen","Bernstein","Obsidian"];
 const dailyItem=(month,i,v)=>{const [kind,name,price]=types[i],theme=themes[Number(month)-1];return {id:"daily-item-"+month+"-"+i+"-"+v,kind,name:theme+" · "+variants[v]+" "+name,price:price+v*50,theme}};
 const dayIndex=Math.floor(Date.parse(day+"T00:00:00Z")/86400000);
 const month=day.slice(5,7);
 const discount=clanBonuses(getClan(clans,actor.id)).discount;const offers=types.map((_,i)=>{const item={...dailyItem(month,i,(dayIndex+i)%variants.length),day};if(discount){item.basePrice=item.price;item.discountPercent=discount;item.price-=bonusAmount(item.price,discount);}return item;});
 const legacy=id=>{const m=/^daily-(\d{4})-(\d{2})-(\d{2})-([0-9])$/.exec(id);return m?dailyItem(m[2],Number(m[4]),0).id:id};
 w.owned=[...new Set(w.owned.map(legacy))];await this.ctx.storage.put("wallets",wallets);
 const ownedDaily=w.owned.map(id=>{const m=/^daily-item-(0[1-9]|1[0-2])-([0-9])-([0-5])$/.exec(id);return m?dailyItem(m[1],Number(m[2]),Number(m[3])):null}).filter(Boolean);
 if(action==="shop")return reply({catalog:offers,ownedCatalog:[...catalog,...ownedDaily,...w.owned.filter(id=>/^month-\d{4}-\d{2}$/.test(id)).map(id=>monthlyItem(id.slice(6)))],wallet:w,day,month:season,theme:themes[Number(season.slice(-2))-1]});
 if(action==="buy"){const item=offers.find(i=>i.id===args.id);if(!item)return reply({error:"Artikel nicht gefunden"},404);if(w.owned.includes(item.id))return reply({wallet:w});if(args.expectedPrice!==undefined&&args.expectedPrice!==item.price)return reply({error:"Preis geändert. Bitte Händler aktualisieren."},409);if(w.coins<item.price)return reply({error:"Nicht genügend Silbermünzen"},409);w.coins-=item.price;w.owned.push(item.id);await this.ctx.storage.put("wallets",wallets);return reply({wallet:w})}
 const points=id=>scores[id]?.points||0;const settle=(r,t)=>{if(t.game?.winner&&!t.metricsCounted){t.metricsCounted=true;metrics.completed++;metrics[t.game.winner==="draw"?"draws":"decisive"]++}if(r.mode&&t.game?.winner)recordClanGame(clans,t,r.mode,now);if(r.mode&& !t.paid&&t.game?.winner){t.paid=true;for(let i=0;i<2;i++){const w=wallet(t.seats[i]);const win=t.game.winner===(i===0?"blue":"red");const bonus=clanBonuses(getClan(clans,t.seats[i])),coins=t.game.winner==="draw"?25:win?50:15,xp=t.game.winner==="draw"?45:win?60:30;w.coins+=coins+bonusAmount(coins,bonus.silver);w.xp+=xp+bonusAmount(xp,bonus.xp);recordProgress(w,t.game.winner==="draw"?"draw":win?"win":"loss",now,true)}}if(r.mode!=="ranked"||t.season!==season||t.rated||!t.game?.winner)return;t.rated=true;for(let i=0;i<2;i++){const id=t.seats[i],p=points(id),won=t.game.winner===(i===0?"blue":"red"),delta=t.game.winner==="draw"?0:won?25:-[15,20,25,30][t.league??league(p)];scores[id]={id,name:r.players.find(x=>x.id===id)?.name||scores[id]?.name||"Spieler",points:Math.max(0,p+delta),played:(scores[id]?.played||0)+1} }};
 const depart=(r,id,cancel=false)=>{for(const t of r.tables){if(t.status!=="active")continue;const i=t.seats.indexOf(id);if(i>=0&&!cancel){t.game={...t.game,winner:i===0?"red":"blue",reason:"Gegner hat die Lobby verlassen."};t.status="finished";t.revision++;settle(r,t);outcomes[t.seats[1-i]]= {game:t.game,at:now}}else if(r.host===id){for(const p of t.seats)if(p!==id)outcomes[p]={cancelled:true,at:now}}}if(r.host===id)delete rooms[r.code];else{r.players=r.players.filter(p=>p.id!==id);for(const t of r.tables)if(t.seats.includes(id)){if(t.status==="waiting")t.seats=t.seats.map(p=>p===id?null:p);else Object.assign(t,{seats:[null,null],status:"waiting",game:null,matchId:null,drawOffer:null})}}};
 for(const r of Object.values(rooms)){for(const p of [...r.players])if(rooms[r.code]&&now-(p.lastSeen||now)>45000)depart(r,p.id)}
 for(const [id,o] of Object.entries(outcomes))if(now-o.at>300000)delete outcomes[id];
 const room=Object.values(rooms).find(r=>r.players.some(p=>p.id===actor.id));
 if(room)room.players.find(p=>p.id===actor.id).lastSeen=now;actor.lastSeen=now;await this.ctx.storage.put({rooms,outcomes,scores,wallets,"clans-v1":clans,"admin-match-stats-v1":metrics});await this.scheduleClanAlarm(clans);
 const view=r=>({mode:r.mode||null,code:r.code,name:r.name,private:r.private,locked:!!r.passwordHash,host:r.host,players:r.players,tables:r.tables.map(t=>{const {matchChat,...rest}=t;return t.seats.includes(actor.id)?{...rest,matchChat:matchChat||[]}:rest}),chat:r.tables.some(t=>t.status==="active"&&!t.game?.winner&&t.seats.includes(actor.id))?[]:r.chat});
 const hash=async p=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(p))),b=>b.toString(16).padStart(2,"0")).join("");
 if(action==="friendInvite"){if(startBlocked)return reply({error:startBlocked,code:"ONLINE_START_BLOCKED"},503);const target=args.targetId;if(typeof target!=="string"||!areFriends(friends,actor.id,target))return reply({error:"Nur bestätigte Freunde können eingeladen werden."},403);if(room&&(room.mode||room.host!==actor.id||room.players.length>=4))return reply({error:"Verlasse zuerst deine derzeitige Partie."},409);let r=room;if(!r){const code=crypto.randomUUID().replaceAll("-","").slice(0,12);r=rooms[code]={code,name:"Freunde · "+actor.name,private:true,host:actor.id,players:[actor],tables:[{seats:[null,null],status:"waiting"},{seats:[null,null],status:"waiting"}],chat:[]}}for(const [id,i] of Object.entries(friends.invites))if(i.from===actor.id&&i.to===target)delete friends.invites[id];const id=crypto.randomUUID();friends.invites[id]={id,from:actor.id,to:target,code:r.code,expires:now+300000};await this.ctx.storage.put({rooms,"friends-v1":friends});return reply({room:view(r)})}
 if(action==="friendInvitation"){const i=typeof args.id==="string"?friends.invites[args.id]:null;if(!i||i.to!==actor.id||!areFriends(friends,i.from,actor.id))return reply({error:"Einladung nicht verfügbar."},404);if(args.accept===false){delete friends.invites[i.id];await this.ctx.storage.put("friends-v1",friends);return reply(friendView(friends,actor,now))}if(args.accept!==true)return reply({error:"Ungültige Antwort."},400);if(startBlocked)return reply({error:startBlocked,code:"ONLINE_START_BLOCKED"},503);const r=rooms[i.code];if(room||!r||r.host!==i.from||r.mode||r.players.length>=4)return reply({error:"Lobby nicht verfügbar oder bereits in einer Partie."},409);r.players.push(actor);delete friends.invites[i.id];await this.ctx.storage.put({rooms,"friends-v1":friends});return reply({room:view(r)})}
 if(action==="rankings"){const rows=Object.values(scores).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));return reply({season,theme:themes[Number(season.slice(-2))-1],monthlyItem:monthlyItem(season),points:points(actor.id),league:league(points(actor.id)),level:1+Math.floor(w.xp/100),played:scores[actor.id]?.played||0,rows:[3,2,1,0].flatMap(l=>rows.filter(r=>league(r.points)===l).slice(0,100))})}
 if(action==="search"||action==="searchCancel"){
 for(const [id,q] of Object.entries(queue))if(now>=q.deadline||now-q.lastSeen>45000)delete queue[id];
 const saveQueue=async()=>{await this.ctx.storage.put({queue,"clans-v1":clans});await this.scheduleClanAlarm(clans)};if(action==="searchCancel"){delete queue[actor.id];await saveQueue();return reply({room:room?view(room):null})}if(room)return reply({room:view(room)});
 if(startBlocked){delete queue[actor.id];await saveQueue();return reply({error:startBlocked,code:"ONLINE_START_BLOCKED"},503)}
 if(!["ranked","casual","clan"].includes(args.mode))return reply({error:"Ungültiger Modus"},400);
 if(args.mode==="ranked"&&w.xp<900)return reply({error:"Gewertete Partien ab Level 10."},403);
 const deadline=Number(args.deadline);if(!Number.isFinite(deadline)||deadline<=now){delete queue[actor.id];await saveQueue();return reply({timeout:true})}
 const war=args.mode==="clan"?warForPlayer(clans,actor.id,now):null;if(args.mode==="clan"&&!war){delete queue[actor.id];await saveQueue();return reply({error:"Dein Clan hat noch keinen aktiven Gegner."},409);}
 queue[actor.id]={actor,mode:args.mode,deadline:Math.min(deadline,now+600000),lastSeen:now,...(war?{warId:war.id,clanId:war.clanId}:{})};
 const other=Object.values(queue).find(q=>q.actor.id!==actor.id&&q.mode===args.mode&&(args.mode!=="ranked"||league(points(q.actor.id))===league(points(actor.id)))&&(args.mode!=="clan"||(q.warId===war.id&&q.clanId===war.opponentId&&getClan(clans,q.actor.id)?.id===war.opponentId))&&!Object.values(rooms).some(r=>r.players.some(p=>p.id===q.actor.id)));
 if(other){const code=crypto.randomUUID().replaceAll("-","").slice(0,12);const opponent={...other.actor,lastSeen:now};rooms[code]={code,name:war?"Clan-Match":"Multiplayer",mode:args.mode,private:true,host:opponent.id,players:[opponent,actor],tables:[{seats:[opponent.id,actor.id],status:"active",season,league:league(points(actor.id)),matchId:crypto.randomUUID(),game:E.initial(),revision:0,drawOffer:null,...(war?{clanWar:{id:war.id,clans:[other.clanId,war.clanId]}}:{})}],chat:[]};delete queue[actor.id];delete queue[opponent.id];await this.ctx.storage.put({rooms,queue,"clans-v1":clans});await this.scheduleClanAlarm(clans);return reply({room:view(rooms[code])})}await saveQueue();return reply({waiting:true})}

 if(action==="list")return reply({rooms:Object.values(rooms).filter(r=>!r.private).map(r=>({code:r.code,name:r.name,count:r.players.length,locked:!!r.passwordHash}))});
 if(action==="state"){const outcome=outcomes[actor.id];if(outcome){delete outcomes[actor.id];await this.ctx.storage.put("outcomes",outcomes)}return reply({room:room?view(room):null,outcome})}
 if(startBlocked&&["create","join","seat"].includes(action))return reply({error:startBlocked,code:"ONLINE_START_BLOCKED"},503);
 if(action==="create"){if(room)return reply({error:"Bereits in einer Lobby"},409);if(typeof args.name!=="string"||!args.name.trim()||args.name.length>60)return reply({error:"Ungültiger Lobbyname"},400);if(args.password!=null&&(typeof args.password!=="string"||args.password.length>64))return reply({error:"Ungültiges Passwort"},400);const code=crypto.randomUUID().replaceAll("-","").slice(0,12);rooms[code]={code,name:args.name.trim(),private:args.private===true,passwordHash:args.password?await hash(code+args.password):null,host:actor.id,players:[actor],tables:[{seats:[null,null],status:"waiting"},{seats:[null,null],status:"waiting"}],chat:[]};await this.ctx.storage.put("rooms",rooms);return reply({room:view(rooms[code])})}
 if(action==="join"){if(room)return reply({error:"Bereits in einer Lobby"},409);const r=typeof args.code==="string"&&/^[a-f0-9]{12}$/.test(args.code)?rooms[args.code]:null;if(!r)return reply({error:"Lobby nicht gefunden"},404);if(r.players.length>=4)return reply({error:"Lobby voll"},409);if(r.passwordHash&&r.passwordHash!==await hash(r.code+String(args.password||"")))return reply({error:"Falsches Passwort"},403);r.players.push(actor);await this.ctx.storage.put("rooms",rooms);return reply({room:view(r)})}
 if(!room)return reply({error:"Keine Lobby"},404);
 if(action==="leave"||action==="update"){depart(room,actor.id,action==="update");await this.ctx.storage.put({rooms,outcomes,scores,wallets,"clans-v1":clans,"admin-match-stats-v1":metrics});await this.scheduleClanAlarm(clans);return reply({room:null})}
 if(action==="seat"){const t=room.tables[args.table];if(!t||![0,1].includes(args.seat)||t.status!=="waiting"||t.seats[args.seat])return reply({error:"Platz nicht verfügbar"},409);if(room.tables.some(x=>x.status!=="waiting"&&x.seats.includes(actor.id)))return reply({error:"Kehre zuerst zur Lobby zurück."},409);for(const x of room.tables)if(x.status==="waiting")x.seats=x.seats.map(y=>y===actor.id?null:y);t.seats[args.seat]=actor.id;if(t.seats.every(Boolean)){t.status="active";t.metricsCounted=false;t.paid=false;t.rated=false;t.matchId=crypto.randomUUID();t.game=E.initial();t.revision=0;t.drawOffer=null;t.matchChat=[];t.participantIds=null}}
 else if(["move","draw","resign"].includes(action)){const t=room.tables.find(t=>t.matchId===args.matchId&&t.seats.includes(actor.id));if(!t||t.status!=="active")return reply({error:"Keine aktive Partie"},409);const side=t.seats[0]===actor.id?"blue":"red";if(action==="move"){if(t.game.turn!==side||args.revision!==t.revision)return reply({error:"Nicht am Zug oder veralteter Spielstand"},409);try{t.game=E.apply(t.game,args.move)}catch{return reply({error:"Ungültiger Zug"},400)}t.drawOffer=null;t.revision++}else if(action==="resign"){t.game={...t.game,winner:side==="blue"?"red":"blue",reason:"Gegner hat aufgegeben."};t.revision++}else{if(t.drawOffer&&t.drawOffer!==actor.id){if(args.accept===true){t.game=E.draw(t.game);t.revision++}t.drawOffer=null}else if(args.accept!==false)t.drawOffer=actor.id}if(t.game.winner){t.status="finished";t.winner=t.game.winner;settle(room,t)}}
 else if(action==="matchChat"){
  const t=room.tables.find(t=>t.matchId===args.matchId&&t.seats.includes(actor.id));
  if(!t||t.status!=="active"||t.game?.winner)return reply({error:"Keine aktive Partie"},409);
  if(typeof args.message!=="string"||!args.message.trim()||args.message.length>500||/[\x00-\x1f\x7f]/.test(args.message))return reply({error:"Ungültige Nachricht"},400);
  t.matchChat??=[];if(t.matchChat.filter(m=>m.playerId===actor.id&&now-m.at<10000).length>=5)return reply({error:"Bitte warte einen Moment."},429);
  t.matchChat.push({id:crypto.randomUUID(),playerId:actor.id,name:actor.name,message:args.message.trim(),at:now});t.matchChat=t.matchChat.slice(-100);
 }
 else if(action==="returnLobby"){
  if(room.mode)return reply({error:"Keine private Lobby"},409);
  if(room.tables.some(t=>t.status==="active"&&t.seats.includes(actor.id)))return reply({error:"Partie läuft noch"},409);
  for(const t of room.tables)if(t.status==="finished"&&t.seats.includes(actor.id)){
   t.participantIds??=[...t.seats];t.seats=t.seats.map(id=>id===actor.id?null:id);
   if(!t.seats.some(Boolean))Object.assign(t,{status:"waiting",game:null,matchId:null,drawOffer:null,matchChat:[],participantIds:null});
  }
 }
 else if(action==="chat"){
  if(room.mode||room.tables.some(t=>t.status==="active"&&!t.game?.winner&&t.seats.includes(actor.id)))return reply({error:"Während einer Partie ist nur der Partie-Chat verfügbar.",code:"IN_MATCH"},409);
  if(typeof args.message!=="string"||!args.message.trim()||args.message.length>500||/[\x00-\x1f\x7f]/.test(args.message))return reply({error:"Ungültige Nachricht"},400);
  if(room.chat.filter(m=>m.playerId===actor.id&&now-m.at<10000).length>=5)return reply({error:"Bitte warte einen Moment."},429);
  room.chat.push({id:crypto.randomUUID(),playerId:actor.id,name:actor.name,message:args.message.trim(),at:now});room.chat=room.chat.slice(-100)
 }
 else return reply({error:"Unbekannte Aktion"},400);
 await this.ctx.storage.put({rooms,scores,wallets,"clans-v1":clans,"admin-match-stats-v1":metrics});await this.scheduleClanAlarm(clans);return reply({room:view(room)})
 })}
}

