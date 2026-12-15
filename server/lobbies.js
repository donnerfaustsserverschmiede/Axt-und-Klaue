import "../public/engine.js";
const E=globalThis.AxtKlaue;
const reply=(data,status=200)=>Response.json(data,{status});
export class LobbyDirectory {
 constructor(ctx){this.ctx=ctx}
 async fetch(req){return this.ctx.blockConcurrencyWhile(async()=>{
 const {actor,action,...args}=await req.json();
 const rooms=await this.ctx.storage.get("rooms")||{};
 const now=Date.now(), outcomes=await this.ctx.storage.get("outcomes")||{};
 const depart=(r,id,cancel=false)=>{for(const t of r.tables){if(t.status!=="active")continue;const i=t.seats.indexOf(id);if(i>=0&&!cancel){t.game={...t.game,winner:i===0?"red":"blue",reason:"Gegner hat die Lobby verlassen."};t.status="finished";t.revision++;outcomes[t.seats[1-i]]= {game:t.game,at:now}}else if(r.host===id){for(const p of t.seats)if(p!==id)outcomes[p]={cancelled:true,at:now}}}if(r.host===id)delete rooms[r.code];else{r.players=r.players.filter(p=>p.id!==id);for(const t of r.tables)if(t.seats.includes(id)){if(t.status==="waiting")t.seats=t.seats.map(p=>p===id?null:p);else Object.assign(t,{seats:[null,null],status:"waiting",game:null,matchId:null,drawOffer:null})}}};
 for(const r of Object.values(rooms)){for(const p of [...r.players])if(rooms[r.code]&&now-(p.lastSeen||now)>45000)depart(r,p.id)}
 for(const [id,o] of Object.entries(outcomes))if(now-o.at>300000)delete outcomes[id];
 const room=Object.values(rooms).find(r=>r.players.some(p=>p.id===actor.id));
 if(room)room.players.find(p=>p.id===actor.id).lastSeen=now;actor.lastSeen=now;await this.ctx.storage.put("rooms",rooms);await this.ctx.storage.put("outcomes",outcomes);
 const view=r=>({code:r.code,name:r.name,private:r.private,locked:!!r.passwordHash,host:r.host,players:r.players,tables:r.tables,chat:r.chat});
 const hash=async p=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(p))),b=>b.toString(16).padStart(2,"0")).join("");
 if(action==="list")return reply({rooms:Object.values(rooms).filter(r=>!r.private).map(r=>({code:r.code,name:r.name,count:r.players.length,locked:!!r.passwordHash}))});
 if(action==="state"){const outcome=outcomes[actor.id];if(outcome){delete outcomes[actor.id];await this.ctx.storage.put("outcomes",outcomes)}return reply({room:room?view(room):null,outcome})}
 if(action==="create"){if(room)return reply({error:"Bereits in einer Lobby"},409);if(typeof args.name!=="string"||!args.name.trim()||args.name.length>60)return reply({error:"Ungültiger Lobbyname"},400);if(args.password!=null&&(typeof args.password!=="string"||args.password.length>64))return reply({error:"Ungültiges Passwort"},400);const code=crypto.randomUUID().replaceAll("-","").slice(0,12);rooms[code]={code,name:args.name.trim(),private:args.private===true,passwordHash:args.password?await hash(code+args.password):null,host:actor.id,players:[actor],tables:[{seats:[null,null],status:"waiting"},{seats:[null,null],status:"waiting"}],chat:[]};await this.ctx.storage.put("rooms",rooms);return reply({room:view(rooms[code])})}
 if(action==="join"){if(room)return reply({error:"Bereits in einer Lobby"},409);const r=typeof args.code==="string"&&/^[a-f0-9]{12}$/.test(args.code)?rooms[args.code]:null;if(!r)return reply({error:"Lobby nicht gefunden"},404);if(r.players.length>=4)return reply({error:"Lobby voll"},409);if(r.passwordHash&&r.passwordHash!==await hash(r.code+String(args.password||"")))return reply({error:"Falsches Passwort"},403);r.players.push(actor);await this.ctx.storage.put("rooms",rooms);return reply({room:view(r)})}
 if(!room)return reply({error:"Keine Lobby"},404);
 if(action==="leave"||action==="update"){depart(room,actor.id,action==="update");await this.ctx.storage.put("rooms",rooms);await this.ctx.storage.put("outcomes",outcomes);return reply({room:null})}
 if(action==="seat"){const t=room.tables[args.table];if(!t||![0,1].includes(args.seat)||t.status!=="waiting"||t.seats[args.seat])return reply({error:"Platz nicht verfügbar"},409);if(room.tables.some(x=>x.status==="active"&&x.seats.includes(actor.id)))return reply({error:"Partie läuft"},409);for(const x of room.tables)if(x.status==="waiting")x.seats=x.seats.map(y=>y===actor.id?null:y);t.seats[args.seat]=actor.id;if(t.seats.every(Boolean)){t.status="active";t.matchId=crypto.randomUUID();t.game=E.initial();t.revision=0;t.drawOffer=null}}
 else if(["move","draw","resign"].includes(action)){const t=room.tables.find(t=>t.matchId===args.matchId&&t.seats.includes(actor.id));if(!t||t.status!=="active")return reply({error:"Keine aktive Partie"},409);const side=t.seats[0]===actor.id?"blue":"red";if(action==="move"){if(t.game.turn!==side||args.revision!==t.revision)return reply({error:"Nicht am Zug oder veralteter Spielstand"},409);try{t.game=E.apply(t.game,args.move)}catch{return reply({error:"Ungültiger Zug"},400)}t.drawOffer=null;t.revision++}else if(action==="resign"){t.game={...t.game,winner:side==="blue"?"red":"blue",reason:"Gegner hat aufgegeben."};t.revision++}else{if(t.drawOffer&&t.drawOffer!==actor.id){if(args.accept===true){t.game=E.draw(t.game);t.revision++}t.drawOffer=null}else if(args.accept!==false)t.drawOffer=actor.id}if(t.game.winner){t.status="finished";t.winner=t.game.winner}}
 else if(action==="chat"){if(typeof args.message!=="string"||!args.message.trim()||args.message.length>500)return reply({error:"Ungültige Nachricht"},400);room.chat.push({name:actor.name,message:args.message.trim(),at:Date.now()});room.chat=room.chat.slice(-100)}
 else return reply({error:"Unbekannte Aktion"},400);
 await this.ctx.storage.put("rooms",rooms);return reply({room:view(room)})
 })}
}
