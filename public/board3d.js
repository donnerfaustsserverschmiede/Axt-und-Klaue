globalThis.AxtSceneKit=(function sceneKit(){
 const cameraPitch=Math.PI/4;
 const PI=Math.PI, stone="#8d9294",dark="#383e43",light="#bfc2bd", metal="#727b80", wood="#55514a";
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
  // Single compact carved statue; helmet, mail hood, cloak and relief shield, not separate toy limbs.
  const m=mesh(),j=kind==="jarl",t=kind==="traitor",a=kind==="accomplice",n=18;
  const ivory="#a49e8c",rim="#625b4d",highlight="#d6cdb5",recess="#403b32";
  rings(m,[[0,0,0,.34,.34],[0,0,.025,.365,.365],[0,0,.05,.365,.365],[0,0,.059,.325,.325],[0,0,.087,.33,.33],[0,0,.115,.285,.285]],rim,"stone",n);
  rings(m,[[0,0,.028,.368,.368],[0,0,.044,.368,.368]],team[side],"ownership",n);
  // Individually sculpted boots, legs, torso and arms.
  for(const sign of [-1,1]){
   ell(m,sign*.105,-.045,.16,.09,.13,.065,rim,"stone",6);
   tube(m,v(sign*.105,0,.19),v(sign*.085,.015,.43),.075,.09,ivory,"stone",6);
   ell(m,sign*.19,.01,.64,.105,.115,.105,highlight,"stone",6);
   tube(m,v(sign*.19,0,.64),v(sign*.245,-.035,.45),.078,.06,ivory,"stone",6);
   tube(m,v(sign*.245,-.035,.45),v(sign*.20,-.17,.43),.06,.052,rim,"stone",6);
   ell(m,sign*.20,-.17,.43,.06,.055,.06,highlight,"stone",6);
  }
  rings(m,[[0,.025,.36,.19,.14],[0,.025,.45,.17,.13],[0,.025,.60,.225,.15],[0,.015,.69,.19,.14],[0,.015,.74,.12,.11]],ivory,"stone",n);
  rings(m,[[0,.025,.395,.19,.145],[0,.025,.445,.19,.145]],rim,"stone",n);
  prism(m,0,-.125,.405,.075,.025,.05,highlight,"stone");
  for(let i=0;i<9;i++){const phi=Math.PI*i/8;const x=Math.cos(phi),y=Math.sin(phi);tube(m,v(x*.24,.04+y*.19,.15),v(x*.19,.03+y*.15,.66),.018,.012,ivory,"stone",6);}
  for(let k=0;k<5;k++)prism(m,0,-.126,.48+k*.033,.25,.018,.012,k%2?rim:highlight,"stone");
  // Mail hood behind the face and helmet.
  ell(m,0,.015,.755,.185,.16,.205,ivory,"stone",14);
  for(const z of [.63,.67,.71])for(const x of [-.135,-.08,.08,.135])tube(m,v(x,-.106,z),v(x*.92,-.13,z+.024),.009,.008,recess,"stone",5);
  ell(m,0,-.115,.75,.105,.058,.103,highlight,"stone",12);
  prism(m,0,-.171,.757,.034,.032,.066,ivory,"stone");
  for(const x of [-.045,.045]){prism(m,x,-.165,.793,.045,.02,.016,recess,"stone");prism(m,x,-.171,.81,.055,.022,.015,highlight,"stone");}
  if(j||t){rings(m,[[0,-.132,.55,.055,.037],[0,-.147,.62,.086,.041],[0,-.148,.715,.094,.052]],rim,"stone",12);for(const x of [-.06,-.03,0,.03,.06])tube(m,v(x,-.188,.70),v(x*.55,-.164,.57),.010,.004,highlight,"stone",5);}
  // Rounded nasal helmet with carved ribs, matching the reference's solid silhouette.
  rings(m,[[0,.005,.805,.184,.16],[0,.005,.84,.19,.162],[0,.005,.91,.155,.135],[0,.005,.973,.091,.081],[0,.005,.99,.014,.014]],highlight,"stone",18);
  rings(m,[[0,.005,.814,.193,.165],[0,.005,.838,.193,.165]],rim,"stone",18);
  if(!t)prism(m,0,-.16,.79,.031,.027,.093,highlight,"stone");
  for(let i=0;i<4;i++){const q=i*Math.PI/2;const p=v(Math.cos(q)*.17,Math.sin(q)*.15,.85),r=v(Math.cos(q)*.078,Math.sin(q)*.067,.965);tube(m,p,r,.013,.007,rim,"stone",6);}
  // Carved helmet silhouette.
  if(!t){for(const sign of [-1,1]){
    const a=v(sign*.145,.01,.89),b=v(sign*.22,.005,.99),c=v(sign*.24,-.005,1.10),d=v(sign*.215,-.02,1.15);
    tube(m,a,b,.043,.031,ivory,"stone",6);tube(m,b,c,.031,.015,ivory,"stone",6);tube(m,c,d,.015,.001,highlight,"stone",6);
  }}
  if(j){
   // Larger, regal carved figure with broad collar, crown and sceptre.
   rings(m,[[0,.015,.665,.235,.185],[0,.015,.71,.225,.18]],rim,"stone",18);
   rings(m,[[0,0,.865,.201,.18],[0,0,.902,.201,.18]],ivory,"stone",18);
   for(let i=0;i<6;i++){const q=i*Math.PI/3;prism(m,.174*Math.cos(q),.155*Math.sin(q),.899,.072,.062,.07,highlight,"stone");}
   tube(m,v(.235,-.15,.13),v(.235,-.15,.86),.023,.024,rim,"stone",8);ell(m,.235,-.15,.89,.048,.045,.047,highlight,"stone",8);
  }else if(!t){
   // A broad, tapered shield in high relief, with engraved Norse knot pattern.
   const sh=[v(-.21,-.218,.61),v(.21,-.218,.61),v(.19,-.24,.39),v(.12,-.252,.22),v(0,-.255,.16),v(-.12,-.252,.22),v(-.19,-.24,.39)];
   slab(m,sh,[0,.06,0],rim,"stone",recess);
   const inner=sh.map(p=>v(p[0]*.85,p[1]-.013,.39+(p[2]-.39)*.84));slab(m,inner,[0,.018,0],ivory,"stone",rim);
   for(const sign of [-1,1]){const k=[v(0,-.278,.57),v(sign*.115,-.27,.49),v(sign*.104,-.282,.39),v(0,-.287,.33),v(-sign*.085,-.275,.40),v(-sign*.06,-.27,.49),v(0,-.278,.46),v(sign*.06,-.287,.33),v(0,-.286,.23)];for(let i=0;i<k.length-1;i++)tube(m,k[i],k[i+1],.012,.011,recess,"stone",5);}
   if(a)tube(m,v(.235,-.15,.17),v(.235,-.15,.83),.019,.025,rim,"stone",8);
  }else{
   // Cloaked traitor: closed cloak and a small dagger, still recognisably part of the set.
   slab(m,[v(-.1,-.2,.25),v(.12,-.2,.31),v(.03,-.21,.56)], [0,.025,0],rim,"stone");
  }
  if(armed)axe(m,.27,-.11,.22,.59);
  return m;
 }
 function dragon(side){const m=mesh();base(m,side,true);rings(m,[[0,0,.063,.355,.355],[0,0,.12,.33,.33]],dark,"stone",16);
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
  for(let i=0;i<8;i++){const a=-.255+i*.51/8,b=a+.51/8,bow=y=>.11*(1-(y/.255)**2);slab(m,[v(bow(a),a,.77),v(bow(b),b,.77),v(bow(b)+.03,b*.86,.40),v(bow(a)+.03,a*.86,.40)],[.022,0,0],i%2===0?team[side]:"#e9d8b5",i%2===0?"ownership":"stone");}return m;
 }
 // The fixed perspective art shares its world quad with the hit test. The atlas is a 4x4 sprite sheet; 4/5 remain watchtowers, 13/14 are Jarls.
 const artBoxes=[[0.04296875,0.01171875,0.20703125,0.23763020833333334,0.7262247838616714],[0.271484375,0.024739583333333336,0.4778645833333333,0.22526041666666666,1.0292207792207793],[0.5221354166666666,0.026692708333333332,0.7278645833333334,0.22330729166666669,1.0463576158940397],[0.763671875,0.018880208333333336,0.986328125,0.23046875,1.0523076923076924],[0.05078125,0.26171875,0.19856770833333334,0.48828125,0.6522988505747126],[0.30078125,0.26171875,0.44921875,0.48828125,0.6551724137931034],[0.5091145833333334,0.2766927083333333,0.7408854166666666,0.47330729166666663,1.1788079470198676],[0.7610677083333334,0.2649739583333333,0.9889322916666666,0.48502604166666663,1.0355029585798816],[0.042317708333333336,0.5123697916666666,0.20703125,0.7369791666666666,0.7333333333333333],[0.2740885416666667,0.5123697916666666,0.4752604166666667,0.7369791666666666,0.8956521739130435],[0.5078125,0.51953125,0.7421875,0.7298177083333334,1.1145510835913313],[0.7701822916666666,0.5149739583333333,0.9791666666666666,0.734375,0.9525222551928784],[0.7701822916666666,0.5149739583333333,0.9791666666666666,0.734375,0.9525222551928784],[0.04,0.7591666666666667,0.20916666666666667,0.9908333333333333,0.7302158273381295],[0.29083333333333333,0.7591666666666667,0.45916666666666667,0.9908333333333333,0.7266187050359713]];
 function viewPitch(w,h){return w>h?Math.PI/5.5:cameraPitch;}
 function artSpec(p,pose){const red=p.side==="red",neutral=p.side==="neutral",scale=pose.scale||1;let id,h,flip=false,widthScale=1,bright=1;
  if(p.kind==="jarl"){id=red?14:13;h=1.84;bright=1.04;}
  else if(p.kind==="dragon"){id=10;h=1.70;flip=red;widthScale=1.06;}
  else if(p.kind==="longship"||p.kind==="kingship"){id=red?12:11;h=p.kind==="longship"?1.62:1.04;flip=red;if(p.vertical){widthScale=.67;h*=1.08;}}
  else {id=red?9:8;h=p.kind==="warrior"?1.44:1.48;widthScale=red?.84:1;flip=p.kind==="traitor";bright=1.04;}
  return {id,h:h*scale,flip,widthScale,bright,neutral};
 }
 function artFace(id,x,y,z,h,pitch,bright=1,flip=false,widthScale=1,neutral=false){const [u,v,U,V,aspect]=artBoxes[id===12?11:id],w=h*Math.cos(pitch)*aspect*widthScale;const a=x-w/2,b=x+w/2;const uv=flip?[[U,V],[u,V],[u,v],[U,v]]:[[u,V],[U,V],[U,v],[u,v]];return {points:[[a,y,z],[b,y,z],[b,y,z+h],[a,y,z+h]],uv,bright,material:neutral?5:id===12?4:3,color:"#ffffff"};}
 function artScreen(face,project){const [a,b,c,d]=face.points.map(project),left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),top=Math.min(c[1],d[1]),bottom=Math.max(a[1],b[1]);return {left,top,w:right-left,h:bottom-top,depth:Math.max(...[a,b,c,d].map(p=>p[2])),uv:face.uv};}
 function artHit(f,x,y,alpha,w,h){if(f.w<=0||f.h<=0||x<f.left||y<f.top||x>=f.left+f.w||y>=f.top+f.h)return false;const ax=(x-f.left)/f.w,ay=(y-f.top)/f.h,[a,b,c,d]=f.uv;const u=d[0]+(c[0]-d[0])*ax,v=d[1]+(a[1]-d[1])*ay;const i=Math.min(w-1,Math.max(0,Math.floor(u*w))),j=Math.min(h-1,Math.max(0,Math.floor(v*h)));return !alpha||alpha[(j*w+i)*4+3]>114;}
 // Trace the actual opaque sprite pixels in normalized coordinates. The tactical overlay
 // can render this above trees without adding a rectangle or exposing concealed opponents.
 function alphaContour(alpha,w,h,uv,res=80){
  if(!alpha||w<1||h<1||alpha.length<w*h*4)return [];
  const [a,b,c,d]=uv,ratio=Math.abs((c[0]-d[0])*w/((a[1]-d[1])*h||1)),rows=res,cols=Math.max(8,Math.min(res*2,Math.round(res*ratio))),mask=new Uint8Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const u=d[0]+(c[0]-d[0])*(x+.5)/cols,v=d[1]+(a[1]-d[1])*(y+.5)/rows,i=Math.max(0,Math.min(w-1,Math.floor(u*w))),j=Math.max(0,Math.min(h-1,Math.floor(v*h)));
   mask[y*cols+x]=alpha[(j*w+i)*4+3]>114?1:0;
  }
  const opaque=(x,y)=>x>=0&&x<cols&&y>=0&&y<rows&&mask[y*cols+x],edges=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(opaque(x,y)){
   const l=x/cols,r=(x+1)/cols,t=y/rows,b=(y+1)/rows;
   if(!opaque(x-1,y))edges.push([l,t,l,b]);if(!opaque(x+1,y))edges.push([r,t,r,b]);
   if(!opaque(x,y-1))edges.push([l,t,r,t]);if(!opaque(x,y+1))edges.push([l,b,r,b]);
  }
  return edges;
 }
 function forestOutlineAllowed(E,s,p){return !!p&&!p.boat&&!E.isBoat(p)&&p.side!=="neutral"&&E.forest(p.x,p.y)&&!E.concealed(s,p,s.viewer||s.turn);}
 // The shadow field covers the same world domain as the terrain texture. It is decorative only.
 const shadowSize=256;
 function splatShadow(field,x,y,h,width,strength=.65){
  if(![x,y,h,width,strength].every(Number.isFinite)||h<=0||width<=0)return;
  const n=shadowSize,scale=n/20,dirX=.69,dirY=.724,len=h*.60,half=Math.max(.10,width*.30),rad=Math.max(.13,width*.39),endX=x+dirX*len,endY=y+dirY*len;
  const loX=Math.max(0,Math.floor((Math.min(x,endX)-rad*2+2.5)*scale)),hiX=Math.min(n-1,Math.ceil((Math.max(x,endX)+rad*2+2.5)*scale));
  const loY=Math.max(0,Math.floor((Math.min(y,endY)-rad*2+2.5)*scale)),hiY=Math.min(n-1,Math.ceil((Math.max(y,endY)+rad*2+2.5)*scale));
  for(let j=loY;j<=hiY;j++)for(let i=loX;i<=hiX;i++){
   const dx=(i+.5)/scale-2.5-x,dy=(j+.5)/scale-2.5-y,along=dx*dirX+dy*dirY,across=-dx*dirY+dy*dirX;
   const distance=Math.hypot(dx,dy),contact=Math.exp(-1.9*(distance/half)**2)*.82,center=len*.45;
   const cast=Math.exp(-2.2*(across/rad)**2-1.6*((along-center)/(len*.65+half))**2)*.63;
   const op=Math.min(.85,strength*Math.max(contact,cast)),index=j*n+i;
   if(op>.006)field[index]=Math.min(235,Math.round(255-(255-field[index])*(1-op)));
  }
 }
 function model(kind,side,armed=false){if(kind==="dragon")return dragon(side);if(kind==="longship"||kind==="kingship")return ship(kind,side);if(kind==="axe"){const m=mesh();base(m,side,true);axe(m,-.1,0,.1,1);return m;}return human(kind,side,armed);}
 function transform(m,x,y,z,angle=0,scale=1){const c=Math.cos(angle),s=Math.sin(angle);return m.map(f=>({...f,points:f.points.map(p=>v(x+scale*(p[0]*c-p[1]*s),y+scale*(p[0]*s+p[1]*c),z+scale*p[2]))}));}
 function projection(angle,pitch,scale,cx,cy){const c=Math.cos(angle),s=Math.sin(angle),sp=Math.sin(pitch),cp=Math.cos(pitch);return ([x,y,z])=>{x-=7.5;y-=7.5;const u=x*c-y*s,d=x*s+y*c;return [cx+u*scale,cy+(d*sp-z*cp)*scale,d*cp+z*sp];};}
 function shade(color,points){const [a,b,c]=points, u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=.48+.52*Math.max(0,(n[0]*-.36+n[1]*-.44+n[2]*.82)/l);const num=parseInt(color.slice(1),16);return "rgb("+[num>>16&255,num>>8&255,num&255].map(v=>Math.round(v*k)).join(",")+")";}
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
 function pieceSize(kind){return kind==="jarl"?[1.17,1.82]:kind==="dragon"?[1.03,1.5]:kind==="longship"?[1.04,1.35]:kind==="kingship"?[1.12,1.4]:[1.12,1.58];}
 function sizedMesh(m,kind){const [width,height]=pieceSize(kind);return m.map(f=>({...f,points:f.points.map(([x,y,z])=>[x*width,y*width,z*height])}));}
 function piecePose(s,p,land){if(!p)return null;if(p.boat){const ship=s.pieces.find(q=>q.id===p.boat);if(!ship)return null;const c=shipCrew(s,ship).find(c=>c.p.id===p.id);return c?{x:c.x,y:c.y,z:c.z,angle:c.angle,scale:c.scale}:null;}
 const ship=["longship","kingship"].includes(p.kind),long=p.kind==="longship";return {x:p.x+.5+(long&&!p.vertical?.5:0),y:p.y+.5+(long&&p.vertical?.5:0),z:(land(p.x,p.y)?.23:0)+.015,angle:ship?(p.vertical?PI/2:0):(p.side==="red"?PI:0),scale:1};}
 function setPose(from,to,t,ship=false){if(!from||!to)return to;const u=Math.max(0,Math.min(1,t)),ease=u*u*(3-2*u),lift=Math.sin(PI*u)*(ship?.055:.44);return {x:from.x+(to.x-from.x)*ease,y:from.y+(to.y-from.y)*ease,z:from.z+(to.z-from.z)*ease+lift,angle:from.angle+(to.angle-from.angle)*ease,scale:from.scale+(to.scale-from.scale)*ease};}
 // The bounded viewport always starts at a complete, uncropped overview.
 function screenZoom(){return 1;}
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
 return {model,transform,projection,shade,hit,prism,face,team,stone,boardLayers,fitProjection,cameraView,zoomPan,zoomSteps,shipCrew,pieceSize,sizedMesh,piecePose,setPose,screenZoom,cameraPitch,viewPitch,artSpec,artFace,artScreen,artHit,artBoxes,alphaContour,forestOutlineAllowed,shadowSize,splatShadow};
})();
if(typeof module!=='undefined')module.exports=globalThis.AxtSceneKit;
if(typeof document!=='undefined'){(()=>{"use strict";
const K=globalThis.AxtSceneKit, E=globalThis.AxtKlaue, canvas=document.getElementById("board3d"), board=document.getElementById("board");let ctx=canvas.getContext("2d");
if(!ctx)return;
let snapshot=null,angle=0,pitch=K.cameraPitch,flat=false,picks=[],scheduled=false,zoom=1,panX=0,panY=0,drag=null,gesture=null;
let automaticZoom=true;const flatViewport=document.getElementById("flatViewport"),boardViewport=document.getElementById("boardViewport");
const pointers=new Map(),mode3d=document.getElementById("view3d"),mode2d=document.getElementById("view2d"),plus=document.getElementById("zoomIn"),minus=document.getElementById("zoomOut"),zoomControls=document.getElementById("zoomControls"),zoomLabel=document.getElementById("zoomLabel");
const cache=new Map(),sprites=new Map(),PI2=2*Math.PI;let motion=null;let targetHits=[],terrainAtlas=null,terrainRevision=0,groundCache=null;
function model(kind,side,armed){const key=kind+":"+side+":"+armed;if(!cache.has(key))cache.set(key,K.sizedMesh(K.model(kind,side,armed),kind));return cache.get(key);}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;paint()});}
function line(poly,fill,stroke,width=1){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function trace(poly){ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}
function randomAt(x,y,k){const v=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return v-Math.floor(v);}
function makeCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
let worldImage=null,seaImage=null,artImage=null,artAlpha=null,gpuActive=false;const artContours=new Map();
const world=new Image();world.onload=()=>{worldImage=world;terrainRevision++;terrainAtlas=null;schedule()};world.src="terrain-islands.webp";
const sea=new Image();sea.onload=()=>{seaImage=sea;schedule()};sea.src="terrain-sea.png";
const artLoad=new Image();artLoad.onload=()=>{artImage=artLoad;artContours.clear();try{const c=makeCanvas(artLoad.naturalWidth,artLoad.naturalHeight),g=c.getContext("2d");g.drawImage(artLoad,0,0);artAlpha=g.getImageData(0,0,c.width,c.height).data;}catch(e){artAlpha=null;}schedule()};artLoad.onerror=()=>{console.warn("Grafikatlas fehlt; klassische Ansicht bleibt verfügbar.");schedule()};artLoad.src="nordic-atlas.webp";
function worldPlane(project,z=0){const p=project([0,0,z]),x=project([1,0,z]),y=project([0,1,z]);return [x[0]-p[0],x[1]-p[1],y[0]-p[0],y[1]-p[1],p[0],p[1]];}
function drawOcean(g,project,W,H){
 g.fillStyle="#102e43";g.fillRect(0,0,W,H);
 const scale=Math.hypot(project([1,0,0])[0]-project([0,0,0])[0],project([1,0,0])[1]-project([0,0,0])[1]);
 if(seaImage){const pat=g.createPattern(seaImage,"repeat");if(pat){const matrix=new DOMMatrix(worldPlane(project,0));matrix.scaleSelf(7/seaImage.naturalWidth,7/seaImage.naturalHeight);pat.setTransform(matrix);g.fillStyle=pat;g.fillRect(0,0,W,H);}}
 // Shallow turquoise water, broken surf and narrow foam streaks follow each actual coast.
 for(const island of E.islands){
  const outline=E.islandOutline(island,180);
  const shore=(offset,i)=>{const a=outline[i%outline.length],dx=a[0]-island.cx,dy=a[1]-island.cy,l=Math.hypot(dx,dy)||1;return project([a[0]+dx/l*offset,a[1]+dy/l*offset,0]);};
  // Broad, translucent shallow-water colour. The visible white surf is broken, not a continuous outline.
  for(const [offset,width,color] of [[.10,.88,"#13828b21"],[.09,.48,"#269b9b2b"],[.045,.21,"#163f4b65"]]){
   g.beginPath();outline.forEach((a,i)=>{const q=shore(offset+.035*Math.sin(i*.14+island.cx),i);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);});g.closePath();g.strokeStyle=color;g.lineWidth=Math.max(.6,width*scale);g.stroke();
  }
  g.lineCap="round";
  for(let i=0;i<outline.length;){
   const a=outline[i],vx=a[0]-island.cx,vy=a[1]-island.cy,mag=Math.hypot(vx,vy)||1,exposure=.55+.45*(vx*.54+vy*.84)/mag;
   const n=randomAt(i,island.cy,77),len=2+Math.floor(n*4+exposure*2);i+=1;
   if(n<.27-exposure*.14){i+=len;continue;}
   for(let pass=0;pass<3;pass++){
    const offset=.08+pass*(.11+exposure*.055)+n*.06;
    if(pass===2&&n<.57)continue;
    g.beginPath();for(let j=0;j<=len;j++){const curl=.065*Math.sin((j/len)*Math.PI)+.027*Math.sin((i+j)*1.28+pass);const q=shore(offset+curl,i+j);j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);}
    g.lineWidth=Math.max(.55,scale*(pass===0?.025+n*.024:pass===1?.018+n*.018:.012+n*.015));g.strokeStyle=pass===0?"#e2f5eea0":pass===1?"#cbeae57a":"#d5e9e445";g.stroke();
    if(n>.72&&pass<2){g.beginPath();for(let j=0;j<=3;j++){const q=shore(offset+.075+.024*j,i+Math.round(len*.38)+j);j?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]);}g.strokeStyle="#eef8eab0";g.lineWidth=Math.max(.46,scale*.016);g.stroke();}
   }
   i+=len+Math.floor(randomAt(i,island.cx,78)*4);
  }
  g.lineCap="butt";
 }
}
function reliefHeight(x,y){
 const d=Math.max(...E.islands.map(i=>E.coastDistance(x,y,i)));
 const hills=.11*Math.sin(x*1.15+y*.37)+.15*Math.cos(y*1.38-x*.63)+.07*Math.sin(x*3.1+y*2.7);
 const river=x>4&&x<11&&y>4&&y<11?.18*Math.exp(-Math.pow((x-7.5-.48*Math.sin(y*1.7))/.23,2)):0;
 return Math.max(.19,.42+hills+Math.min(.5,Math.max(0,d))*.24-river);
}
function surfaceHeight(x,y){return E.land(x,y)?(gpuActive?reliefHeight(x+.5,y+.5):.23):0;}
function scenePose(s,p){const pose=K.piecePose(s,p,E.land);if(pose&&gpuActive&&!p.boat&&E.land(p.x,p.y))pose.z+=reliefHeight(pose.x,pose.y)-.23;return pose;}
function terrain(project,scale,W,H){
 const key=angle+":"+pitch+":"+terrainRevision;
 if(!terrainAtlas||terrainAtlas.key!==key){
  const c=makeCanvas(2000,1800),fit=K.fitProjection(angle,pitch,c.width,c.height),p=fit.project,real=ctx;ctx=c.getContext("2d");
  try{
   // Sculpted continuous cliff walls, with flat playing surface at .23.
   const walls=[];
   for(const island of E.islands){
    const outline=E.islandOutline(island);
    const foot=outline.map(([x,y])=>[island.cx+(x-island.cx)*.992,island.cy+(y-island.cy)*.992]);
    line(foot.map(([x,y])=>p([x,y,.006])),"#343b43","#121c27",1.3);
    for(let i=0;i<outline.length;i++){const j=(i+1)%outline.length;
     const [a,b]=outline[i],[c,d]=outline[j],lo=foot[i],hi=foot[j];
     const poly=[[...lo,.006],[...hi,.006],[c,d,.23],[a,b,.23]].map(p);
     const k=.48+.35*(1+Math.sin(Math.atan2(d-b,c-a)+.8))/2+.12*randomAt(i,island.cy,4),col=Math.round(150*k);
     walls.push({poly,depth:poly.reduce((n,q)=>n+q[2],0)/4,fill:"rgb("+col+","+(col-3)+","+(col-12)+")"});
    }
   }
   for(const wall of walls.sort((a,b)=>a.depth-b.depth))line(wall.poly,wall.fill,null);
   ctx.save();ctx.transform(...worldPlane(p,.23));
   if(worldImage)ctx.drawImage(worldImage,-2.5,-2.5,20,20);
   else{for(const island of E.islands){const outline=E.islandOutline(island);line(outline,"#526b35",null);}}
   ctx.restore();
   // Small evergreen groves at cell corners, baked behind all movable pieces.
   for(let y=0;y<15;y++)for(let x=0;x<15;x++){
    if(!E.forest(x,y))continue;
    for(let i=0;i<5;i++){
     const tx=x+.12+(i%3)*.32,ty=y+.14+Math.floor(i/3)*.58+randomAt(x,y,i+44)*.10;
     const foot=p([tx,ty,.235]),h=.20+randomAt(x,y,i+52)*.19;
     const top=p([tx,ty,.235+h]),w=fit.scale*.115;
     ctx.fillStyle="#142a2080";ctx.beginPath();ctx.ellipse(foot[0]+w*.4,foot[1]+w*.2,w*1.3,w*.5,0,0,Math.PI*2);ctx.fill();
     ctx.strokeStyle="#594331";ctx.lineWidth=w*.18;ctx.beginPath();ctx.moveTo(foot[0],foot[1]);ctx.lineTo(top[0],top[1]);ctx.stroke();
     for(let k=4;k>=0;k--){const a=k/5,yy=top[1]+(foot[1]-top[1])*a,base=top[1]+(foot[1]-top[1])*(a+.30),ww=w*(.42+k*.22);const g=ctx.createLinearGradient(top[0]-ww,yy,top[0]+ww,base);g.addColorStop(0,"#779451");g.addColorStop(.42,"#385d36");g.addColorStop(1,"#193a2b");line([[top[0],yy],[top[0]-ww*.65,base-ww*.22],[top[0]-ww,base],[top[0]-ww*.32,base-ww*.10],[top[0],base+ww*.12],[top[0]+ww*.42,base-ww*.08],[top[0]+ww,base],[top[0]+ww*.6,base-ww*.3]],g,null);}
    }
   }
   const {ground}=K.boardLayers(E.land,p);
   // Continuous stone first, independent grid overlay second.
   ctx.save();ctx.beginPath();for(const island of E.islands){const outline=E.islandOutline(island).map(([x,y])=>p([x,y,.234]));outline.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();}ctx.clip();
   for(let i=0;i<=15;i++){for(const pair of [[[i,0,.234],[i,15,.234]],[[0,i,.234],[15,i,.234]]]){const [a,b]=pair.map(p);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle="#151c245e";ctx.lineWidth=2;ctx.stroke();ctx.strokeStyle="#d8e1e465";ctx.lineWidth=.65;ctx.stroke();}}ctx.restore();
   for(const f of ground)if(f.tag==="tile"&&!E.land(f.cell.x,f.cell.y)){
    const {x,y}=f.cell;
    const q=p([x+.5,y+.5,.006]);ctx.beginPath();ctx.arc(q[0],q[1],2.1,0,Math.PI*2);ctx.fillStyle="#e4f6ed55";ctx.fill();
   }
   terrainAtlas={key,c,scale:fit.scale,origin:p([0,0,0])};
  }finally{ctx=real;}
 }
 const atlas=terrainAtlas,origin=project([0,0,0]),r=scale/atlas.scale;
 drawOcean(ctx,project,W,H);
 ctx.drawImage(atlas.c,origin[0]-atlas.origin[0]*r,origin[1]-atlas.origin[1]*r,atlas.c.width*r,atlas.c.height*r);
}
function sprite(kind,side,armed,rot){
 // Rasterise the actual 3D geometry once at high resolution, then reuse it for panning and movement.
 const quantized=Math.round(rot/(Math.PI/12))*Math.PI/12,key=[kind,side,armed,angle,pitch,quantized].join(":");
 if(sprites.has(key))return sprites.get(key);
 const unit=192,p=K.projection(angle,pitch,unit,0,0),faces=K.transform(model(kind,side,armed),7.5,7.5,0,quantized).map(f=>{const points=f.points.map(p);return {p:points,depth:points.reduce((n,a)=>n+a[2],0)/points.length,fill:K.shade(f.color,f.points)};}).sort((a,b)=>a.depth-b.depth);
 const xs=faces.flatMap(f=>f.p.map(p=>p[0])),ys=faces.flatMap(f=>f.p.map(p=>p[1])),left=Math.floor(Math.min(...xs))-2,top=Math.floor(Math.min(...ys))-2,w=Math.ceil(Math.max(...xs))-left+2,h=Math.ceil(Math.max(...ys))-top+2;
 const c=makeCanvas(w,h),g=c.getContext("2d");g.translate(-left,-top);
 for(const f of faces){g.beginPath();f.p.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fillStyle=f.fill;g.fill();}
 const pixels=g.getImageData(0,0,w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(pixels.data[i+3]===0)continue;const r=pixels.data[i],gr=pixels.data[i+1],b=pixels.data[i+2];const strength=Math.max(r,gr,b)-Math.min(r,gr,b)>45?2:12;const grain=(randomAt(x,y,17)-.5)*strength+Math.sin(x*.45+y*.22)*1.8;for(let j=0;j<3;j++)pixels.data[i+j]=Math.max(0,Math.min(255,pixels.data[i+j]+grain));}g.putImageData(pixels,0,0);const result={c,left,top,w,h,unit,alpha:pixels.data};if(sprites.size>=64)sprites.delete(sprites.keys().next().value);sprites.set(key,result);return result;
}
function spriteHit(f,x,y){if(f.art)return K.artHit(f,x,y,artAlpha,artImage.naturalWidth,artImage.naturalHeight);if(!f.sprite)return K.hit(f.p,x,y);const u=Math.floor((x-f.left)/f.r),v=Math.floor((y-f.top)/f.r);return u>=0&&v>=0&&u<f.sprite.w&&v<f.sprite.h&&f.sprite.alpha[(v*f.sprite.w+u)*4+3]>64;}

function paintForestOutline(f,col,scale){
 let edges,w,h;
 if(f.art&&artImage&&artAlpha){
  const key=f.uv.flat().join(",");
  if(!artContours.has(key))artContours.set(key,K.alphaContour(artAlpha,artImage.naturalWidth,artImage.naturalHeight,f.uv));
  edges=artContours.get(key);w=f.w;h=f.h;
 }else if(f.sprite){
  const sp=f.sprite;if(!sp.contour)sp.contour=K.alphaContour(sp.alpha,sp.w,sp.h,[[0,1],[1,1],[1,0],[0,0]]);
  edges=sp.contour;w=sp.w*f.r;h=sp.h*f.r;
 }
 if(!edges?.length||w<=0||h<=0)return;
 ctx.save();ctx.beginPath();
 for(const [x,y,a,b] of edges){ctx.moveTo(f.left+x*w,f.top+y*h);ctx.lineTo(f.left+a*w,f.top+b*h);}
 ctx.lineJoin="round";ctx.lineCap="round";
 const width=Math.max(1.05,Math.min(2.4,scale*.042));
 ctx.strokeStyle="#102134a8";ctx.lineWidth=width+1.6;ctx.stroke();
 ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();ctx.restore();
}

// GPU depth-tested scene. Existing canvas remains the input and tactical overlay.
function gpuScene(){
 const layer=document.createElement("canvas");layer.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;";
 const gl=layer.getContext("webgl",{alpha:true,antialias:true});if(!gl)return null;let lost=false;layer.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;schedule()});
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,"precision mediump float;attribute vec3 c;attribute vec3 world;attribute float material;uniform vec3 origin;uniform vec3 axisX;uniform vec3 axisY;uniform vec3 axisZ;varying vec3 col;varying vec3 pos;varying float mat;void main(){gl_Position=vec4(origin+axisX*world.x+axisY*world.y+axisZ*world.z,1.);col=c;pos=world;mat=material;}"));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,"precision mediump float;varying vec3 col;varying vec3 pos;varying float mat;uniform sampler2D groundTex;uniform sampler2D artTex;uniform sampler2D shadowTex;uniform float hasGround;float rnd(vec2 p){return fract(sin(mod(dot(p,vec2(12.71,31.17)),6.283))*4375.8545);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+vec2(1.,1.)),f.x),f.y);}void main(){if(mat>2.5){vec4 art=texture2D(artTex,col.xy);if(art.a<.45)discard;if(mat>4.5){float grey=dot(art.rgb,vec3(.299,.587,.114));art.rgb=mix(vec3(grey),art.rgb,.12);}else if(mat>3.5&&art.b>art.r*1.10&&art.b>art.g*1.04)art.rgb=vec3(art.b*1.22,art.g*.62,art.r*.52);gl_FragColor=vec4(art.rgb*col.z,1.);return;}vec3 c=col;float n=noise(pos.xy*8.+pos.z*2.);float grain=noise(pos.xy*43.+pos.z*13.);if(mat>0.5&&mat<1.5){vec3 tex=texture2D(groundTex,(pos.xy+2.5)/20.).rgb;c=mix(c,tex*(.65+.65*max(max(col.r,col.g),col.b)),hasGround*.84);float fleck=noise(pos.xy*65.);c*=.91+.25*n+.15*grain+.07*fleck;c+=vec3(.052,.042,.008);}else if(mat>1.5&&mat<2.5){float vein=noise(vec2(pos.x*8.+pos.y*3.,pos.z*11.));float layers=noise(vec2(pos.x*3.+pos.y*3.,pos.z*28.));c*=.86+.33*vein+.22*grain+.21*layers;c+=vec3(.055,.045,.025);c+=vec3(.025,.013,0.)*vein;}else{c*=.92+.11*n+.08*grain;}if(mat>.5&&mat<2.5){float occ=texture2D(shadowTex,(pos.xy+2.5)/20.).r;c*=mix(vec3(1.),vec3(.34,.44,.53),occ*.92);}gl_FragColor=vec4(c,1.);}"));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 const water=document.createElement("canvas");water.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;";const waterCtx=water.getContext("2d");canvas.parentElement.insertBefore(water,canvas);const buffer=gl.createBuffer(),staticBuffer=gl.createBuffer(),tex=gl.createTexture(),artGpuTex=gl.createTexture(),shadowTex=gl.createTexture();let loadedArt=false,staticShadows=new Uint8Array(K.shadowSize*K.shadowSize),shadowKey="",shadowUploaded=false;let loadedTerrain=null,staticCount=0,waterKey="",staticPitch=null;gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);canvas.parentElement.insertBefore(layer,canvas);canvas.style.position="relative";canvas.style.zIndex="1";canvas.style.background="transparent";
 function render(s,project,W,H,ratio,selected,options,poseFor){
 water.hidden=false;if(water.width!==Math.round(W*ratio)||water.height!==Math.round(H*ratio)){water.width=Math.round(W*ratio);water.height=Math.round(H*ratio);}const nextWaterKey=[W,H,ratio,!!seaImage,...project([0,0,0]),...project([1,1,0])].join(":");if(waterKey!==nextWaterKey){waterKey=nextWaterKey;waterCtx.setTransform(ratio,0,0,ratio,0,0);drawOcean(waterCtx,project,W,H);}layer.hidden=false;if(layer.width!==Math.round(W*ratio)||layer.height!==Math.round(H*ratio)){layer.width=Math.round(W*ratio);layer.height=Math.round(H*ratio);}gl.viewport(0,0,layer.width,layer.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);
 if(worldImage&&loadedTerrain!==worldImage){gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,worldImage);loadedTerrain=worldImage;}
 const clip=p=>{const q=project(p);return [q[0]*2/W-1,1-q[1]*2/H,-q[2]/100]};const o=clip([0,0,0]);gl.uniform3fv(gl.getUniformLocation(program,"origin"),o);for(const [name,point] of [["axisX",[1,0,0]],["axisY",[0,1,0]],["axisZ",[0,0,1]]])gl.uniform3fv(gl.getUniformLocation(program,name),clip(point).map((v,i)=>v-o[i]));
 if(artImage&&!loadedArt){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,artGpuTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,artImage);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0);loadedArt=true;}gl.uniform1i(gl.getUniformLocation(program,"groundTex"),0);gl.uniform1i(gl.getUniformLocation(program,"artTex"),1);gl.uniform1i(gl.getUniformLocation(program,"shadowTex"),2);gl.uniform1f(gl.getUniformLocation(program,"hasGround"),loadedTerrain?1:0);
 const faces=[];let bakingShadows=false;const add=(points,color,material=0)=>faces.push({points,color,material});
 function art(id,x,y,z,h,bright=1,flip=false,widthScale=1,neutral=false){const f=K.artFace(id,x,y,z,h,pitch,bright,flip,widthScale,neutral);faces.push(f);if(bakingShadows)K.splatShadow(staticShadows,x,y,h,Math.max(.18,h*K.artBoxes[id===12?11:id][4]*Math.cos(pitch)*widthScale),id===0||id===1?.85:.65);}

 const height=reliefHeight;
 const zAt=(x,y)=>E.land(Math.floor(x),Math.floor(y))?height(x,y):0;
 function pack(list){const data=[];for(const f of list){const color=K.shade(f.color,f.points).match(/\d+/g).map(Number).map(v=>v/255);for(let i=1;i<f.points.length-1;i++)for(const j of [0,i,i+1])data.push(...(f.uv?[...f.uv[j],f.bright]:color),...f.points[j],f.material||0);}return new Float32Array(data);}
 function draw(buf,count){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const [name,offset] of [["c",0],["world",12],["material",24]]){const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,name==="material"?1:3,gl.FLOAT,false,28,offset);}gl.drawArrays(gl.TRIANGLES,0,count);}
 // Static scenery is uploaded once. Only the moving game pieces update each frame.
 if(!staticCount||staticPitch!==pitch){
 staticPitch=pitch;staticShadows.fill(0);bakingShadows=true;shadowKey="";
 // Continuous coastline mesh: radial rings follow the original organic island outline.

 for(const island of E.islands){
 const outline=E.islandOutline(island),n=outline.length,levels=18;
 const at=(i,t)=>{const a=outline[(i+n)%n],x=island.cx+(a[0]-island.cx)*t,y=island.cy+(a[1]-island.cy)*t;return [x,y,height(x,y)];};
 for(let i=0;i<n;i++){const k=(i+1)%n,a=at(i,1),c=at(k,1),foot=p=>[island.cx+(p[0]-island.cx)*1.025,island.cy+(p[1]-island.cy)*1.025,-.025];const f=foot(a),g=foot(c),middle=(p,q,seed)=>[p[0]+(q[0]-p[0])*.42+(randomAt(seed,island.cy,51)-.5)*.12,p[1]+(q[1]-p[1])*.42+(randomAt(seed,island.cx,61)-.5)*.12,q[2]*.49];const m=middle(f,a,i),r=middle(g,c,k),shade=randomAt(Math.floor(i/4),island.cx,103);add([f,g,r,m],shade>.55?"#625e54":"#776e5f",2);add([m,r,c,a],shade>.55?"#969184":"#b0a18a",2);
 // Broken cliff clusters and lower skerries, with quiet gaps between outcrops.
 const zone=.55+.24*Math.sin(i*.13+island.cx)+.17*Math.sin(i*.31+island.cy),t=randomAt(i,island.cy,31);
 if(i%4===0&&t<zone){const dx=a[0]-island.cx,dy=a[1]-island.cy,l=Math.hypot(dx,dy)||1,u=randomAt(i,island.cx,32),h=.44+u*.58+zone*.30;
  art(t>.40?3:2,a[0]+dx/l*(.04+u*.11),a[1]+dy/l*(.04+u*.11),-.028,h,.88+u*.14,u>.5,.83+u*.37);
  if(zone>.64&&u>.55){const j=outline[(i+2)%n],off=.06+u*.10;art(2,j[0]+dx/l*off,j[1]+dy/l*off,-.055,.25+u*.27,.81+u*.13,u<.75);}
 }
 for(let l=0;l<levels;l++){const p=at(i,l/levels),q=at(i,(l+1)/levels),u=at(k,(l+1)/levels),v=at(k,l/levels);const x=(p[0]+u[0])/2,y=(p[1]+u[1])/2,river=island.central&&Math.abs(x-7.5-.48*Math.sin(y*1.7))<.13;const col=river?"#39889d":"#657b39";add([p,q,u],col,river?0:1);if(l)add([p,u,v],col,river?0:1);}
 }
 }
 for(let y=0;y<15;y++)for(let x=0;x<15;x++){
 if(!E.land(x,y))continue;
 if(E.forest(x,y)){for(let i=0;i<4+Math.floor(randomAt(x,y,53)*2);i++){const tx=x+.12+randomAt(x,y,i*3)*.74,ty=y+.12+randomAt(x,y,i*3+1)*.74,z=height(tx,ty),h=(y>3&&y<11?1.0:.68)+randomAt(x,y,i*3+2)*.82;art(i===1&&randomAt(x,y,i)>.66?1:0,tx,ty,z,h,.83+randomAt(tx,ty,33)*.19,i%2===1,.85+randomAt(tx,ty,73)*.27);}}
 else {for(let i=0;i<15;i++){const a=x+randomAt(x,y,i+90),b=y+randomAt(x,y,i+140),z=height(a,b);add([[a-.018,b,z],[a+.018,b,z],[a+.035,b+.025,z+.09]],"#78934b");}
 if(randomAt(x,y,8)>.74)art(2,x+.17,y+.19,height(x+.17,y+.19),.30+randomAt(x,y,8)*.22,.92);}

 }
 // Scenery on vacant edge corners only, and several rocky outcrops on the side islands.
 for(const [x,y] of [[4.25,.25],[9.65,.24],[4.2,14.45],[9.7,14.5],[8.95,5.1]])art(6,x,y,height(x,y),1.26,.98);
 for(const [x,y,id] of [[3.1,2.5,5],[11.3,12.0,4],[5.3,6.0,4],[9.0,9.0,4]])art(id,x,y,height(x,y),1.28,.94);
 for(const [x,y] of [[7.5,3.2],[7.5,10.75]])art(7,x,y,.015,.85,.98);
 for(const island of E.islands){if(island.rx>2)continue;for(let i=0;i<23;i++){const x=island.cx+(randomAt(i,island.cx,21)-.5)*island.rx*.95,y=island.cy+(randomAt(i,island.cy,22)-.5)*island.ry*1.65;if(E.coastDistance(x,y,island)<.22)continue;const n=randomAt(i,island.cx,26);art(n>.45?0:3,x,y,height(x,y),.54+n*.82,.92,n>.5);}}
 const terrainData=pack(faces);staticCount=terrainData.length/7;gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,terrainData,gl.STATIC_DRAW);faces.length=0;bakingShadows=false;
 }
 const posed=s.pieces.map(p=>({p,pose:poseFor(p)})).filter(q=>q.pose);
 const key=posed.map(({p,pose})=>[p.id,pose.x.toFixed(3),pose.y.toFixed(3),pose.z.toFixed(3),pose.scale,p.vertical,p.side]).join("|");
 if(shadowKey!==key||!shadowUploaded){const shades=staticShadows.slice();for(const {p,pose} of posed){if(p.boat||E.isBoat(p)||!E.land(Math.floor(pose.x),Math.floor(pose.y)))continue;const a=K.artSpec(p,pose);K.splatShadow(shades,pose.x,pose.y,a.h,Math.max(.23,a.h*K.artBoxes[a.id===12?11:a.id][4]*Math.cos(pitch)*a.widthScale),.77);}
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,K.shadowSize,K.shadowSize,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,shades);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.activeTexture(gl.TEXTURE0);shadowUploaded=true;shadowKey=key;}
 draw(staticBuffer,staticCount);
 for(const {p,pose} of posed){const a=K.artSpec(p,pose);art(a.id,pose.x,pose.y,pose.z,a.h,a.bright,a.flip,a.widthScale,a.neutral);}

 for(const a of s.axes)if(!a.carrier){const occupied=E.at(s,a.x,a.y);for(const f of K.transform(model("axe",a.side,false),a.x+.5+(occupied?.28:0),a.y+.5+(occupied?.24:0),zAt(a.x+.5,a.y+.5)+.015,0,occupied?.43:.65))faces.push(f);}
 const data=pack(faces);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);draw(buffer,data.length/7);
 }
 return {render,layer,water,ready:()=>!!artImage&&!lost&&(!gl.isContextLost||!gl.isContextLost())};
}
let gpu=null;try{gpu=gpuScene()}catch(e){console.warn("WebGL fallback",e);}

function paint(){
 if(!snapshot||flat||!canvas.clientWidth)return;const {s,selected,options}=snapshot;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;const nextPitch=K.viewPitch(window.innerWidth||W,window.innerHeight||H);if(nextPitch!==pitch){pitch=nextPitch;panX=panY=0;terrainAtlas=null;groundCache=null;}gpuActive=!!gpu&&gpu.ready();if(gpu&&!gpuActive){gpu.layer.hidden=true;gpu.water.hidden=true;}const ratio=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);}ctx.setTransform(ratio,0,0,ratio,0,0);
 if(automaticZoom){const next=K.screenZoom(angle,pitch,W,H);if(Math.abs(next-zoom)>.0001){zoom=next;panX=0;panY=0;controls();}}
 const view=K.cameraView(angle,pitch,W,H,zoom,panX,panY),{scale,project}=view;panX=view.panX;panY=view.panY;
 const t=motion?Math.min(1,(performance.now()-motion.start)/motion.duration):1;const poseFor=p=>{const to=scenePose(s,p);if(motion&&t<1&&(motion.action.id===p.id||p.boat===motion.action.id)){const prev=E.get(motion.before,p.id);if(prev)return K.setPose(scenePose(motion.before,prev),to,t,E.isBoat(p)||!!p.boat);}return to;};
 if(gpuActive){try{gpu.render(s,project,W,H,ratio,selected,options,poseFor);ctx.clearRect(0,0,W,H);}catch(e){console.warn("3D fallback",e);gpu.layer.remove();gpu.water.remove();gpu=null;gpuActive=false;ctx.fillStyle="#17384b";ctx.fillRect(0,0,W,H);terrain(project,scale,W,H);}}else{ctx.fillStyle="#17384b";ctx.fillRect(0,0,W,H);terrain(project,scale,W,H);}
 const models=[],markers=[];
 const height=surfaceHeight;
 const push=(kind,side,armed,x,y,z,rot,sz,cell,depthOffset=0)=>{const sp=sprite(kind,side,armed,rot),p=project([x,y,z]),r=scale*sz/sp.unit,left=p[0]+sp.left*r,top=p[1]+sp.top*r;if(left>W||top>H||left+sp.w*r<0||top+sp.h*r<0)return;const f={sprite:sp,left,top,r,cell,depth:p[2]+depthOffset};models.push(f);return f;};
 const gkey=[W,H,angle,pitch,zoom,panX,panY].join(":");if(!groundCache||groundCache.key!==gkey)groundCache={key:gkey,ground:K.boardLayers(E.land,project).ground};const ground=gpuActive?groundCache.ground.map(f=>f.tag==="tile"&&f.cell?{...f,p:f.points.map(([x,y,z])=>project([x,y,surfaceHeight(f.cell.x,f.cell.y)+.004]))}:f):groundCache.ground;
 picks=[];targetHits=[];if(t>=1)motion=null;
 // Reuse the cached terrain and projected pick geometry; never redraw the landscape on each move.
 for(const f of ground)picks.push(f);
 const marks=options.filter(a=>a.type!=="rotate");const showMarks=!document.body.classList.contains("hide-highlights");
 for(let y=0;y<15;y++)for(let x=0;x<15;x++){
  const z=height(x,y)+.014,center=project([x+.5,y+.5,z]);if(center[0]<-scale||center[0]>W+scale||center[1]<-scale||center[1]>H+scale)continue;const q=E.at(s,x,y),isSelected=q&&q.id===selected,a=marks.find(o=>o.x===x&&o.y===y||o.type==="board"&&q?.id===o.target);
  const poly=[[x+.06,y+.06,z],[x+.94,y+.06,z],[x+.94,y+.94,z],[x+.06,y+.94,z]].map(project);
  if(isSelected||a&&(showMarks||a.pickup||a.claimed?.length))line(poly,isSelected?"#ffe68b44":"#f2ce5360",isSelected?"#ffe9a4":"#e6c46c",1.3);if(a){targetHits.push({x,y,poly,action:a});}
  if(a&&showMarks){const p=project([x+.5,y+.5,z+.02]);ctx.fillStyle=["axe","strike","betray","board"].includes(a.type)?"#f9a856":"#ffdf83";ctx.beginPath();ctx.ellipse(p[0],p[1],scale*.095,scale*.06,0,0,Math.PI*2);ctx.fill();}
  if(!document.body.classList.contains("hide-coordinates")&&(x===0||y===0)){const p=project([x+.10,y+.18,z+.03]);ctx.font=Math.max(7,scale*.22)+"px system-ui";ctx.fillStyle="#edf3eeaa";ctx.fillText(x===0?String(y+1):String.fromCharCode(65+x),p[0],p[1]);}
 }
 for(const p of s.pieces){
  const ship=E.isBoat(p),boat=p.boat?E.get(s,p.boat):null;let pose=poseFor(p);if(!pose)continue;
  const {x,y,z,angle:rot,scale:sz}=pose,armed=s.axes.some(a=>a.carrier===p.id);
  if(!gpuActive&&!boat){const shadow=project([x,y,height(p.x,p.y)+.015]);ctx.save();ctx.translate(shadow[0]+scale*.09,shadow[1]+scale*.07);ctx.scale(ship&&p.kind==="longship"?1.8:1,.55);const g=ctx.createRadialGradient(0,0,scale*.06,0,0,scale*.49);g.addColorStop(0,"#101a16a8");g.addColorStop(1,"#101a1600");ctx.fillStyle=g;ctx.fillRect(-scale*.5,-scale*.5,scale,scale);ctx.restore();}
  const cell={x:boat?boat.x:p.x,y:boat?boat.y:p.y};
  if(gpuActive){const a=K.artSpec(p,pose),f=K.artScreen(K.artFace(a.id,x,y,z,a.h,pitch,a.bright,a.flip,a.widthScale,a.neutral),project);const m={...f,art:true,cell,depth:project([x,y,z])[2]+(boat?.04:0),piece:p};models.push(m);if(!boat)markers.push({p,pose,cell,armed,screen:m});}
  else {const m=push(p.kind,p.side,armed,x,y,z,rot,sz,cell,boat?.04:0);if(m)m.piece=p;}
 }
 for(const a of s.axes)if(!a.carrier){const occupied=E.at(s,a.x,a.y);push("axe",a.side,false,a.x+.5+(occupied?.28:0),a.y+.5+(occupied?.24:0),height(a.x,a.y)+.015,0,occupied?.43:.65,{x:a.x,y:a.y});}
 models.sort((a,b)=>a.depth-b.depth);
 for(const f of models){if(!gpuActive&&f.sprite)ctx.drawImage(f.sprite.c,f.left,f.top,f.sprite.w*f.r,f.sprite.h*f.r);picks.push(f);}
 // Outline forest units after the depth-tested scene and before role markers. The viewer-specific
 // concealment test is also enforced here so no hidden opponent can acquire an outline.
 for(const f of models)if(K.forestOutlineAllowed(E,s,f.piece))paintForestOutline(f,f.piece.side==="blue"?"#80d3ff":"#ff9b8b",scale);
 // Tactical ownership marks remain legible above the scene. Hidden enemies never reach this renderer.
 if(gpuActive)for(const {p,pose,cell,armed} of markers){
  const col=p.side==="blue"?"#99cbff":p.side==="red"?"#ffad94":"#e9e4d7",sel=p.id===selected,base=project([pose.x,pose.y,pose.z+.006]);
  if(E.isBoat(p)){const cells=E.cells(p);if(cells.length>1&&(sel||p.vertical)){for(const [x,y] of cells){const z=.008;line([[x+.08,y+.08,z],[x+.92,y+.08,z],[x+.92,y+.92,z],[x+.08,y+.92,z]].map(project),col+(sel?"27":"13"),col+(sel?"cc":"60"),Math.max(.6,scale*.019));}}}
  else {ctx.beginPath();ctx.ellipse(base[0],base[1],Math.max(3,scale*.21),Math.max(1.7,scale*.085),0,0,PI2);ctx.strokeStyle=sel?"#ffe1a0":col+"bb";ctx.lineWidth=sel?1.8:.85;ctx.stroke();}
  const letter=({jarl:"J",traitor:"V",accomplice:"K",dragon:"D",kingship:"KS"})[p.kind]||(p.kind==="longship"?(p.vertical?"↕":sel?"↔":""):"");
  const n=E.isBoat(p)?s.pieces.filter(q=>q.boat===p.id).length:0,tag=(letter||"")+(n?(letter?"·":"")+n:"")+(armed?"⚒":""),forest=E.forest(cell.x,cell.y);
  if(tag||forest||sel){const size=Math.max(8,Math.min(13,scale*.25)),px=base[0],py=base[1]+Math.max(2,scale*.055),text=tag||"•";ctx.font="600 "+size+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
   const w=Math.max(size*.92,ctx.measureText(text).width+5),h=size+2.4;
   if(!tag&&!sel){ctx.beginPath();ctx.arc(px,py,Math.max(2.2,scale*.072),0,PI2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle="#142334bd";ctx.lineWidth=.85;ctx.stroke();}
   else{ctx.beginPath();if(ctx.roundRect)ctx.roundRect(px-w/2,py-h/2,w,h,h/2);else ctx.rect(px-w/2,py-h/2,w,h);ctx.fillStyle="#142334c4";ctx.fill();ctx.strokeStyle=sel?"#ffe1a0":col+"a8";ctx.lineWidth=sel?1.1:.7;ctx.stroke();ctx.fillStyle=sel?"#ffe3a0":col;ctx.fillText(text,px,py+.2);}
   ctx.textAlign="start";ctx.textBaseline="alphabetic";const hw=Math.max(6,w/2),hh=Math.max(6,h/2);picks.push({p:[[px-hw,py-hh],[px+hw,py-hh],[px+hw,py+hh],[px-hw,py+hh]],cell});
  }
 }

 // Draw legal targets above meshes, so tall stone figures cannot hide the destination.
 for(const h of targetHits){const a=h.action,important=a.pickup||a.claimed?.length;if(!showMarks&&!important)continue;const p=project([h.x+.5,h.y+.5,height(h.x,h.y)+.035]);const r=Math.max(3,scale*.13);ctx.beginPath();ctx.arc(p[0],p[1],important?r*1.35:r,0,PI2);ctx.fillStyle=important?"#ffcd55":"#f9de8ad9";ctx.fill();ctx.strokeStyle="#372b16";ctx.lineWidth=1;ctx.stroke();if(important){ctx.fillStyle="#271d11";ctx.font="bold "+Math.max(9,scale*.33)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(a.pickup?"A":"!",p[0],p[1]);ctx.textAlign="start";ctx.textBaseline="alphabetic";}}
 if(!gpuActive)for(const p of s.pieces){if(!E.isBoat(p))continue;const n=s.pieces.filter(q=>q.boat===p.id).length;if(!n)continue;const a=project([p.x+.5,p.y+.5,.9]);ctx.fillStyle="#f2d89a";ctx.font="bold "+Math.max(10,scale*.33)+"px system-ui";ctx.fillText(String(n),a[0],a[1]);}
 if(motion)schedule();
 }
 function controls(){
  mode3d.setAttribute("aria-pressed",String(!flat));mode2d.setAttribute("aria-pressed",String(flat));
  zoomControls.hidden=flat;plus.disabled=zoom>=4;minus.disabled=zoom<=1;
  zoomLabel.textContent=Math.round(zoom*100)+" %";canvas.classList.toggle("zoomed",zoom>1);
 }
 function sizeFlat(center=false){if(!flat||!flatViewport.clientWidth||!flatViewport.clientHeight)return;const w=flatViewport.clientWidth,h=flatViewport.clientHeight,side=Math.max(w,h);board.style.width=side+"px";board.style.height=side+"px";if(center){flatViewport.scrollLeft=Math.max(0,(side-w)/2);flatViewport.scrollTop=Math.max(0,(side-h)/2);}}
 function setMode(twoD){
  flat=twoD;motion=null;if(gpu){gpu.layer.hidden=flat||!gpu.ready();gpu.water.hidden=flat||!gpu.ready();}canvas.hidden=flat;flatViewport.hidden=!flat;board.classList.toggle("flat-board-hidden",!flat);if(flat)sizeFlat(true);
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
   const screen=view.project([target.x+.5,target.y+.5,surfaceHeight(target.x,target.y)]);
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
 canvas.addEventListener("contextmenu",ev=>{ev.preventDefault();if(!flat&&ev.button===2)pick(point(ev),true)});
 canvas.addEventListener("pointerup",ev=>finishPointer(ev));canvas.addEventListener("pointercancel",ev=>finishPointer(ev,true));canvas.addEventListener("lostpointercapture",ev=>finishPointer(ev,true));
 canvas.addEventListener("wheel",ev=>{if(flat)return;ev.preventDefault();const p=point(ev);setZoom(zoom*Math.exp(-ev.deltaY*.004),p.x,p.y)},{passive:false});
 mode3d.onclick=()=>setMode(false);mode2d.onclick=()=>setMode(true);plus.onclick=()=>stepZoom(1);minus.onclick=()=>stepZoom(-1);
 setMode(false);
 globalThis.AxtBoard3D={update(s,selected,options,transition){if(transition&&["move","sail","board","disembark","rotate"].includes(transition.action.type)&&!flat&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){motion={...transition,start:performance.now(),duration:330};}else motion=null;snapshot={s,selected,options};schedule()},refresh(){sizeFlat();schedule()}};
 const resize=()=>{sizeFlat();schedule()};if(typeof ResizeObserver!=="undefined")new ResizeObserver(resize).observe(boardViewport);window.addEventListener("resize",resize);
})();}
