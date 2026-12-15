globalThis.AxtKlaue=(function engine(){
 const N=15, dirs=[[1,0],[-1,0],[0,1],[0,-1]], all=[...dirs,[1,1],[1,-1],[-1,1],[-1,-1]], other=c=>c==="blue"?"red":"blue";
 const inside=(x,y)=>x>=0&&y>=0&&x<N&&y<N;
 // Original five-island layout; independent curved shorelines preserve all original tile centres.
 const mapVersion=3;
 const islands=Object.freeze([
  Object.freeze({cx:7.5,cy:1.5,rx:4.7,ry:1.62,p:5.2,phase:.8,rock:.18}),
  Object.freeze({cx:7.5,cy:7.5,rx:3.58,ry:3.58,p:1.10,phase:1.8,rock:.76,shape:'dragon'}),
  Object.freeze({cx:7.5,cy:13.5,rx:4.7,ry:1.62,p:5.2,phase:2.5,rock:.12}),
  Object.freeze({cx:1.5,cy:7.5,rx:1.58,ry:1.58,p:4.4,phase:3.6,rock:.8,shape:'skerry'}),
  Object.freeze({cx:13.5,cy:7.5,rx:1.58,ry:1.58,p:4.4,phase:5.1,rock:.3,shape:'skerry'})
 ]);
 const radius=(t,phase)=>1+.025*Math.sin(3*t+phase)+.018*Math.cos(5*t-phase)+.012*Math.sin(8*t+phase);
 // Natural asymmetric outlines; start islands retain their original geometry.
 const angular=(t,c)=>Math.atan2(Math.sin(t-c),Math.cos(t-c));
 function naturalRadius(t,s){
  if(s.shape==="dragon")return 2.87+.30*Math.cos(4*t)+.095*Math.sin(3*t+4.6)+.055*Math.cos(5*t-.7)+.035*Math.sin(7*t+2)-.32*Math.exp(-((angular(t,.36)/.24)**2))+.13*Math.exp(-((angular(t,1.10)/.25)**2));
  if(s.shape==="skerry")return 1.63+.13*Math.cos(4*t)+.055*Math.sin(3*t+s.phase)+.035*Math.cos(5*t-s.phase);
  return 0;
 }
 function coastDistance(x,y,s){if(s.shape){const dx=x-s.cx,dy=y-s.cy;return naturalRadius(Math.atan2(dy,dx),s)-Math.hypot(dx,dy);}const u=(x-s.cx)/s.rx,v=(y-s.cy)/s.ry,t=Math.atan2(v,u);return (radius(t,s.phase)-Math.pow(Math.abs(u)**s.p+Math.abs(v)**s.p,1/s.p))*Math.min(s.rx,s.ry);}
 function islandOutline(s,n=180){return Array.from({length:n},(_,i)=>{const t=i*2*Math.PI/n,c=Math.cos(t),v=Math.sin(t);if(s.shape){const r=naturalRadius(t,s);return [s.cx+c*r,s.cy+v*r];}const r=radius(t,s.phase)/Math.pow(Math.abs(c)**s.p+Math.abs(v)**s.p,1/s.p);return [s.cx+s.rx*c*r,s.cy+s.ry*v*r];});}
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
 const color=c=>c==="blue"?"Blau":c==="red"?"Rot":"Neutral";
 const clone=s=>JSON.parse(JSON.stringify(s));
 const key=s=>JSON.stringify([s.turn,s.used,s.lastEnemy,s.pieces.map(p=>[p.id,p.kind,p.side,p.x,p.y,p.boat||"",!!p.vertical]).sort((a,b)=>a[0].localeCompare(b[0])),s.axes.map(a=>[a.id,a.x,a.y,a.carrier||"",a.side])]);
 function initial(){
  const s={version:1,mapVersion,turn:"blue",number:1,pieces:[],axes:[],log:[],winner:null,reason:"",used:{blue:false,red:false},lastEnemy:null,repetitions:{}};
  for(const side of ["red","blue"]){
   const b=side==="blue", y=b?13:1;
   s.pieces.push({id:side+"-jarl",kind:"jarl",side,x:7,y:b?14:0});
   [3,4,5,6,8,9,10,11].forEach((x,i)=>s.pieces.push({id:side+"-w"+i,kind:"warrior",side,x,y}));
   s.pieces.push({id:side+"-long",kind:"longship",side,x:b?10:3,y:b?11:3,vertical:false},{id:side+"-king",kind:"kingship",side,x:7,y:b?11:3});
   s.axes.push({id:side+"-axe",side,x:7,y,carrier:null});
  }
  s.pieces.push({id:"dragon",kind:"dragon",side:"neutral",x:7,y:7},{id:"traitor",kind:"traitor",side:"neutral",x:1,y:7},{id:"accomplice",kind:"accomplice",side:"neutral",x:13,y:7});
  s.repetitions[key(s)]=1;return s;
 }
 const canCarryAxe=p=>["warrior","traitor","accomplice"].includes(p.kind);
 function actions(s,id){
  const p=get(s,id); if(!p||s.winner||p.side!==s.turn)return [];
  const out=[], add=(type,x,y,extra={})=>out.push({type,id,x,y,...extra});
  if(p.boat){
   const b=get(s,p.boat);if(!b)return out;
   for(const c of cells(b))for(const [dx,dy] of dirs){const x=c[0]+dx,y=c[1]+dy;if(land(x,y)&&!at(s,x,y)&&!out.some(a=>a.x===x&&a.y===y))add("disembark",x,y);}
   return out;
  }
  if(isBoat(p)){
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
   if(p.kind==="dragon"){if(land(x,y)&&!q)add("move",x,y);continue;}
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
   if(p.kind==="dragon"&&["warrior","traitor","accomplice"].includes(q.kind))add("strike",x,y,{target:q.id});
   if(q.kind==="jarl"&&canCarryAxe(p)&&s.axes.some(a=>a.carrier===p.id))add("axe",x,y,{target:q.id});
  }
  return out;
 }
 function betrayal(s){
  if(s.winner||s.used[s.turn])return [];
  const special=s.pieces.filter(p=>["traitor","accomplice"].includes(p.kind)&&p.side===s.turn&&!p.boat);
  const a=get(s,s.lastEnemy);if(special.length!==2||!a||a.kind!=="warrior"||a.side!==other(s.turn)||a.boat)return [];
  return s.pieces.filter(p=>p.kind==="warrior"&&p.side===other(s.turn)&&p.id!==a.id&&!p.boat).map(p=>({type:"betray",id:a.id,target:p.id,x:p.x,y:p.y}));
 }
 function remove(s,p){
  for(const a of s.axes.filter(a=>a.carrier===p.id)){a.carrier=null;a.side="neutral";a.x=p.x;a.y=p.y;}
  s.pieces=s.pieces.filter(q=>q.id!==p.id);
 }
 function pickup(s,p,notes){
  if(!canCarryAxe(p)||p.boat||s.axes.some(a=>a.carrier===p.id))return;
  const a=s.axes.find(a=>!a.carrier&&a.x===p.x&&a.y===p.y);
  if(a){a.carrier=p.id;a.side=p.side;a.x=null;a.y=null;notes.push("Axt aufgenommen");}
 }
 function capture(s,p,notes){
  if(!p||p.boat||isBoat(p))return;
  const targets=[];
  for(const [dx,dy] of dirs){
   const q=at(s,p.x+dx,p.y+dy),r=at(s,p.x+2*dx,p.y+2*dy);
   if(!q||!r||r.side!==p.side||isBoat(r)||isBoat(q))continue;
   if(q.side==="neutral"&&["dragon","traitor","accomplice"].includes(q.kind)&&[p.kind,r.kind].includes("jarl")&&[p.kind,r.kind].includes("warrior"))targets.push({q,sac:p.kind==="warrior"?p:r});
   else if(q.side===other(p.side)&&q.kind!=="jarl"&&(q.kind!=="dragon"||(p.kind==="warrior"&&r.kind==="warrior")))targets.push({q});
  }
  for(const t of targets){
   if(!get(s,t.q.id))continue;
   if(t.sac){if(!get(s,t.sac.id))continue;t.q.side=p.side;remove(s,t.sac);notes.push(names[t.q.kind]+" erobert; Krieger geopfert");}
   else{remove(s,t.q);notes.push(names[t.q.kind]+" geschlagen");}
  }
 }
 function same(a,b){return a.type===b.type&&a.id===b.id&&a.x===b.x&&a.y===b.y&&(a.target||"")===(b.target||"");}
 function finish(s,side,reason){s.winner=side;s.reason=reason;}
 function apply(state,a){
  const list=a.type==="betray"?betrayal(state):actions(state,a.id);
  if(!list.some(q=>same(q,a)))throw Error("Ungültiger Spielzug");
  const s=clone(state),p=get(s,a.id), notes=[], side=s.turn;
  if(a.type==="betray"){
   const second=get(s,a.target);
   for(const q of [...s.pieces])if(q.side===side&&["traitor","accomplice"].includes(q.kind))remove(s,q);
   p.side=side;p.kind="traitor";second.side=side;second.kind="accomplice";
   for(const ax of s.axes)if([p.id,second.id].includes(ax.carrier))ax.side=side;
   s.used[side]=true;notes.push("Zwei gegnerische Krieger wechseln die Seite");
  }else if(a.type==="axe"){finish(s,side,"Der gegnerische Jarl wurde mit der Axt besiegt.");notes.push("Jarl besiegt");}
  else if(a.type==="strike"){const q=get(s,a.target);remove(s,q);notes.push("Drache schlägt "+names[q.kind]);}
  else if(a.type==="board"){p.boat=a.target;p.x=null;p.y=null;notes.push("An Bord");}
  else if(a.type==="rotate"){p.vertical=!p.vertical;notes.push("Schiff gedreht");}
  else{
   p.x=a.x;p.y=a.y;delete p.boat;
   if(!isBoat(p)){pickup(s,p,notes);capture(s,p,notes);}
   if(a.type==="sail")notes.push("Schiff bewegt");if(a.type==="disembark")notes.push("An Land gegangen");
  }
  s.log.push(`${s.number}. ${color(side)} · ${names[p.kind]} ${a.type==="betray"?"– Verrat":String.fromCharCode(65+a.x)+(a.y+1)}${notes.length?" · "+notes.join("; "):""}`);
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
 return {N,mapVersion,islands,islandOutline,coastDistance,land,at,get,cells,isBoat,actions,betrayal,apply,preview,initial,range,names,color,resign,draw,key};
})();
if(typeof module!=='undefined')module.exports=globalThis.AxtKlaue;
