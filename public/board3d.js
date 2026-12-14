globalThis.AxtSceneKit=(function sceneKit(){
 const PI=Math.PI, stone="#aaa39a",dark="#77736e",light="#c7c0b5", metal="#858681", wood="#706151";
 const team={blue:"#315da8",red:"#a93b38",neutral:"#f1eee6"};
 const v=(x,y,z)=>[x,y,z];
 const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 function mesh(){return []}
 function face(m,points,color,tag){m.push({points,color,tag});}
 function prism(m,x,y,z,w,d,h,c,tag){const p=[v(x-w/2,y-d/2,z),v(x+w/2,y-d/2,z),v(x+w/2,y+d/2,z),v(x-w/2,y+d/2,z)],q=p.map(a=>[a[0],a[1],z+h]);face(m,q,c,tag);face(m,[...p].reverse(),c,tag);for(let i=0;i<4;i++){let j=(i+1)%4;face(m,[p[i],p[j],q[j],q[i]],c,tag)}}
 function rings(m,rs,c,tag,n=10){
  const ring=r=>Array.from({length:n},(_,i)=>v(r[0]+r[3]*Math.cos(i*2*PI/n),r[1]+r[4]*Math.sin(i*2*PI/n),r[2]));
  const a=rs.map(ring);
  face(m,[...a[0]].reverse(),c,tag);face(m,a.at(-1),c,tag);
  for(let k=0;k<a.length-1;k++)for(let i=0;i<n;i++){let j=(i+1)%n;face(m,[a[k][i],a[k][j],a[k+1][j],a[k+1][i]],c,tag);}
 }
 function ell(m,x,y,z,rx,ry,rz,c,tag,n=10){
  const r=Array.from({length:7},(_,i)=>-PI/2+i*PI/6).map(a=>[x,y,z+rz*Math.sin(a),Math.max(.004,rx*Math.cos(a)),Math.max(.004,ry*Math.cos(a))]);rings(m,r,c,tag,n);
 }
 function tube(m,a,b,r1,r2,c,tag,n=8){
  const d=b.map((x,i)=>x-a[i]),len=Math.hypot(...d)||1,u=d.map(x=>x/len);
  let ref=Math.abs(u[2])>.85?[0,1,0]:[0,0,1];let p=[u[1]*ref[2]-u[2]*ref[1],u[2]*ref[0]-u[0]*ref[2],u[0]*ref[1]-u[1]*ref[0]],l=Math.hypot(...p);p=p.map(x=>x/l);
  const q=[u[1]*p[2]-u[2]*p[1],u[2]*p[0]-u[0]*p[2],u[0]*p[1]-u[1]*p[0]];
  const ring=(o,r)=>Array.from({length:n},(_,i)=>o.map((x,j)=>x+r*(p[j]*Math.cos(i*2*PI/n)+q[j]*Math.sin(i*2*PI/n))));
  const A=ring(a,r1),B=ring(b,r2);face(m,[...A].reverse(),c,tag);face(m,B,c,tag);for(let i=0;i<n;i++){let j=(i+1)%n;face(m,[A[i],A[j],B[j],B[i]],c,tag)}
 }
 function slab(m,points,offset,c,tag,edge=dark){
  const back=points.map(p=>p.map((x,i)=>x+offset[i]));
  face(m,points,c,tag);face(m,[...back].reverse(),c,tag);
  for(let i=0;i<points.length;i++){const j=(i+1)%points.length;face(m,[points[i],points[j],back[j],back[i]],edge,tag);}
 }
 function shield(m,x,y,z,c){
  tube(m,v(x,y-.025,z),v(x,y+.045,z),.185,.185,c,"shield",16);
  // Raised rim, rivets and a central boss, all carved from stone.
  const n=16;for(let i=0;i<n;i++){const a=i*2*PI/n,b=(i+1)*2*PI/n;const p=v(x+.17*Math.cos(a),y-.032,z+.17*Math.sin(a)),q=v(x+.17*Math.cos(b),y-.032,z+.17*Math.sin(b));tube(m,p,q,.012,.012,light,"stone",5);}
  for(let i=0;i<6;i++){const a=i*2*PI/6;ell(m,x+.145*Math.cos(a),y-.037,z+.145*Math.sin(a),.012,.011,.012,dark,"stone",6);}
  tube(m,v(x,y-.064,z),v(x,y-.025,z),.051,.065,light,"stone",10);
 }
 function axe(m,x,y,z,scale=1){const p=(a,b,d)=>v(x+a*scale,y+b*scale,z+d*scale);tube(m,p(0,0,0),p(0,0,.68),.028*scale,.025*scale,dark,"stone");let a=p(0,0,.57),b=p(.20,0,.70),c=p(.28,0,.65),d=p(.25,0,.39),e=p(.08,0,.45);const front=[a,b,c,d,e].map(t=>[t[0],t[1]-.035*scale,t[2]]),back=front.map(t=>[t[0],t[1]+.07*scale,t[2]]);face(m,front,light,"stone");face(m,[...back].reverse(),light,"stone");for(let i=0;i<front.length;i++){let j=(i+1)%front.length;face(m,[front[i],front[j],back[j],back[i]],metal,"stone");}}
 function base(m,side,mark=false){rings(m,[[0,0,0,.34,.34],[0,0,.055,.34,.34],[0,0,.1,.28,.28]],dark,"stone",12);if(mark)rings(m,[[0,0,.055,.343,.343],[0,0,.082,.343,.343]],team[side],"ownership",12)}
 function human(kind,side,armed=false){
  const m=mesh(),c=team[side],j=kind==="jarl",t=kind==="traitor",a=kind==="accomplice",h=j?1.09:.94;
  base(m,side);for(const x of [-.11,.11]){ell(m,x,-.048,.16,.081,.145,.065,dark,"stone",12);rings(m,[[x,0,.19,.075,.08],[x,0,.28,.066,.071],[x,.012,.39,.083,.086]],stone,"stone",12);tube(m,v(x,-.067,.21),v(x,-.067,.30),.009,.009,light,"stone",5);}
  rings(m,[[0,0,.32,.205,.135],[0,0,.39,.198,.132],[0,0,.46,.165,.12],[0,0,.56,.185,.135],[0,0,.66,.22,.14],[0,0,.72,.19,.115],[0,0,.76,.11,.095]],c,"shirt",14);
  for(const x of [-.13,-.065,.065,.13])tube(m,v(x,-.111,.342),v(x*.85,-.125,.405),.012,.006,c,"shirt",5);
  if(j||t){const cloak=[[0,.12,.735],[.16,.13,.69],[.205,.18,.47],[.23,.20,.29],[0,.25,.32],[-.23,.20,.29],[-.205,.18,.47],[-.16,.13,.69]];slab(m,cloak,[0,.025,0],stone,"stone");for(const x of [-.13,0,.13])tube(m,v(x*.8,.16,.66),v(x*1.35,.235,.33),.018,.009,light,"stone",6);}
  rings(m,[[0,0,.405,.184,.128],[0,0,.445,.187,.13]],dark,"stone",8);
  prism(m,0,-.139,.413,.085,.025,.053,light,"stone");
  for(const z of [.48,.54,.60])for(const x of [-.072,.072])prism(m,x,-.125,z,.018,.021,.043,c,"shirt");
  tube(m,v(-.19,0,.68),v(-.27,-.015,.48),.075,.064,c,"shirt");
  tube(m,v(.19,0,.68),v(.27,-.07,.52),.075,.065,c,"shirt");
  tube(m,v(-.27,-.015,.48),v(-.28,-.11,.49),.062,.056,stone,"stone");
  tube(m,v(.27,-.07,.52),v(.29,-.15,.58),.062,.056,stone,"stone");
  ell(m,0,-.005,.83,.116,.107,.14,stone,"stone",14);
  ell(m,0,-.095,.805,.081,.042,.058,stone,"stone",10);for(const x of [-.09,.09])ell(m,x,-.003,.83,.035,.025,.048,stone,"stone",8);
  ell(m,0,-.11,.79,.088,.051,j?.115:.075,dark,"stone",8);
  prism(m,0,-.123,.84,.042,.035,.075,light,"stone");
  for(const x of [-.045,.045]){prism(m,x,-.114,.866,.03,.021,.017,dark,"stone");prism(m,x,-.12,.885,.046,.023,.013,light,"stone");}
  for(const x of [-.045,0,.045])tube(m,v(x,-.151,.792),v(x*.65,-.13,j?.695:.738),.013,.005,stone,"stone",6);
  if(t){rings(m,[[0,0,.83,.15,.13],[0,.015,1.015,.128,.116],[0,.03,1.09,.025,.027]],c,"helmet",8);}
  else{rings(m,[[0,0,.91,.151,.133],[0,0,.965,.137,.12],[0,0,1.035,.068,.063],[0,0,1.06,.02,.02]],c,"helmet",10);
   if(j){rings(m,[[0,0,.94,.17,.145],[0,0,.988,.17,.145]],c,"helmet",10);for(let i=0;i<5;i++){const a=i*2*PI/5;prism(m,.143*Math.cos(a),.122*Math.sin(a),.985,.075,.069,.085,c,"helmet");}}
   else{prism(m,0,-.126,.905,.036,.034,.105,c,"helmet");}
  }
  if(!t)shield(m,-.25,-.155,.47,c);else{ell(m,-.28,-.12,.49,.05,.05,.065,stone,"stone",10);}
  if(!t){rings(m,[[0,0,.904,.154,.135],[0,0,.92,.156,.136]],light,"stone",14);for(const x of [-.112,.112])tube(m,v(x,-.055,.905),v(x,-.06,.841),.026,.018,stone,"stone",8);}
  if(armed||j)axe(m,.28,-.13,.37,.9);
  else if(a){tube(m,v(.28,-.13,.48),v(.28,-.13,.99),.025,.018,stone,"stone");ell(m,.28,-.13,.985,.055,.05,.07,light,"stone",10);slab(m,[v(.21,-.15,.85),v(.35,-.15,.85),v(.35,-.15,.89),v(.21,-.15,.89)],[0,.03,0],dark,"stone");}
  else if(t){tube(m,v(.28,-.14,.55),v(.28,-.14,.83),.035,.005,light,"stone");}
  else{tube(m,v(.28,-.14,.46),v(.28,-.14,.93),.024,.016,dark,"stone");slab(m,[v(.28,-.158,.93),v(.335,-.158,1.035),v(.28,-.158,1.16),v(.225,-.158,1.035)],[0,.036,0],light,"stone");}
  if(j){for(const x of [-.095,.095])tube(m,v(x,.07,.72),v(x*.9,.12,.43),.031,.025,dark,"stone",6);}
  return m;
 }
 function dragon(side){const m=mesh();base(m,side,true);
  ell(m,0,.04,.32,.17,.26,.23,stone,"stone");tube(m,v(0,-.08,.42),v(0,-.24,.68),.126,.09,stone,"stone");ell(m,0,-.28,.72,.125,.19,.12,light,"stone");ell(m,0,-.42,.67,.10,.10,.07,dark,"stone");
  for(const sign of [-1,1]){tube(m,v(sign*.07,-.2,.78),v(sign*.16,-.1,.98),.04,.002,light,"stone");tube(m,v(sign*.12,.02,.23),v(sign*.21,-.08,.1),.065,.047,dark,"stone");tube(m,v(sign*.13,.13,.29),v(sign*.24,.24,.1),.08,.05,dark,"stone");const root=v(sign*.10,.0,.45),top=v(sign*.38,.10,.86),tip=v(sign*.56,.23,.60),edge=v(sign*.31,.26,.40),end=v(sign*.18,.32,.35);slab(m,[root,top,tip,edge,end],[0,.032,-.012],stone,"stone");tube(m,root,top,.035,.018,light,"stone");tube(m,top,tip,.023,.005,light,"stone");tube(m,root,edge,.026,.008,dark,"stone");}
  for(const sign of [-1,1]){ell(m,sign*.096,-.32,.757,.029,.037,.023,dark,"stone",8);for(let i=0;i<3;i++){const x=sign*(.09+i*.013);tube(m,v(x,-.42+i*.028,.64),v(x,-.42+i*.028,.59),.014,.002,light,"stone",5);}}
  const tail=[v(0,.19,.3),v(.08,.38,.22),v(.27,.44,.17),v(.37,.31,.14)];for(let i=0;i<tail.length-1;i++)tube(m,tail[i],tail[i+1],.075-i*.018,.053-i*.017,stone,"stone");for(let i=0;i<3;i++)tube(m,v(0,.0+i*.1,.5),v(0,.03+i*.1,.62),.045,.001,dark,"stone");
  return m;
 }
 function ship(kind,side){const m=mesh(),long=kind==="longship",l=long?.89:.39,c=team[side];const a=[v(-l,0,.22),v(-l*.70,-.25,.25),v(l*.70,-.25,.25),v(l,0,.22),v(l*.70,.25,.25),v(-l*.70,.25,.25)],b=a.map(p=>v(p[0]*.78,p[1]*.55,.035));face(m,a,wood,"stone");face(m,[...b].reverse(),dark,"stone");for(let i=0;i<a.length;i++){let j=(i+1)%a.length;face(m,[b[i],b[j],a[j],a[i]],stone,"stone");}
  prism(m,0,0,.24,l*1.35,.27,.055,dark,"stone");
  for(const sign of [-1,1]){for(const z of [.10,.16,.21]){tube(m,v(-l*.67,sign*.19,z),v(l*.67,sign*.19,z),.009,.009,dark,"stone",6);}tube(m,v(sign*l*.88,0,.28),v(sign*l,0,.48),.045,.038,stone,"stone",10);ell(m,sign*l,0,.49,.065,.046,.048,stone,"stone",10);tube(m,v(sign*l,0,.49),v(sign*(l+.07),0,.51),.031,.02,light,"stone",8);}
  for(const sign of [-1,1]){tube(m,v(sign*l,0,.21),v(sign*(l+.02),0,.46),.065,.025,light,"stone");for(let i=0;i<(long?3:1);i++){let x=long?(i-1)*.39:0;tube(m,v(x,sign*.23,.26),v(x,sign*.28,.26),.125,.125,c,"shield",10);tube(m,v(x,sign*.28,.26),v(x,sign*.31,.26),.038,.035,light,"stone",8);}}
  tube(m,v(0,0,.27),v(0,0,.82),.028,.018,dark,"stone");tube(m,v(0,-.25,.72),v(0,.25,.72),.025,.02,light,"stone");
  slab(m,[v(0,-.23,.73),v(0,.23,.73),v(.035,.22,.42),v(.035,-.22,.42)],[.028,0,0],light,"stone");return m;
 }
 function model(kind,side,armed=false){if(kind==="dragon")return dragon(side);if(kind==="longship"||kind==="kingship")return ship(kind,side);if(kind==="axe"){const m=mesh();base(m,side,true);axe(m,-.1,0,.1,1);return m;}return human(kind,side,armed);}
 function transform(m,x,y,z,angle=0,scale=1){const c=Math.cos(angle),s=Math.sin(angle);return m.map(f=>({...f,points:f.points.map(p=>v(x+scale*(p[0]*c-p[1]*s),y+scale*(p[0]*s+p[1]*c),z+scale*p[2]))}));}
 function projection(angle,pitch,scale,cx,cy){const c=Math.cos(angle),s=Math.sin(angle),sp=Math.sin(pitch),cp=Math.cos(pitch);return ([x,y,z])=>{x-=7.5;y-=7.5;const u=x*c-y*s,d=x*s+y*c;return [cx+u*scale,cy+(d*sp-z*cp)*scale,d*cp+z*sp];};}
 function shade(color,points){const [a,b,c]=points, u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=.58+.42*Math.abs((n[0]*-.36+n[1]*-.44+n[2]*.82)/l);const num=parseInt(color.slice(1),16);return "rgb("+[num>>16&255,num>>8&255,num&255].map(v=>Math.round(v*k)).join(",")+")";}
 function hit(poly,x,y){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
 // The board base is a separate background layer, never depth-sorted with tiles.
 function boardLayers(land,project){
  const frame=[],ground=[],landZ=.23;
  prism(frame,7.5,7.5,-.35,15.55,15.55,.32,"#44413b","frame");
  function projected(f,cell=null){const p=f.points.map(project);return {...f,p,cell,depth:p.reduce((n,a)=>n+a[2],0)/p.length}}
  for(let y=0;y<15;y++)for(let x=0;x<15;x++){
   const isLand=land(x,y),z=isLand?landZ:0,cell={x,y};
   const color=isLand?((x+y)%2?"#a49d83":"#b3ab8f"):((x+y)%2?"#2d6171":"#346d7b");
   if(isLand){
    const edges=[{dx:0,dy:-1,a:[x,y],b:[x+1,y]},{dx:1,dy:0,a:[x+1,y],b:[x+1,y+1]},{dx:0,dy:1,a:[x+1,y+1],b:[x,y+1]},{dx:-1,dy:0,a:[x,y+1],b:[x,y]}];
    for(const e of edges)if(!land(x+e.dx,y+e.dy)){
     const points=[[...e.a,0],[...e.b,0],[...e.b,z],[...e.a,z]];
     ground.push(projected({points,color:"#777b77",tag:"terrain"},cell));
    }
   }
   ground.push(projected({points:[[x,y,z+.004],[x+1,y,z+.004],[x+1,y+1,z+.004],[x,y+1,z+.004]],color,tag:"tile"},cell));
  }
  return {frame:frame.map(f=>projected(f)).sort((a,b)=>a.depth-b.depth),ground:ground.sort((a,b)=>a.depth-b.depth)};
 }
 function fitProjection(angle,pitch,W,H){
  const unit=projection(angle,pitch,1,0,0),bounds=[];
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const z of [-.35,1.65])bounds.push(unit([x,y,z]));
  const minX=Math.min(...bounds.map(p=>p[0])),maxX=Math.max(...bounds.map(p=>p[0])),minY=Math.min(...bounds.map(p=>p[1])),maxY=Math.max(...bounds.map(p=>p[1]));
  const scale=Math.max(.1,Math.min((W-14)/(maxX-minX),(H-14)/(maxY-minY)));
  return {scale,project:projection(angle,pitch,scale,W/2-(minX+maxX)*scale/2,H/2-(minY+maxY)*scale/2)};
 }
 const zoomSteps=[1,1.5,2,2.5,3,4];
 function cameraView(angle,pitch,W,H,zoom=1,panX=0,panY=0){
  const fit=fitProjection(angle,pitch,W,H),z=Number.isFinite(zoom)?Math.max(1,Math.min(4,zoom)):1,points=[];
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const h of [-.35,1.65])points.push(fit.project([x,y,h]));
  const spanX=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),spanY=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]));
  const limitX=z===1?0:Math.max(0,(spanX*z-W)/2+7),limitY=z===1?0:Math.max(0,(spanY*z-H)/2+7);
  const clamp=(n,m)=>m===0?0:Math.max(-m,Math.min(m,Number.isFinite(n)?n:0));
  const x=clamp(panX,limitX),y=clamp(panY,limitY);
  return {scale:fit.scale*z,zoom:z,panX:x,panY:y,limitX,limitY,project(p){const a=fit.project(p);return [W/2+(a[0]-W/2)*z+x,H/2+(a[1]-H/2)*z+y,a[2]];}};
 }
 function zoomPan(panX,panY,oldZoom,newZoom,W,H,focusX=W/2,focusY=H/2){
  const r=newZoom/oldZoom;return [focusX-W/2-(focusX-W/2-panX)*r,focusY-H/2-(focusY-H/2-panY)*r];
 }
 function shipCrew(s,ship){
  const passengers=s.pieces.filter(q=>q.boat===ship.id);
  const long=ship.kind==="longship",angle=ship.vertical?PI/2:0,x=ship.x+.5+(long&&!ship.vertical?.5:0),y=ship.y+.5+(long&&ship.vertical?.5:0);
  return passengers.map((p,i)=>{const offset=long?(passengers.length===1?.43:i===0?-.44:.44):0;return {p,x:x+Math.cos(angle)*offset,y:y+Math.sin(angle)*offset,z:.295,angle:angle+PI/2,scale:long?.38:.30};});
 }
 return {model,transform,projection,shade,hit,prism,face,team,stone,boardLayers,fitProjection,cameraView,zoomPan,zoomSteps,shipCrew};
})();
if(typeof module!=='undefined')module.exports=globalThis.AxtSceneKit;
if(typeof document!=='undefined'){(()=>{"use strict";
const K=globalThis.AxtSceneKit, E=globalThis.AxtKlaue, canvas=document.getElementById("board3d"), board=document.getElementById("board"),ctx=canvas.getContext("2d");
if(!ctx)return;
let snapshot=null,angle=0,pitch=58*Math.PI/180,flat=false,picks=[],scheduled=false,zoom=1,panX=0,panY=0,drag=null,gesture=null;
const pointers=new Map(),mode3d=document.getElementById("view3d"),mode2d=document.getElementById("view2d"),plus=document.getElementById("zoomIn"),minus=document.getElementById("zoomOut"),zoomControls=document.getElementById("zoomControls"),zoomLabel=document.getElementById("zoomLabel");
const cache=new Map();
function model(kind,side,armed){const key=kind+":"+side+":"+armed;if(!cache.has(key))cache.set(key,K.model(kind,side,armed));return cache.get(key);}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;paint()});}
function line(poly,fill,stroke,width=1){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function paint(){
 if(!snapshot||flat||!canvas.clientWidth)return;const {s,selected,options}=snapshot;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;const ratio=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
 const view=K.cameraView(angle,pitch,W,H,zoom,panX,panY),{scale,project}=view;panX=view.panX;panY=view.panY;
 const bg=ctx.createRadialGradient(W/2,H/2,10,W/2,H/2,W*.7);bg.addColorStop(0,"#263d4c");bg.addColorStop(1,"#0a1422");ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
 const models=[],landZ=.23;
 const height=(x,y)=>E.land(x,y)?landZ:0;
 const push=(list,fs,cell)=>{for(const f of fs){const p=f.points.map(project);list.push({...f,p,depth:p.reduce((n,a)=>n+a[2],0)/p.length,cell});}};
 const {frame,ground}=K.boardLayers(E.land,project);
 picks=[];
 // Paint the entire base first. Its large top face must never cover playable cells.
 for(const f of frame)line(f.p,K.shade(f.color,f.points),null);
 for(const f of ground){line(f.p,f.tag==="tile"?f.color:K.shade(f.color,f.points),f.tag==="tile"?"#142b3c70":null,.7);picks.push(f);}
 const marks=options.filter(a=>a.type!=="rotate");const showMarks=!document.body.classList.contains("hide-highlights");
 for(let y=0;y<15;y++)for(let x=0;x<15;x++){
  const z=height(x,y)+.014,q=E.at(s,x,y),isSelected=q&&q.id===selected,a=marks.find(o=>o.x===x&&o.y===y||o.type==="board"&&q?.id===o.target);
  const poly=[[x+.06,y+.06,z],[x+.94,y+.06,z],[x+.94,y+.94,z],[x+.06,y+.94,z]].map(project);
  if(isSelected||a&&showMarks)line(poly,isSelected?"#ffe68b44":"#f2ce5360",isSelected?"#ffe9a4":"#e6c46c",1.3);
  if(a&&showMarks){const p=project([x+.5,y+.5,z+.02]);ctx.fillStyle=["axe","strike","betray","board"].includes(a.type)?"#f9a856":"#ffdf83";ctx.beginPath();ctx.ellipse(p[0],p[1],scale*.095,scale*.06,0,0,Math.PI*2);ctx.fill();}
  if(!document.body.classList.contains("hide-coordinates")&&(x===0||y===0)){const p=project([x+.10,y+.18,z+.03]);ctx.font=Math.max(7,scale*.22)+"px system-ui";ctx.fillStyle="#edf3eeaa";ctx.fillText(x===0?String(y+1):String.fromCharCode(65+x),p[0],p[1]);}
 }
 for(const p of s.pieces){
  if(p.boat)continue;const ship=E.isBoat(p),x=p.x+.5+(p.kind==="longship"&&!p.vertical?.5:0),y=p.y+.5+(p.kind==="longship"&&p.vertical?.5:0),z=height(p.x,p.y)+.015;
  const rot=ship?(p.vertical?Math.PI/2:0):(p.side==="red"?Math.PI:0);
  const armed=s.axes.some(a=>a.carrier===p.id);const m=K.transform(model(p.kind,p.side,armed),x,y,z,rot,p.kind==="jarl"?1.09:1);
  const shadow=project([x,y,z]);ctx.fillStyle="#0004";ctx.beginPath();ctx.ellipse(shadow[0]+scale*.055,shadow[1]+scale*.04,scale*(ship&&p.kind==="longship"?.72:.32),scale*.20,0,0,Math.PI*2);ctx.fill();
  push(models,m,{x:p.x,y:p.y});
  // Embarked pieces are actual miniature meshes aboard their vessel, not only a number.
  if(ship)for(const c of K.shipCrew(s,p)){const armed=s.axes.some(a=>a.carrier===c.p.id);push(models,K.transform(model(c.p.kind,c.p.side,armed),c.x,c.y,c.z,c.angle,c.scale),{x:p.x,y:p.y});}
 }
 for(const a of s.axes)if(!a.carrier){const occupied=E.at(s,a.x,a.y);push(models,K.transform(model("axe",a.side,false),a.x+.5+(occupied?.28:0),a.y+.5+(occupied?.24:0),height(a.x,a.y)+.015,0,occupied?.5:1),{x:a.x,y:a.y});}
 models.sort((a,b)=>a.depth-b.depth);
 for(const f of models){line(f.p,K.shade(f.color,f.points),null);picks.push(f);}
 for(const p of s.pieces){if(!E.isBoat(p))continue;const n=s.pieces.filter(q=>q.boat===p.id).length;if(!n)continue;const a=project([p.x+.5,p.y+.5,.9]);ctx.fillStyle="#f2d89a";ctx.font="bold "+Math.max(10,scale*.33)+"px system-ui";ctx.fillText(String(n),a[0],a[1]);}
 }
 function controls(){
  mode3d.setAttribute("aria-pressed",String(!flat));mode2d.setAttribute("aria-pressed",String(flat));
  zoomControls.hidden=flat;plus.disabled=zoom>=4;minus.disabled=zoom<=1;
  zoomLabel.textContent=Math.round(zoom*100)+" %";canvas.classList.toggle("zoomed",zoom>1);
 }
 function setMode(twoD){
  flat=twoD;canvas.hidden=flat;board.classList.toggle("flat-board-hidden",!flat);
  pointers.clear();drag=null;gesture=null;controls();schedule();
 }
 function clampPan(){if(!canvas.clientWidth||!canvas.clientHeight)return;const view=K.cameraView(angle,pitch,canvas.clientWidth,canvas.clientHeight,zoom,panX,panY);panX=view.panX;panY=view.panY;}
 function setZoom(value,focusX=canvas.clientWidth/2,focusY=canvas.clientHeight/2){
  const next=Math.max(1,Math.min(4,value));if(Math.abs(next-zoom)<.001)return;
  [panX,panY]=K.zoomPan(panX,panY,zoom,next,canvas.clientWidth,canvas.clientHeight,focusX,focusY);
  zoom=next;clampPan();controls();schedule();
 }
 function stepZoom(direction){
  const steps=K.zoomSteps,next=direction>0?steps.find(v=>v>zoom+.001):[...steps].reverse().find(v=>v<zoom-.001);
  if(next==null)return;
  const p=snapshot&&E.get(snapshot.s,snapshot.selected);
  const target=p&&(p.boat?E.get(snapshot.s,p.boat):p);
  if(direction>0&&target&&!target.boat&&Number.isFinite(target.x)&&Number.isFinite(target.y)){
   const view=K.cameraView(angle,pitch,canvas.clientWidth,canvas.clientHeight,zoom,panX,panY);
   const screen=view.project([target.x+.5,target.y+.5,E.land(target.x,target.y)?.23:0]);
   // Center selected figures on zoom, so their geometry is easy to inspect.
   const ratio=next/zoom;panX=(panX-(screen[0]-canvas.clientWidth/2))*ratio;panY=(panY-(screen[1]-canvas.clientHeight/2))*ratio;zoom=next;clampPan();controls();schedule();return;
  }
  setZoom(next);
 }
 function point(ev){const r=canvas.getBoundingClientRect();return {x:ev.clientX-r.left-canvas.clientLeft,y:ev.clientY-r.top-canvas.clientTop};}
 function pick(p,long=false){if(scheduled)paint();
  // When disembarking, a model overhanging a shore must not intercept a legal land target.
  if(!long&&snapshot?.options.some(a=>a.type==="disembark")){const f=picks.findLast(f=>f.tag==="tile"&&f.cell&&K.hit(f.p,p.x,p.y)&&snapshot.options.some(a=>a.type==="disembark"&&a.x===f.cell.x&&a.y===f.cell.y));if(f){board.children[f.cell.y*15+f.cell.x]?.click();return;}}
  for(let i=picks.length-1;i>=0;i--){const f=picks[i];if(f.cell&&K.hit(f.p,p.x,p.y)){const {x,y}=f.cell;if(long)globalThis.AxtLocalGame?.openShip(x,y);else board.children[y*15+x]?.click();return;}}
 }
 function pair(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};}
 canvas.addEventListener("pointerdown",ev=>{
  if(flat||ev.button!==0&&ev.pointerType==="mouse")return;
  const p=point(ev);pointers.set(ev.pointerId,p);try{canvas.setPointerCapture(ev.pointerId)}catch{}
  if(pointers.size===1){drag={id:ev.pointerId,start:p,last:p,moved:false,time:performance.now()};gesture=null;}
  else if(pointers.size===2){gesture=pair();drag=null;}
 });
 canvas.addEventListener("pointermove",ev=>{
  if(!pointers.has(ev.pointerId))return;const p=point(ev);pointers.set(ev.pointerId,p);
  if(pointers.size===2&&gesture){const next=pair(),previous=gesture;setZoom(zoom*next.d/previous.d,previous.x,previous.y);panX+=next.x-previous.x;panY+=next.y-previous.y;clampPan();gesture=next;schedule();return;}
  if(!drag||drag.id!==ev.pointerId)return;
  if(Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>6)drag.moved=true;
  if(drag.moved&&zoom>1){panX+=p.x-drag.last.x;panY+=p.y-drag.last.y;clampPan();schedule();}
  drag.last=p;
 });
 function finishPointer(ev,cancelled=false){if(!pointers.has(ev.pointerId))return;const p=point(ev),wasSingle=pointers.size===1&&drag?.id===ev.pointerId;const tap=wasSingle&&!cancelled&&!drag.moved&&Math.hypot(p.x-drag.start.x,p.y-drag.start.y)<=6;const held=tap&&performance.now()-drag.time>=450;pointers.delete(ev.pointerId);drag=null;gesture=null;if(pointers.size===2)gesture=pair();if(tap)pick(p,held);}
 canvas.addEventListener("contextmenu",ev=>ev.preventDefault());
 canvas.addEventListener("pointerup",ev=>finishPointer(ev));canvas.addEventListener("pointercancel",ev=>finishPointer(ev,true));canvas.addEventListener("lostpointercapture",ev=>finishPointer(ev,true));
 canvas.addEventListener("wheel",ev=>{if(flat||!ev.ctrlKey&&!ev.metaKey)return;ev.preventDefault();const p=point(ev);setZoom(zoom*Math.exp(-ev.deltaY*.004),p.x,p.y)},{passive:false});
 mode3d.onclick=()=>setMode(false);mode2d.onclick=()=>setMode(true);plus.onclick=()=>stepZoom(1);minus.onclick=()=>stepZoom(-1);
 setMode(false);
 globalThis.AxtBoard3D={update(s,selected,options){snapshot={s,selected,options};schedule()},refresh:schedule};
 if(typeof ResizeObserver!=="undefined")new ResizeObserver(schedule).observe(canvas);window.addEventListener("resize",schedule);
})();}
