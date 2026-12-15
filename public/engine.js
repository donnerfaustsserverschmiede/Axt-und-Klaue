globalThis.AxtKlaue=(function engine(){
 const N=15, dirs=[[1,0],[-1,0],[0,1],[0,-1]], all=[...dirs,[1,1],[1,-1],[-1,1],[-1,-1]], other=c=>c==="blue"?"red":"blue";
 const inside=(x,y)=>x>=0&&y>=0&&x<N&&y<N;
 // Four elongated edge islands, with smaller lateral islands and a large central plateau.
 const mapVersion=4;
 const islands=Object.freeze([
  Object.freeze({cx:7.5,cy:1.5,rx:5.5,ry:1.63,p:3.3,phase:.8,rotation:0,rock:1}),
  Object.freeze({cx:7.5,cy:7.5,rx:3.55,ry:3.25,p:2.7,phase:0,rotation:0,rock:1,central:true}),
  Object.freeze({cx:7.5,cy:13.5,rx:5.5,ry:1.63,p:3.3,phase:.8,rotation:Math.PI,rock:1}),
  Object.freeze({cx:1.12,cy:7.5,rx:1.08,ry:3.3,p:2.9,phase:2,rotation:0,rock:1}),
  Object.freeze({cx:13.88,cy:7.5,rx:1.08,ry:3.3,p:2.9,phase:2,rotation:Math.PI,rock:1})
 ]);
 function radius(t,s){return s.central?1+.07*Math.cos(4*t+.8)+.035*Math.sin(6*t+1.6)+.025*Math.cos(10*t-.7):1+.07*Math.sin(3*t+s.phase)+.045*Math.cos(5*t-s.phase)+.025*Math.sin(8*t+s.phase);}
 function coastDistance(x,y,s){const u=(x-s.cx)/s.rx,v=(y-s.cy)/s.ry,t=Math.atan2(v,u)-s.rotation;return (radius(t,s)-Math.pow(Math.abs(u)**s.p+Math.abs(v)**s.p,1/s.p))*Math.min(s.rx,s.ry);}
 function islandOutline(s,n=180){return Array.from({length:n},(_,i)=>{const t=i*2*Math.PI/n,c=Math.cos(t),v=Math.sin(t),r=radius(t-s.rotation,s)/Math.pow(Math.abs(c)**s.p+Math.abs(v)**s.p,1/s.p);return [s.cx+s.rx*c*r,s.cy+s.ry*v*r];});}
 const landMask=Array.from({length:N},(_,y)=>Array.from({length:N},(_,x)=>islands.some(s=>coastDistance(x+.5,y+.5,s)>0)));
 const land=(x,y)=>inside(x,y)&&Number.isInteger(x)&&Number.isInteger(y)&&landMask[y][x];

 const range={jarl:1,warrior:3,longship:3,kingship:2,dragon:5,traitor:3,accomplice:3};
 const names={jarl:"Jarl",warrior:"Krieger",longship:"Langschiff",kingship:"Königsschiff",dragon:"Drache",traitor:"Verräter",accomplice:"Komplize"};
 const isBoat=p=>p&&["longship","kingship"].includes(p.kind);
 const cells=p=>p.boat?[]:isBoat(p)&&p.kind==="longship"?[[p.x,p.y],[p.x+(p.vertical?0:1),p.y+(p.vertical?1:0)]]:[[p.x,p.y]];
 const at=(s,x,y)=>s.pieces.find(p=>cells(p).some(([a,b])=>a===x&&b===y));
 const get=(s,id)=>s.pieces.find(p=>p.id===id);
 const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===1;
 const adjBoat=(p,b)=>cells(b).some(c=>near([p.x,p.y],c));
 const shipStrength=(s,p)=>isBoat(p)?1+s.pieces.filter(q=>q.boat===p.id).length:0;
 const shipsAdjacent=(a,b)=>cells(a).some(x=>cells(b).some(y=>near(x,y)));
 const color=c=>c==="blue"?"Blau":c==="red"?"Rot":"Neutral";
 const clone=s=>JSON.parse(JSON.stringify(s));
 const key=s=>JSON.stringify([s.turn,s.used,s.dragonAttacks,s.lastEnemy,s.pieces.map(p=>[p.id,p.kind,p.side,p.x,p.y,p.boat||"",!!p.vertical,forestRemaining(p)]).sort((a,b)=>a[0].localeCompare(b[0])),s.axes.map(a=>[a.id,a.x,a.y,a.carrier||"",a.side])]);
 function initial(){
  const s={version:1,mapVersion,turn:"blue",number:1,pieces:[],axes:[],log:[],winner:null,reason:"",used:{blue:{},red:{}},dragonAttacks:{blue:3,red:3},lastEnemy:null,repetitions:{}};
  for(const side of ["red","blue"]){
   const b=side==="blue", y=b?13:1;
   s.pieces.push({id:side+"-jarl",kind:"jarl",side,x:7,y:b?14:0});
   [3,6,9,11].forEach((x,i)=>s.pieces.push({id:side+"-w"+i,kind:"warrior",side,x,y}));
   for(const [kind,x] of [["traitor",4],["accomplice",8],["dragon",10]])s.pieces.push({id:side+"-"+kind,kind,side,x,y});
   s.pieces.push({id:side+"-long",kind:"longship",side,x:b?10:3,y:b?11:3,vertical:false},{id:side+"-king",kind:"kingship",side,x:7,y:b?11:3});
   s.axes.push({id:side+"-axe",side,x:7,y,carrier:null});
  }
  for(const p of s.pieces){if(forestRemaining(p)!==null)p.coverTurns=forestLimit;}
  s.repetitions[key(s)]=1;return s;
 }
 const canCarryAxe=p=>["warrior","traitor","accomplice"].includes(p.kind);
 const forest=(x,y)=>land(x,y)&&([[4,6,5,7],[3,5,1,2],[9,11,1,2]].some(([a,b,c,d])=> (x>=a&&x<=b&&y>=c&&y<=d)||(14-x>=a&&14-x<=b&&14-y>=c&&14-y<=d)));
 // At most three completed opposing turns of concealment per uninterrupted forest stay.
 const forestLimit=3;
 function forestRemaining(p){
  if(!p||p.side==="neutral"||p.boat||!canCarryAxe(p)||!forest(p.x,p.y))return null;
  // Older saves have no recorded forest residence; grant one initial grace period.
  return Number.isInteger(p.coverTurns)?Math.max(0,Math.min(forestLimit,p.coverTurns)):forestLimit;
 }
 function concealed(s,p,viewer){return !!p&&p.side!==viewer&&(forestRemaining(p)??0)>0&&!s.pieces.some(q=>q.side===viewer&&!q.boat&&cells(q).some(c=>near(c,[p.x,p.y])));}
 function ageForestCover(before,after,side,notes){
  const old=new Map(before.pieces.map(p=>[p.id,p]));
  for(const p of after.pieces){
   if(forestRemaining(p)===null){delete p.coverTurns;continue;}
   const prior=forestRemaining(old.get(p.id));
   // Entry (including disembarking) starts the clock; movement between forest squares never restarts it.
   p.coverTurns=prior===null?forestLimit:Math.max(0,prior-(p.side!==side?1:0));
   if(prior>0&&p.coverTurns===0)notes.push(names[p.kind]+" "+color(p.side)+" im Wald aufgedeckt");
  }
 }

 function actions(s,id){
  const p=get(s,id); if(!p||s.winner||p.side!==s.turn)return [];
  const out=[], add=(type,x,y,extra={})=>out.push({type,id,x,y,...extra});
  if(p.boat){
   const b=get(s,p.boat);if(!b)return out;
   for(const c of cells(b))for(const [dx,dy] of dirs){const x=c[0]+dx,y=c[1]+dy;if(land(x,y)&&!at(s,x,y)&&!out.some(a=>a.x===x&&a.y===y))add("disembark",x,y);}
   return out;
  }
  if(isBoat(p)){
   for(const q of s.pieces.filter(q=>isBoat(q)&&q.side===other(p.side)&&shipStrength(s,p)>shipStrength(s,q))){
    for(const hit of cells(q).filter(c=>cells(p).some(a=>near(a,c))))add("strike",...hit,{target:q.id});
   }
   for(const [dx,dy] of dirs)for(let k=1;k<=range[p.kind];k++){
    const x=p.x+dx*k,y=p.y+dy*k, f={...p,x,y};
    if(cells(f).some(([a,b])=>!inside(a,b)||land(a,b)||(at(s,a,b)&&at(s,a,b).id!==id)))break;
    add("sail",x,y);
   }
   if(p.kind==="longship"){
    const f={...p,vertical:!p.vertical};if(cells(f).every(([x,y])=>inside(x,y)&&!land(x,y)&&(!at(s,x,y)||at(s,x,y).id===id)))add("rotate",p.x,p.y);
   }
   return out;
  }
  for(const [dx,dy] of p.kind==="jarl"?all:dirs)for(let k=1;k<=range[p.kind];k++){
   const x=p.x+dx*k,y=p.y+dy*k;if(!inside(x,y))break;
   const q=at(s,x,y);
   if(p.kind==="dragon"){if(!q)add("move",x,y);continue;}
   if(!land(x,y)||q)break;
   add("move",x,y);
  }
  if(p.kind!=="dragon"){
   for(const b of s.pieces.filter(q=>isBoat(q)&&q.side===p.side&&adjBoat(p,q))){
    const n=s.pieces.filter(q=>q.boat===b.id).length;
    if((b.kind==="longship"&&p.kind!=="jarl"&&n<2)||(b.kind==="kingship"&&n===0))add("board",b.x,b.y,{target:b.id});
   }
  }
  for(const [dx,dy] of dirs){
   const x=p.x+dx,y=p.y+dy,q=at(s,x,y);if(!q||q.side!==other(p.side))continue;
   if(p.kind==="dragon"&&!concealed(s,q,p.side)&&(s.dragonAttacks?.[p.side]??3)>0&&(["warrior","traitor","accomplice"].includes(q.kind)||isBoat(q)))add("strike",x,y,{target:q.id});
  }
  return out;
 }
 function betrayal(s){
  if(s.winner||s.used[s.turn]===true)return [];
  return s.pieces.filter(p=>["traitor","accomplice"].includes(p.kind)&&p.side===s.turn&&!p.boat&&!s.used[s.turn]?.[p.kind]).flatMap(p=>s.pieces.filter(q=>q.kind==="warrior"&&q.side===other(s.turn)&&!q.boat&&near([p.x,p.y],[q.x,q.y])).map(q=>({type:"betray",id:p.id,target:q.id,x:q.x,y:q.y})));
 }
 function remove(s,p){
  for(const a of s.axes.filter(a=>a.carrier===p.id)){a.carrier=null;a.side="neutral";a.x=p.x;a.y=p.y;}
  s.pieces=s.pieces.filter(q=>q.id!==p.id);
 }
 function sink(s,q,side,notes){
  const crew=s.pieces.filter(v=>v.boat===q.id),ids=new Set(crew.map(v=>v.id));
  s.axes=s.axes.filter(ax=>!ids.has(ax.carrier));
  for(const v of crew)remove(s,v);remove(s,q);
  notes.push(names[q.kind]+" samt Besatzung versenkt");
  if(crew.some(v=>v.kind==="jarl"))finish(s,side,"Der gegnerische Jarl wurde mit seinem Schiff versenkt.");
 }
 function navalCapture(s,side,notes){
  const own=s.pieces.filter(p=>isBoat(p)&&p.side===side);
  const targets=s.pieces.filter(q=>isBoat(q)&&q.side===other(side)).filter(q=>{
   const adjacent=own.filter(p=>shipsAdjacent(p,q));
   return adjacent.length>=2&&adjacent.reduce((n,p)=>n+shipStrength(s,p),0)>shipStrength(s,q);
  });
  for(const q of targets){if(get(s,q.id))sink(s,q,side,notes);if(s.winner)return;}
 }
 function pickup(s,p,notes){
  if(!canCarryAxe(p)||p.boat||s.axes.some(a=>a.carrier===p.id))return;
  const a=s.axes.find(a=>!a.carrier&&a.x===p.x&&a.y===p.y);
  if(a){a.carrier=p.id;a.side=p.side;a.x=null;a.y=null;notes.push("Axt aufgenommen");}
 }
 // A surrounding pair may occupy any two orthogonal neighbours, not only opposite sides.
 function neighbours(s,q,side){return dirs.map(([dx,dy])=>at(s,q.x+dx,q.y+dy)).filter(p=>p&&p.side===side&&!p.boat&&!isBoat(p));}
 function capture(s,side,notes,claimNeutral=false){
  const enemy=other(side),targets=[];
  for(const q of s.pieces){
   if(q.boat||isBoat(q)||(q.side!==enemy&&!(claimNeutral&&q.side==="neutral")))continue;
   const near=neighbours(s,q,side);
   if(near.length<2)continue;
   if(q.side==="neutral"){
    const warrior=near.find(p=>p.kind==="warrior");
    if(warrior&&near.some(p=>p.kind==="jarl")&&["dragon","traitor","accomplice"].includes(q.kind))targets.push({q,sac:warrior.id});
   }else if(q.kind==="jarl"){
    if(near.some(p=>canCarryAxe(p)&&s.axes.some(a=>a.carrier===p.id))){
     finish(s,side,"Der gegnerische Jarl wurde eingekesselt und mit der Kriegsaxt besiegt.");notes.push("Jarl eingekesselt und besiegt");return;
    }
   }else if(q.kind!=="dragon"||near.filter(canCarryAxe).length>=2)targets.push({q});
  }
  for(const t of targets){
   if(!get(s,t.q.id))continue;
   if(t.sac){const sac=get(s,t.sac);if(!sac)continue;t.q.side=side;remove(s,sac);notes.push(names[t.q.kind]+" erobert; Krieger geopfert");}
   else{remove(s,t.q);notes.push(names[t.q.kind]+" eingekesselt und geschlagen");}
  }
 }
 function same(a,b){return a.type===b.type&&a.id===b.id&&a.x===b.x&&a.y===b.y&&(a.target||"")===(b.target||"");}
 function finish(s,side,reason){s.winner=side;s.reason=reason;}
 function apply(state,a){
  const list=a.type==="betray"?betrayal(state):actions(state,a.id);
  if(!list.some(q=>same(q,a)))throw Error("Ungültiger Spielzug");
  const s=clone(state),p=get(s,a.id), notes=[], side=s.turn;
  if(a.type==="betray"){
   const target=get(s,a.target);
   remove(s,p);target.side=side;
   for(const ax of s.axes)if(ax.carrier===target.id)ax.side=side;
   s.used[side]={...(s.used[side]||{}),[p.kind]:true};notes.push(names[p.kind]+" geopfert; gegnerischer Krieger wechselt die Seite");
  }else if(a.type==="strike"){if(p.kind==="dragon"){s.dragonAttacks??={blue:3,red:3};s.dragonAttacks[side]--;}const q=get(s,a.target);if(isBoat(q))sink(s,q,side,notes);else{remove(s,q);notes.push("Drache schlägt "+names[q.kind]);}}
  else if(a.type==="board"){p.boat=a.target;p.x=null;p.y=null;notes.push("An Bord");}
  else if(a.type==="rotate"){p.vertical=!p.vertical;notes.push("Schiff gedreht");}
  else{
   p.x=a.x;p.y=a.y;delete p.boat;
   if(!isBoat(p))pickup(s,p,notes);
   if(a.type==="sail")notes.push("Schiff bewegt");if(a.type==="disembark")notes.push("An Land gegangen");
  }
  // Active side resolves first; stepping into an existing enemy enclosure also loses the piece.
  if(!s.winner)capture(s,side,notes,true);
  if(!s.winner)navalCapture(s,side,notes);
  if(!s.winner)capture(s,other(side),notes,false);
  if(!s.winner)navalCapture(s,other(side),notes);
  ageForestCover(state,s,side,notes);
  s.log.push(`${s.number}. ${color(side)} · ${names[p.kind]} ${a.type==="betray"?"– Verrat":concealed(s,get(s,p.id),other(side))?"– im Wald verborgen":String.fromCharCode(65+a.x)+(a.y+1)}${notes.length?" · "+notes.join("; "):""}`);
  s.lastEnemy=a.type==="betray"?null:p.id;s.number++;s.turn=other(side);
  if(!s.winner){
   const k=key(s);s.repetitions[k]=(s.repetitions[k]||0)+1;
   if(s.repetitions[k]>=3)finish(s,"draw","Dreimalige Wiederholung.");
   else if(!s.pieces.some(q=>q.side===s.turn&&actions(s,q.id).length)&&!betrayal(s).length)finish(s,side,"Gegner hat keinen gültigen Zug.");
  }
  return s;
 }
 function preview(state,a){const next=apply(state,a);return {claimed:next.pieces.filter(p=>p.side===state.turn&&get(state,p.id)?.side==="neutral").map(p=>p.id),axes:next.axes.filter(ax=>ax.carrier===a.id&&!state.axes.some(old=>old.id===ax.id&&old.carrier===a.id)).map(ax=>ax.id),removed:state.pieces.filter(p=>!get(next,p.id)).map(p=>p.id)};}
 function resign(state){if(state.winner)return state;const s=clone(state);finish(s,other(s.turn),color(s.turn)+" gibt auf.");return s;}
 function draw(state){if(state.winner)return state;const s=clone(state);finish(s,"draw","Beide Parteien haben sich geeinigt.");return s;}
 return {N,mapVersion,islands,islandOutline,coastDistance,land,forest,forestLimit,forestRemaining,concealed,at,get,cells,isBoat,shipStrength,actions,betrayal,apply,preview,initial,range,names,color,resign,draw,key};
})();
if(typeof module!=='undefined')module.exports=globalThis.AxtKlaue;
