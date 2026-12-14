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
  const m=mesh(),j=kind==="jarl",t=kind==="traitor",a=kind==="accomplice",n=18;
  const ivory="#c2b9a6",rim="#8b8477",top="#d1c8b7";
  rings(m,[[0,0,0,.365,.365],[0,0,.035,.39,.39],[0,0,.085,.39,.39],[0,0,.11,.34,.34]],rim,"stone",n);
  rings(m,[[0,0,.04,.392,.392],[0,0,.085,.392,.392]],team[side],"ownership",n);
  const profile=j?[[.11,.34],[.20,.34],[.32,.27],[.53,.205],[.65,.21],[.72,.27],[.83,.28],[.95,.22],[1.04,.12],[1.055,.025]]:t?[[.11,.34],[.20,.35],[.34,.29],[.56,.20],[.79,.075],[.85,.012]]:a?[[.11,.34],[.18,.34],[.25,.25],[.43,.22],[.55,.29],[.67,.27],[.75,.15],[.77,.018]]:[[.11,.34],[.20,.36],[.35,.32],[.49,.25],[.62,.16],[.68,.04],[.685,.012]];
  rings(m,profile.map(([z,r])=>[0,0,z,r,r]),ivory,"stone",n);
  // Turned grooves, as on carved bone or stone game counters.
  rings(m,[[0,0,.15,.351,.351],[0,0,.174,.35,.35]],rim,"stone",n);
  if(j){
   rings(m,[[0,0,.82,.285,.285],[0,0,.85,.285,.285]],rim,"stone",n);
   for(let i=0;i<4;i++){const a=i*PI/2;prism(m,.19*Math.cos(a),.19*Math.sin(a),.89,.12,.12,.14,top,"stone");}
   // Crowned king is recognisable even from above.
   tube(m,v(0,0,1.015),v(0,0,1.12),.085,.025,top,"stone",12);
  }
  if(armed){ // A small axe relief fixed to the counter, rather than a character weapon.
   axe(m,-.06,-.34,.23,.55);
  }
  return m;
 }
 function dragon(side){const m=mesh();base(m,side,true);rings(m,[[0,0,.063,.355,.355],[0,0,.12,.33,.33]],team[side],"ownership",16);
  ell(m,0,.04,.32,.17,.26,.23,stone,"stone");tube(m,v(0,-.08,.42),v(0,-.24,.68),.126,.09,stone,"stone");ell(m,0,-.28,.72,.125,.19,.12,light,"stone");ell(m,0,-.42,.67,.10,.10,.07,dark,"stone");
  for(const sign of [-1,1]){tube(m,v(sign*.07,-.2,.78),v(sign*.16,-.1,.98),.04,.002,light,"stone");tube(m,v(sign*.12,.02,.23),v(sign*.21,-.08,.1),.065,.047,dark,"stone");tube(m,v(sign*.13,.13,.29),v(sign*.24,.24,.1),.08,.05,dark,"stone");const root=v(sign*.10,.0,.45),top=v(sign*.38,.10,.86),tip=v(sign*.56,.23,.60),edge=v(sign*.31,.26,.40),end=v(sign*.18,.32,.35);slab(m,[root,top,tip,edge,end],[0,.032,-.012],stone,"stone");tube(m,root,top,.035,.018,light,"stone");tube(m,top,tip,.023,.005,light,"stone");tube(m,root,edge,.026,.008,dark,"stone");}
  for(const sign of [-1,1]){ell(m,sign*.096,-.32,.757,.029,.037,.023,dark,"stone",8);for(let i=0;i<3;i++){const x=sign*(.09+i*.013);tube(m,v(x,-.42+i*.028,.64),v(x,-.42+i*.028,.59),.014,.002,light,"stone",5);}}
  const tail=[v(0,.19,.3),v(.08,.38,.22),v(.27,.44,.17),v(.37,.31,.14)];for(let i=0;i<tail.length-1;i++)tube(m,tail[i],tail[i+1],.075-i*.018,.053-i*.017,stone,"stone");for(let i=0;i<3;i++)tube(m,v(0,.0+i*.1,.5),v(0,.03+i*.1,.62),.045,.001,dark,"stone");
  return m;
 }
 function ship(kind,side){const m=mesh(),long=kind==="longship",l=long?.89:.39,c=stone;prism(m,0,0,0,l*1.98,.49,.055,team[side],"ownership");const a=[v(-l,0,.22),v(-l*.70,-.25,.25),v(l*.70,-.25,.25),v(l,0,.22),v(l*.70,.25,.25),v(-l*.70,.25,.25)],b=a.map(p=>v(p[0]*.78,p[1]*.55,.035));face(m,a,wood,"stone");face(m,[...b].reverse(),dark,"stone");for(let i=0;i<a.length;i++){let j=(i+1)%a.length;face(m,[b[i],b[j],a[j],a[i]],stone,"stone");}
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
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const z of [-.35,2.35])bounds.push(unit([x,y,z]));
  const minX=Math.min(...bounds.map(p=>p[0])),maxX=Math.max(...bounds.map(p=>p[0])),minY=Math.min(...bounds.map(p=>p[1])),maxY=Math.max(...bounds.map(p=>p[1]));
  const scale=Math.max(.1,Math.min((W-6)/(maxX-minX),(H-6)/(maxY-minY)));
  return {scale,project:projection(angle,pitch,scale,W/2-(minX+maxX)*scale/2,H/2-(minY+maxY)*scale/2)};
 }
 // Model height increases independently from footprint, avoiding overly wide adjacent pieces.
 function pieceSize(kind){return kind==="jarl"?[1.12,1.58]:kind==="dragon"?[1.03,1.5]:kind==="longship"?[1.04,1.35]:kind==="kingship"?[1.12,1.4]:[1.12,1.85];}
 function sizedMesh(m,kind){const [width,height]=pieceSize(kind);return m.map(f=>({...f,points:f.points.map(([x,y,z])=>[x*width,y*width,z*height])}));}
 function piecePose(s,p,land){if(!p)return null;if(p.boat){const ship=s.pieces.find(q=>q.id===p.boat);if(!ship)return null;const c=shipCrew(s,ship).find(c=>c.p.id===p.id);return c?{x:c.x,y:c.y,z:c.z,angle:c.angle,scale:c.scale}:null;}
 const ship=["longship","kingship"].includes(p.kind),long=p.kind==="longship";return {x:p.x+.5+(long&&!p.vertical?.5:0),y:p.y+.5+(long&&p.vertical?.5:0),z:(land(p.x,p.y)?.23:0)+.015,angle:ship?(p.vertical?PI/2:0):(p.side==="red"?PI:0),scale:1};}
 function setPose(from,to,t,ship=false){if(!from||!to)return to;const u=Math.max(0,Math.min(1,t)),ease=u*u*(3-2*u),lift=Math.sin(PI*u)*(ship?.055:.44);return {x:from.x+(to.x-from.x)*ease,y:from.y+(to.y-from.y)*ease,z:from.z+(to.z-from.z)*ease+lift,angle:from.angle+(to.angle-from.angle)*ease,scale:from.scale+(to.scale-from.scale)*ease};}
 // Fill the phone's taller or wider viewport by default; 100% remains a full-board overview.
 function screenZoom(angle,pitch,W,H){
  const fit=fitProjection(angle,pitch,W,H),points=[];
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const z of [-.35,2.35])points.push(fit.project([x,y,z]));
  const w=Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])),h=Math.max(...points.map(p=>p[1]))-Math.min(...points.map(p=>p[1]));
  return Math.max(1,Math.min(3.2,Math.max((W-6)/w,(H-6)/h)));
 }
 const zoomSteps=[1,1.5,2,2.5,3,4];
 function cameraView(angle,pitch,W,H,zoom=1,panX=0,panY=0){
  const fit=fitProjection(angle,pitch,W,H),z=Number.isFinite(zoom)?Math.max(1,Math.min(4,zoom)):1,points=[];
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const h of [-.35,2.35])points.push(fit.project([x,y,h]));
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
 return {model,transform,projection,shade,hit,prism,face,team,stone,boardLayers,fitProjection,cameraView,zoomPan,zoomSteps,shipCrew,pieceSize,sizedMesh,piecePose,setPose,screenZoom};
})();
if(typeof module!=='undefined')module.exports=globalThis.AxtSceneKit;
if(typeof document!=='undefined'){(()=>{"use strict";
const K=globalThis.AxtSceneKit, E=globalThis.AxtKlaue, canvas=document.getElementById("board3d"), board=document.getElementById("board");let ctx=canvas.getContext("2d");
if(!ctx)return;
let snapshot=null,angle=0,pitch=49*Math.PI/180,flat=false,picks=[],scheduled=false,zoom=1,panX=0,panY=0,drag=null,gesture=null;
let automaticZoom=true;const flatViewport=document.getElementById("flatViewport"),boardViewport=document.getElementById("boardViewport");
const pointers=new Map(),mode3d=document.getElementById("view3d"),mode2d=document.getElementById("view2d"),plus=document.getElementById("zoomIn"),minus=document.getElementById("zoomOut"),zoomControls=document.getElementById("zoomControls"),zoomLabel=document.getElementById("zoomLabel");
const cache=new Map(),sprites=new Map(),PI2=2*Math.PI;let motion=null;let targetHits=[],terrainAtlas=null,terrainRevision=0,groundCache=null;const textures={};
function model(kind,side,armed){const key=kind+":"+side+":"+armed;if(!cache.has(key))cache.set(key,K.sizedMesh(K.model(kind,side,armed),kind));return cache.get(key);}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;paint()});}
function line(poly,fill,stroke,width=1){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function trace(poly){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}
function randomAt(x,y,k){const v=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return v-Math.floor(v);}
function makeCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
function loadTexture(name,file,water=false){
 const image=new Image();image.onload=()=>{const c=makeCanvas(768,768),g=c.getContext("2d");
 if(water){ // Real ocean photograph, cropped to exclude sky and horizon.
  g.drawImage(image,0,image.naturalHeight*.67,image.naturalWidth,image.naturalHeight*.33,0,0,768,768);
  g.globalCompositeOperation="color";g.fillStyle="#315b6b";g.fillRect(0,0,768,768);g.globalCompositeOperation="source-over";g.fillStyle="#16394c35";g.fillRect(0,0,768,768);
 }else g.drawImage(image,0,0,768,768);
 // Mirror the photo at its edges, eliminating abrupt visible repeat seams.
 const tile=makeCanvas(1536,1536),t=tile.getContext("2d");t.drawImage(c,0,0);t.save();t.translate(1536,0);t.scale(-1,1);t.drawImage(c,0,0);t.restore();t.save();t.translate(0,1536);t.scale(1,-1);t.drawImage(c,0,0);t.restore();t.save();t.translate(1536,1536);t.scale(-1,-1);t.drawImage(c,0,0);t.restore();
 textures[name]=tile;terrainRevision++;terrainAtlas=null;schedule();
 };image.onerror=()=>{};image.src=file;
}
loadTexture("grass","terrain-grass.jpg");loadTexture("rock","terrain-rock.jpg");loadTexture("water","terrain-water.jpg",true);
function material(x,y){return Math.abs(x-7)+Math.abs(y-7)<=3||x<=2?"rock":"grass";}
function texturedSurface(f,project){
 const {x,y}=f.cell,land=E.land(x,y),z=land?.234:.004;
 const type=land?material(x,y):"water",img=textures[type],p0=project([0,0,z]),px=project([1,0,z]),py=project([0,1,z]);
 if(!img){line(f.p,land?(type==="rock"?"#777b72":"#657351"):"#28586e",null);return;}
 const pattern=ctx.createPattern(img,"repeat");if(!pattern){line(f.p,land?"#71806b":"#28586e",null);return;}
 const repeat=type==="water"?12:7;
 ctx.save();trace(f.p);ctx.clip();ctx.transform(px[0]-p0[0],px[1]-p0[1],py[0]-p0[0],py[1]-p0[1],p0[0],p0[1]);
 pattern.setTransform(new DOMMatrix().scale(repeat/img.width,repeat/img.height));ctx.fillStyle=pattern;ctx.fillRect(x-.03,y-.03,1.06,1.06);
 if(!land&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>E.land(x+dx,y+dy))){ctx.fillStyle="#75c5b62a";ctx.fillRect(x,y,1,1);}
 ctx.restore();
}
function coastline(project,scale){
 for(let y=0;y<15;y++)for(let x=0;x<15;x++)if(E.land(x,y)){
  const edges=[{dx:0,dy:-1,a:[x,y],b:[x+1,y]},{dx:1,dy:0,a:[x+1,y],b:[x+1,y+1]},{dx:0,dy:1,a:[x+1,y+1],b:[x,y+1]},{dx:-1,dy:0,a:[x,y+1],b:[x,y]}];
  for(const e of edges)if(!E.land(x+e.dx,y+e.dy)){
   const sea=[],upper=[];
   for(let i=0;i<=8;i++){const t=i/8,d=(i===0||i===8?0:randomAt(x,y,i+e.dx*17+e.dy*23)-.5)*.16,u=e.a[0]+(e.b[0]-e.a[0])*t,v=e.a[1]+(e.b[1]-e.a[1])*t;
    sea.push(project([u+e.dx*(.09+d),v+e.dy*(.09+d),.009]));upper.push(project([u-e.dx*Math.abs(d),v-e.dy*Math.abs(d),.238]));
   }
   for(let i=0;i<8;i++){line([sea[i],sea[i+1],upper[i+1],upper[i]],i%2?"#747669":"#5f655c",null);if(i%3!==0){ctx.beginPath();ctx.moveTo(sea[i][0]+e.dx*scale*.04,sea[i][1]+e.dy*scale*.025);ctx.lineTo(sea[i+1][0]+e.dx*scale*.04,sea[i+1][1]+e.dy*scale*.025);ctx.strokeStyle="#cce9d5a0";ctx.lineWidth=scale*.025;ctx.stroke();}}
  }
 }
}
function terrain(project,scale,W,H){
 const key=angle+":"+pitch+":"+terrainRevision;
 if(!terrainAtlas||terrainAtlas.key!==key){
  const c=makeCanvas(1800,1500),fit=K.fitProjection(angle,pitch,c.width,c.height),p=fit.project,real=ctx;ctx=c.getContext("2d");
  try{
   const {frame,ground}=K.boardLayers(E.land,p);
   // No opaque board slab: water is the whole background of the archipelago.
   for(const f of ground)if(f.tag==="tile"&&!E.land(f.cell.x,f.cell.y))texturedSurface(f,p);
   for(const f of ground)if(f.tag==="terrain")line(f.p,K.shade("#77796e",f.points),null);
   for(const f of ground)if(f.tag==="tile"&&E.land(f.cell.x,f.cell.y))texturedSurface(f,p);
   coastline(p,fit.scale);
   for(const f of ground)if(f.tag==="tile")line(f.p,null,E.land(f.cell.x,f.cell.y)?"#e8e1c28a":"#d4ebed65",1.3);
   terrainAtlas={key,c,scale:fit.scale,origin:p([0,0,0])};
  }finally{ctx=real;}
 }
 const atlas=terrainAtlas,origin=project([0,0,0]),r=scale/atlas.scale;
 ctx.drawImage(atlas.c,origin[0]-atlas.origin[0]*r,origin[1]-atlas.origin[1]*r,atlas.c.width*r,atlas.c.height*r);
}
function sprite(kind,side,armed,rot){
 // Rasterise the actual 3D geometry once at high resolution, then reuse it for panning and movement.
 const quantized=Math.round(rot/(Math.PI/12))*Math.PI/12,key=[kind,side,armed,angle,pitch,quantized].join(":");
 if(sprites.has(key))return sprites.get(key);
 const unit=128,p=K.projection(angle,pitch,unit,0,0),faces=K.transform(model(kind,side,armed),7.5,7.5,0,quantized).map(f=>{const points=f.points.map(p);return {p:points,depth:points.reduce((n,a)=>n+a[2],0)/points.length,fill:K.shade(f.color,f.points)};}).sort((a,b)=>a.depth-b.depth);
 const xs=faces.flatMap(f=>f.p.map(p=>p[0])),ys=faces.flatMap(f=>f.p.map(p=>p[1])),left=Math.floor(Math.min(...xs))-2,top=Math.floor(Math.min(...ys))-2,w=Math.ceil(Math.max(...xs))-left+2,h=Math.ceil(Math.max(...ys))-top+2;
 const c=makeCanvas(w,h),g=c.getContext("2d");g.translate(-left,-top);
 for(const f of faces){g.beginPath();f.p.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fillStyle=f.fill;g.fill();}
 const result={c,left,top,w,h,unit,alpha:g.getImageData(0,0,w,h).data};if(sprites.size>=64)sprites.delete(sprites.keys().next().value);sprites.set(key,result);return result;
}
function spriteHit(f,x,y){if(!f.sprite)return K.hit(f.p,x,y);const u=Math.floor((x-f.left)/f.r),v=Math.floor((y-f.top)/f.r);return u>=0&&v>=0&&u<f.sprite.w&&v<f.sprite.h&&f.sprite.alpha[(v*f.sprite.w+u)*4+3]>64;}
function paint(){
 if(!snapshot||flat||!canvas.clientWidth)return;const {s,selected,options}=snapshot;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;const ratio=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);}ctx.setTransform(ratio,0,0,ratio,0,0);
 if(automaticZoom){const next=K.screenZoom(angle,pitch,W,H);if(next!==zoom){zoom=next;panX=0;panY=0;controls();}}
 const view=K.cameraView(angle,pitch,W,H,zoom,panX,panY),{scale,project}=view;panX=view.panX;panY=view.panY;
 ctx.fillStyle="#17384b";ctx.fillRect(0,0,W,H);terrain(project,scale,W,H);
 const models=[],landZ=.23;
 const height=(x,y)=>E.land(x,y)?landZ:0;
 const push=(kind,side,armed,x,y,z,rot,sz,cell,depthOffset=0)=>{const sp=sprite(kind,side,armed,rot),p=project([x,y,z]),r=scale*sz/sp.unit,left=p[0]+sp.left*r,top=p[1]+sp.top*r;if(left>W||top>H||left+sp.w*r<0||top+sp.h*r<0)return;models.push({sprite:sp,left,top,r,cell,depth:p[2]+depthOffset});};
 const gkey=[W,H,angle,pitch,zoom,panX,panY].join(":");if(!groundCache||groundCache.key!==gkey)groundCache={key:gkey,ground:K.boardLayers(E.land,project).ground};const ground=groundCache.ground;
 picks=[];targetHits=[];const t=motion?Math.min(1,(performance.now()-motion.start)/motion.duration):1;if(t>=1)motion=null;
 // Reuse the cached terrain and projected pick geometry; never redraw the landscape on each move.
 for(const f of ground)picks.push(f);
 const marks=options.filter(a=>a.type!=="rotate");const showMarks=!document.body.classList.contains("hide-highlights");
 for(let y=0;y<15;y++)for(let x=0;x<15;x++){
  const z=height(x,y)+.014,q=E.at(s,x,y),isSelected=q&&q.id===selected,a=marks.find(o=>o.x===x&&o.y===y||o.type==="board"&&q?.id===o.target);
  const poly=[[x+.06,y+.06,z],[x+.94,y+.06,z],[x+.94,y+.94,z],[x+.06,y+.94,z]].map(project);
  if(isSelected||a&&(showMarks||a.pickup||a.claimed?.length))line(poly,isSelected?"#ffe68b44":"#f2ce5360",isSelected?"#ffe9a4":"#e6c46c",1.3);if(a){targetHits.push({x,y,poly,action:a});}
  if(a&&showMarks){const p=project([x+.5,y+.5,z+.02]);ctx.fillStyle=["axe","strike","betray","board"].includes(a.type)?"#f9a856":"#ffdf83";ctx.beginPath();ctx.ellipse(p[0],p[1],scale*.095,scale*.06,0,0,Math.PI*2);ctx.fill();}
  if(!document.body.classList.contains("hide-coordinates")&&(x===0||y===0)){const p=project([x+.10,y+.18,z+.03]);ctx.font=Math.max(7,scale*.22)+"px system-ui";ctx.fillStyle="#edf3eeaa";ctx.fillText(x===0?String(y+1):String.fromCharCode(65+x),p[0],p[1]);}
 }
 for(const p of s.pieces){
  const ship=E.isBoat(p),boat=p.boat?E.get(s,p.boat):null;let pose=K.piecePose(s,p,E.land);if(!pose)continue;
  if(motion&&(motion.action.id===p.id||p.boat===motion.action.id)){const prev=E.get(motion.before,p.id);if(prev)pose=K.setPose(K.piecePose(motion.before,prev,E.land),pose,t,ship||!!boat);}
  const {x,y,z,angle:rot,scale:sz}=pose,armed=s.axes.some(a=>a.carrier===p.id);
  if(!boat){const shadow=project([x,y,height(p.x,p.y)+.015]);ctx.fillStyle="#0005";ctx.beginPath();ctx.ellipse(shadow[0]+scale*.04,shadow[1]+scale*.05,scale*(ship&&p.kind==="longship"?.78:.38),scale*.22,0,0,Math.PI*2);ctx.fill();}
  push(p.kind,p.side,armed,x,y,z,rot,sz,{x:boat?boat.x:p.x,y:boat?boat.y:p.y},boat?.04:0);
 }
 for(const a of s.axes)if(!a.carrier){const occupied=E.at(s,a.x,a.y);push("axe",a.side,false,a.x+.5+(occupied?.28:0),a.y+.5+(occupied?.24:0),height(a.x,a.y)+.015,0,occupied?.5:1,{x:a.x,y:a.y});}
 models.sort((a,b)=>a.depth-b.depth);
 for(const f of models){ctx.drawImage(f.sprite.c,f.left,f.top,f.sprite.w*f.r,f.sprite.h*f.r);picks.push(f);}
 // Draw legal targets above meshes, so tall stone figures cannot hide the destination.
 for(const h of targetHits){const a=h.action,important=a.pickup||a.claimed?.length;if(!showMarks&&!important)continue;const p=project([h.x+.5,h.y+.5,height(h.x,h.y)+.035]);const r=Math.max(3,scale*.13);ctx.beginPath();ctx.arc(p[0],p[1],important?r*1.35:r,0,PI2);ctx.fillStyle=important?"#ffcd55":"#f9de8ad9";ctx.fill();ctx.strokeStyle="#372b16";ctx.lineWidth=1;ctx.stroke();if(important){ctx.fillStyle="#271d11";ctx.font="bold "+Math.max(9,scale*.33)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(a.pickup?"A":"!",p[0],p[1]);ctx.textAlign="start";ctx.textBaseline="alphabetic";}}
 for(const p of s.pieces){if(!E.isBoat(p))continue;const n=s.pieces.filter(q=>q.boat===p.id).length;if(!n)continue;const a=project([p.x+.5,p.y+.5,.9]);ctx.fillStyle="#f2d89a";ctx.font="bold "+Math.max(10,scale*.33)+"px system-ui";ctx.fillText(String(n),a[0],a[1]);}
 if(motion)schedule();
 }
 function controls(){
  mode3d.setAttribute("aria-pressed",String(!flat));mode2d.setAttribute("aria-pressed",String(flat));
  zoomControls.hidden=flat;plus.disabled=zoom>=4;minus.disabled=zoom<=1;
  zoomLabel.textContent=Math.round(zoom*100)+" %";canvas.classList.toggle("zoomed",zoom>1);
 }
 function sizeFlat(center=false){if(!flat||!flatViewport.clientWidth||!flatViewport.clientHeight)return;const w=flatViewport.clientWidth,h=flatViewport.clientHeight,side=Math.max(w,h);board.style.width=side+"px";board.style.height=side+"px";if(center){flatViewport.scrollLeft=Math.max(0,(side-w)/2);flatViewport.scrollTop=Math.max(0,(side-h)/2);}}
 function setMode(twoD){
  flat=twoD;motion=null;canvas.hidden=flat;flatViewport.hidden=!flat;board.classList.toggle("flat-board-hidden",!flat);if(flat)sizeFlat(true);
  pointers.clear();drag=null;gesture=null;controls();schedule();
 }
 function clampPan(){if(!canvas.clientWidth||!canvas.clientHeight)return;const view=K.cameraView(angle,pitch,canvas.clientWidth,canvas.clientHeight,zoom,panX,panY);panX=view.panX;panY=view.panY;}
 function setZoom(value,focusX=canvas.clientWidth/2,focusY=canvas.clientHeight/2){
  const next=Math.max(1,Math.min(4,value));automaticZoom=false;if(Math.abs(next-zoom)<.001)return;
  [panX,panY]=K.zoomPan(panX,panY,zoom,next,canvas.clientWidth,canvas.clientHeight,focusX,focusY);
  zoom=next;clampPan();controls();schedule();
 }
 function stepZoom(direction){
  const steps=K.zoomSteps,next=direction>0?steps.find(v=>v>zoom+.001):[...steps].reverse().find(v=>v<zoom-.001);
  if(next==null)return;automaticZoom=false;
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
 function pick(p,long=false){if(motion){motion=null;paint();}else if(scheduled)paint();
 if(!long){const target=targetHits.find(h=>K.hit(h.poly,p.x,p.y));if(target){board.children[target.y*15+target.x]?.click();return;}}
  // When disembarking, a model overhanging a shore must not intercept a legal land target.
  if(!long&&snapshot?.options.some(a=>a.type==="disembark")){const f=picks.findLast(f=>f.tag==="tile"&&f.cell&&K.hit(f.p,p.x,p.y)&&snapshot.options.some(a=>a.type==="disembark"&&a.x===f.cell.x&&a.y===f.cell.y));if(f){board.children[f.cell.y*15+f.cell.x]?.click();return;}}
  for(let i=picks.length-1;i>=0;i--){const f=picks[i];if(f.cell&&spriteHit(f,p.x,p.y)){const {x,y}=f.cell;if(long)globalThis.AxtLocalGame?.openShip(x,y);else board.children[y*15+x]?.click();return;}}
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
  if(drag.moved&&zoom>1){automaticZoom=false;panX+=p.x-drag.last.x;panY+=p.y-drag.last.y;clampPan();schedule();}
  drag.last=p;
 });
 function finishPointer(ev,cancelled=false){if(!pointers.has(ev.pointerId))return;const p=point(ev),wasSingle=pointers.size===1&&drag?.id===ev.pointerId;const tap=wasSingle&&!cancelled&&!drag.moved&&Math.hypot(p.x-drag.start.x,p.y-drag.start.y)<=6;const held=tap&&performance.now()-drag.time>=450;pointers.delete(ev.pointerId);drag=null;gesture=null;if(pointers.size===2)gesture=pair();if(tap)pick(p,held);}
 canvas.addEventListener("contextmenu",ev=>ev.preventDefault());
 canvas.addEventListener("pointerup",ev=>finishPointer(ev));canvas.addEventListener("pointercancel",ev=>finishPointer(ev,true));canvas.addEventListener("lostpointercapture",ev=>finishPointer(ev,true));
 canvas.addEventListener("wheel",ev=>{if(flat||!ev.ctrlKey&&!ev.metaKey)return;ev.preventDefault();const p=point(ev);setZoom(zoom*Math.exp(-ev.deltaY*.004),p.x,p.y)},{passive:false});
 mode3d.onclick=()=>setMode(false);mode2d.onclick=()=>setMode(true);plus.onclick=()=>stepZoom(1);minus.onclick=()=>stepZoom(-1);
 setMode(false);
 globalThis.AxtBoard3D={update(s,selected,options,transition){if(transition&&["move","sail","board","disembark","rotate"].includes(transition.action.type)&&!flat&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){motion={...transition,start:performance.now(),duration:330};}else motion=null;snapshot={s,selected,options};schedule()},refresh(){sizeFlat();schedule()}};
 const resize=()=>{sizeFlat();schedule()};if(typeof ResizeObserver!=="undefined")new ResizeObserver(resize).observe(boardViewport);window.addEventListener("resize",resize);
})();}
