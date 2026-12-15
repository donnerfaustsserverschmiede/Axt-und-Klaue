const test=require("node:test"),assert=require("node:assert/strict"),K=require("../public/board3d.js");
test("all stone models contain finite 3D geometry",()=>{for(const kind of ["jarl","warrior","traitor","accomplice","dragon","longship","kingship","axe"]){const m=K.model(kind,"blue");assert.ok(m.length>10);for(const f of m){assert.ok(f.points.length>=3);assert.ok(f.points.every(p=>p.length===3&&p.every(Number.isFinite)))}}});
test("team colors only on ownership marks",()=>{for(const kind of ["jarl","warrior","traitor","accomplice","dragon","longship","kingship","axe"]){const a=K.model(kind,"blue"),b=K.model(kind,"red"),c=K.model(kind,"neutral");assert.equal(a.length,b.length);assert.equal(a.length,c.length);for(let i=0;i<a.length;i++){if(a[i].color!==b[i].color||a[i].color!==c[i].color)assert.ok(a[i].tag==="ownership");}}});
test("projection rotates and preserves finite positions",()=>{for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){const p=K.projection(angle,Math.PI/3,20,200,200);assert.ok(p([1,1,1]).every(Number.isFinite));assert.notDeepEqual(p([1,1,1]),p([1,1,0]));}});
test("picking recognizes projected polygons",()=>{assert.equal(K.hit([[0,0],[10,0],[10,10],[0,10]],5,5),true);assert.equal(K.hit([[0,0],[10,0],[10,10],[0,10]],11,5),false)});

const E=require("../public/engine.js");
test("all 225 tile centers stay visible above the base in every camera view",()=>{
 for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2])for(const pitch of [58,80].map(d=>d*Math.PI/180)){
  const {project}=K.fitProjection(angle,pitch,320,320),layers=K.boardLayers(E.land,project);
  assert.equal(layers.ground.filter(f=>f.tag==="tile").length,225);
  assert.ok(layers.frame.every(f=>f.tag==="frame"&&!f.cell));
  assert.ok(layers.ground.every(f=>f.tag!=="frame"&&f.cell));
  const draw=[...layers.frame,...layers.ground];
  for(let y=0;y<15;y++)for(let x=0;x<15;x++){
   const p=project([x+.5,y+.5,(E.land(x,y)?.23:0)+.004]);
   const top=draw.findLast(f=>K.hit(f.p,p[0],p[1]));
   assert.equal(top?.tag,"tile","tile hidden at "+x+","+y+" angle "+angle);
   assert.deepEqual(top.cell,{x,y});
  }
 }
});
test("camera fits the complete board and piece height on portrait and landscape screens",()=>{
 for(const [w,h] of [[280,280],[360,360],[720,400],[400,720]])for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2])for(const pitch of [58,80].map(d=>d*Math.PI/180)){
  const {project,scale}=K.fitProjection(angle,pitch,w,h);assert.ok(scale>0);
  for(const x of [-.275,15.275])for(const y of [-.275,15.275])for(const z of [-.35,1.65]){
   const [px,py]=project([x,y,z]);assert.ok(px>=0&&px<=w&&py>=0&&py<=h);
  }
 }
});

test("3D camera zoom is bounded and retains fitted view at 100 percent",()=>{
 const fit=K.fitProjection(0,Math.PI/3,360,360),full=K.cameraView(0,Math.PI/3,360,360,1,100,-100);assert.equal(full.panX,0);assert.equal(full.panY,0);assert.deepEqual(full.project([7,7,0]),fit.project([7,7,0]));const v=K.cameraView(0,Math.PI/3,360,360,9,99999,-99999);assert.equal(v.zoom,4);assert.equal(v.scale,fit.scale*4);assert.equal(v.panX,v.limitX);assert.equal(v.panY,-v.limitY);
});
test("zoom keeps the tapped world position under the same screen point",()=>{
 const before=K.cameraView(0,Math.PI/3,360,360,2,0,0),point=[8,8,0],screen=before.project(point),pan=K.zoomPan(0,0,2,3,360,360,screen[0],screen[1]),after=K.cameraView(0,Math.PI/3,360,360,3,...pan);const b=after.project(point);assert.ok(Math.abs(screen[0]-b[0])<1e-8);assert.ok(Math.abs(screen[1]-b[1])<1e-8);
});
test("embarked pieces have distinct world positions in horizontal and vertical ships",()=>{const s=E.initial(),ship=E.get(s,"blue-long");E.get(s,"blue-w0").boat=ship.id;E.get(s,"blue-w1").boat=ship.id;for(const vertical of [false,true]){ship.vertical=vertical;const crew=K.shipCrew(s,ship);assert.equal(crew.length,2);assert.ok(crew.every(c=>[c.x,c.y,c.z,c.scale].every(Number.isFinite)&&c.z>0&&c.scale>0));assert.notDeepEqual([crew[0].x,crew[0].y],[crew[1].x,crew[1].y]);assert.equal(vertical?crew[0].x:crew[0].y,vertical?crew[1].x:crew[1].y);}});
test("board has exactly two view switches and zoom buttons attached to the 3D view",()=>{const fs=require("node:fs"),html=fs.readFileSync(require("node:path").join(__dirname,"../public/index.html"),"utf8");const camera=html.match(/<div class="camera-controls"[^>]*>([\s\S]*?)<\/div>/)[1];assert.equal((camera.match(/<button/g)||[]).length,2);assert.match(camera,/id="view3d"/);assert.match(camera,/id="view2d"/);assert.doesNotMatch(html,/id="(?:rotateLeft|rotateRight|tiltView|viewMode)"/);assert.match(html,/id="zoomIn"/);assert.match(html,/id="zoomOut"/);});

test("ship dialog and both input modes share the disembark controller",()=>{const fs=require("node:fs"),path=require("node:path"),read=p=>fs.readFileSync(path.join(__dirname,"../public",p),"utf8");assert.match(read("index.html"),/id="shipDialog"/);assert.match(read("app.js"),/held=openShip\(x,y\)/);assert.match(read("app.js"),/selected=id;mode=false;render/);assert.match(read("board3d.js"),/AxtLocalGame\?\.openShip\(x,y\)/);});

test("larger stone models preserve finite geometry and larger height",()=>{for(const kind of ["jarl","warrior","dragon","longship","kingship","axe"]){const a=K.model(kind,"blue"),b=K.sizedMesh(a,kind);assert.ok(Math.max(...b.flatMap(f=>f.points.map(p=>p[2])))>Math.max(...a.flatMap(f=>f.points.map(p=>p[2]))));assert.ok(b.every(f=>f.points.every(p=>p.every(Number.isFinite))));}});
test("set animation raises the piece and lands exactly at destination",()=>{const a={x:1,y:2,z:.23,angle:0,scale:1},b={x:4,y:2,z:.23,angle:0,scale:1};assert.deepEqual(K.setPose(a,b,0),a);const m=K.setPose(a,b,.5);assert.equal(m.x,2.5);assert.ok(m.z>.6);const end=K.setPose(a,b,1);assert.ok(Math.abs(end.z-b.z)<1e-10);assert.equal(end.x,b.x);});
test("ship and land poses include larger models while retaining game cells",()=>{const s=E.initial(),p=E.get(s,"blue-w0");const pos=K.piecePose(s,p,E.land);assert.equal(pos.x,p.x+.5);assert.equal(pos.y,p.y+.5);p.boat="blue-long";p.x=null;p.y=null;assert.ok(K.piecePose(s,p,E.land).scale<1);});

test("portrait and landscape start with the full map at 100 percent",()=>{
 for(const [w,h] of [[360,310],[720,360],[400,400],[360,720]]){const z=K.screenZoom(0,K.cameraPitch,w,h);assert.equal(z,1);const full=K.cameraView(0,K.cameraPitch,w,h,z,100,-100);assert.equal(full.panX,0);assert.equal(full.panY,0);for(const x of [0,15])for(const y of [0,15])for(const z of [0,2.2]){const p=full.project([x,y,z]);assert.ok(p[0]>=0&&p[1]>=0&&p[0]<=w&&p[1]<=h);}}
});
test("abilities above board and contextual actions below board remain outside the playing area",()=>{
 const fs=require("node:fs"),path=require("node:path"),html=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8"),game=html.match(/<main id="gameScreen"[\s\S]*?<\/main>/)[0],menu=html.match(/<dialog id="matchMenu"[\s\S]*?<\/dialog>/)[0];
 for(const id of ["matchMenuOpen","board3d","flatViewport","abilityBar","betray","accompliceAbility","dragonAbility","actions","crew","specialMoves","selection","quickRules"])assert.match(game,new RegExp('id="'+id+'"'));
 assert.ok(game.indexOf('id="abilityBar"')<game.indexOf('id="boardViewport"'));assert.ok(game.indexOf('id="boardViewport"')<game.indexOf('id="actions"'));
 for(const id of ["log","home","resign","rules"])assert.match(menu,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(game,/id="(?:log|home|resign)"/);
});

test("tafl counters distinguish a crowned king and compact warrior, with only coloured base rings",()=>{
 for(const kind of ["warrior","jarl","traitor","accomplice"]){const red=K.model(kind,"red"),blue=K.model(kind,"blue");assert.ok(red.length<1400,"carved geometry is cached and bounded");assert.ok(red.some((f,i)=>f.color!==blue[i].color));for(let i=0;i<red.length;i++)if(red[i].color!==blue[i].color){assert.equal(red[i].tag,"ownership");assert.ok(red[i].points.every(p=>p[2]<=.09));}}
 assert.ok(K.pieceSize("jarl")[1]>K.pieceSize("warrior")[1]);assert.ok(K.model("jarl","blue").length!==K.model("warrior","blue").length);
});
test("terrain and piece rasters are cached, and AI has cooperative entry point",()=>{
 const fs=require("node:fs"),path=require("node:path"),read=p=>fs.readFileSync(path.join(__dirname,"../public",p),"utf8");assert.match(read("board3d.js"),/terrainAtlas\.key!==key/);assert.match(read("board3d.js"),/sprites\.has\(key\)/);assert.match(read("board3d.js"),/ctx\.drawImage\(f\.sprite\.c/);assert.match(read("app.js"),/await globalThis\.AxtAI\.chooseAsync/);
});

test("world atlas is drawn as a continuous stone relief, sea has no square grid",()=>{
 const fs=require("node:fs"),path=require("node:path"),code=fs.readFileSync(path.join(__dirname,"../public/board3d.js"),"utf8");assert.match(code,/drawImage\(worldImage,-2\.5,-2\.5,20,20\)/);assert.match(code,/terrain-islands\.webp/);assert.match(code,/terrain-sea\.png/);assert.doesNotMatch(code,/terrain-water\.jpg/);assert.doesNotMatch(code,/function texturedSurface/);
});

test("coastlines are drawn independently of land tile outlines",()=>{const fs=require("node:fs"),path=require("node:path"),code=fs.readFileSync(path.join(__dirname,"../public/board3d.js"),"utf8");assert.match(code,/E\.islandOutline\(island\)/);assert.match(code,/ctx\.clip\(\)/);});

test("compact portrait viewport fits all 225 cell centres, manual zoom permits panning",()=>{for(const w of [320,360,393,440]){const h=Math.round(w*.86),pitch=K.cameraPitch,z=K.screenZoom(0,pitch,w,h),v=K.cameraView(0,pitch,w,h,z,0,0),top=v.project([7.5,0,1.7]),bottom=v.project([7.5,15,0]);assert.ok(bottom[1]-top[1]>h*.8);for(let y=0;y<15;y++)for(let x=0;x<15;x++){const q=v.project([x+.5,y+.5,.4]);assert.ok(q[0]>=0&&q[0]<=w&&q[1]>=0&&q[1]<=h);}assert.ok(K.cameraView(0,pitch,w,h,2,0,0).limitX>0);}});
test("3D camera stays at 45 degrees in both orientations",()=>{assert.equal(K.cameraPitch,Math.PI/4);const code=require("node:fs").readFileSync(require("node:path").join(__dirname,"../public/board3d.js"),"utf8");assert.match(code,/pitch=K\.cameraPitch/);assert.doesNotMatch(code,/pitch=\(H>W/);});
test("live 3D ocean uses actual coast outlines and caches static scenery",()=>{
 const code=require("node:fs").readFileSync(require("node:path").join(__dirname,"../public/board3d.js"),"utf8");
 assert.match(code,/function drawOcean/);assert.match(code,/shore\(offset/);assert.match(code,/gl\.STATIC_DRAW/);assert.match(code,/draw\(staticBuffer,staticCount\)/);assert.match(code,/function scenePose/);assert.match(code,/gpu\.render\(s,project,W,H,ratio,selected,options,poseFor\)/);
});

test("Nordic atlas quads share their projected alpha-aware hit geometry and preserve team/role variations",()=>{
 for(const [w,h] of [[393,800],[1024,600]]){
  const pitch=K.viewPitch(w,h),view=K.cameraView(0,pitch,w,h,1,0,0);
  assert.ok(pitch>0&&pitch<=Math.PI/4);
  for(const kind of ["warrior","jarl","traitor","accomplice","dragon","longship","kingship"])for(const side of ["blue","red","neutral"]){
   const pose={x:7.5,y:7.5,z:.4,scale:1},spec=K.artSpec({kind,side},pose),f=K.artFace(spec.id,pose.x,pose.y,pose.z,spec.h,pitch,spec.bright,spec.flip,spec.widthScale,spec.neutral),q=K.artScreen(f,view.project);
   assert.ok(f.points.flat().every(Number.isFinite));assert.ok(q.w>0&&q.h>0);
   assert.ok(K.artHit(q,q.left+q.w/2,q.top+q.h/2,null,1200,900));assert.ok(!K.artHit(q,q.left-1,q.top,null,1200,900));
   assert.equal(f.material===5,side==="neutral");
   assert.ok(!K.artHit(q,q.left+q.w/2,q.top+q.h/2,new Uint8ClampedArray(16),2,2));
  }
  const long=K.artSpec({kind:"longship",side:"blue",vertical:false},{scale:1}),rot=K.artSpec({kind:"longship",side:"blue",vertical:true},{scale:1});assert.ok(rot.widthScale<long.widthScale);
 }
 assert.ok(K.viewPitch(800,393)<K.viewPitch(393,800));
});
test("Nordic texture is included, fallback stays available and actual game cell identities remain in the overlay",()=>{
 const fs=require("node:fs"),path=require("node:path"),root=path.join(__dirname,"../public"),code=fs.readFileSync(path.join(root,"board3d.js"),"utf8"),atlas=fs.readFileSync(path.join(root,"nordic-atlas.webp"));assert.equal(atlas.subarray(8,12).toString(),"WEBP");assert.ok(atlas.length<600000);assert.match(code,/ready:\(\)=>!!artImage/);assert.match(code,/K\.artHit\(f,x,y,artAlpha/);assert.match(code,/E\.cells\(p\)/);assert.match(code,/gpuActive=!!gpu&&gpu\.ready\(\)/);assert.match(code,/artLoad\.onerror/);assert.match(code,/gl\.TEXTURE1/);assert.match(code,/staticPitch!==pitch/);
});
test("soft directional shadows stay bounded, local and deterministic",()=>{
 const n=K.shadowSize,a=new Uint8Array(n*n),b=new Uint8Array(n*n),get=(x,y)=>a[Math.floor((y+2.5)*n/20)*n+Math.floor((x+2.5)*n/20)];
 K.splatShadow(a,7.5,7.5,1.5,.9);K.splatShadow(b,7.5,7.5,1.5,.9);
 assert.deepEqual(a,b);assert.ok(get(7.85,7.85)>get(7.15,7.15));assert.equal(get(1,1),0);
 for(let i=0;i<20;i++)K.splatShadow(a,7.5,7.5,1.5,.9);
 assert.ok(a.every(v=>v<=235));const snapshot=a.slice();K.splatShadow(a,NaN,7,1,1);assert.deepEqual(a,snapshot);
});
test("own-unit roster selects and cycles without changing game state or allowing an opponent's selection",()=>{
 const fs=require("node:fs"),path=require("node:path"),app=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8"),src=app.slice(app.indexOf("function renderRoster("),app.indexOf("function render(transition=null)"));
 const element=()=>({children:[],attrs:{},append(...nodes){this.children.push(...nodes)},replaceChildren(){this.children=[]},setAttribute(k,v){this.attrs[k]=v}}),nodes={rosterUnits:element(),rosterTitle:element(),rosterCount:element()},document={createElement:element},s=E.initial(),before=JSON.stringify(s);
 let renders=0;
 const api=new Function("E","$","s","gameMode","aiTurn","render","document","let selected=null,mode=false;"+src+";return {renderRoster,selected:()=>selected};")(E,id=>nodes[id],s,"local",()=>false,()=>renders++,document);
 const own=s.pieces.filter(q=>q.side===s.turn),warriors=own.filter(q=>q.kind==="warrior");
 assert.ok(warriors.length>=2);api.renderRoster(s.turn);assert.equal(nodes.rosterCount.textContent,own.length+" im Spiel");
 const warrior=()=>nodes.rosterUnits.children.find(b=>b.children[0].textContent===E.names.warrior);
 warrior().onclick();assert.equal(api.selected(),warriors[0].id);api.renderRoster(s.turn);assert.equal(warrior().attrs["aria-pressed"],"true");warrior().onclick();assert.equal(api.selected(),warriors[1].id);
 api.renderRoster(s.turn==="blue"?"red":"blue");assert.ok(nodes.rosterUnits.children.every(b=>b.disabled));warrior().onclick();assert.equal(api.selected(),warriors[1].id);assert.equal(renders,2);assert.equal(JSON.stringify(s),before);
});
test("Jarl uses unique human sprites, not the static watchtower or regular warrior",()=>{
 const blue=K.artSpec({kind:"jarl",side:"blue"},{scale:1}),red=K.artSpec({kind:"jarl",side:"red"},{scale:1}),warrior=K.artSpec({kind:"warrior",side:"blue"},{scale:1});
 assert.equal(blue.id,13);assert.equal(red.id,14);assert.ok(blue.h>warrior.h);assert.ok(blue.h<2);assert.notEqual(blue.id,warrior.id);
 for(const id of [13,14]){const [u,v,U,V,aspect]=K.artBoxes[id];assert.ok(u>=0&&U<=1&&v>.75&&V<=1&&U>u&&V>v&&aspect>.4&&aspect<1.1);}
 assert.ok(K.artBoxes[4][3]<.75&&K.artBoxes[5][3]<.75);
});
test("forest contour follows only opaque pixels of the sprite and mirrors with the atlas UV",()=>{
 const alpha=new Uint8ClampedArray(16*16*4);
 for(let y=3;y<12;y++)for(let x=2;x<7;x++)alpha[(y*16+x)*4+3]=255;
 const uv=[[0,1],[1,1],[1,0],[0,0]],mirror=[[1,1],[0,1],[0,0],[1,0]],edges=K.alphaContour(alpha,16,16,uv,32),flipped=K.alphaContour(alpha,16,16,mirror,32);
 assert.ok(edges.length>0);assert.equal(edges.length,flipped.length);assert.equal(Math.min(...edges.flatMap(e=>[e[0],e[2]])),2/16);assert.equal(Math.max(...flipped.flatMap(e=>[e[0],e[2]])),14/16);
 assert.deepEqual(K.alphaContour(new Uint8ClampedArray(16*16*4),16,16,uv),[]);assert.deepEqual(K.alphaContour(null,16,16,uv),[]);
});
test("forest contours respect the actual viewer and never reveal hidden units or passengers",()=>{
 const s=E.initial(),blue=s.pieces.find(p=>p.side==="blue"&&p.kind==="warrior"&&E.forest(p.x,p.y)),red=s.pieces.find(p=>p.side==="red"&&p.kind==="warrior"&&E.forest(p.x,p.y));
 assert.ok(blue&&red);s.viewer="blue";s.turn="red";assert.ok(K.forestOutlineAllowed(E,s,blue));assert.equal(K.forestOutlineAllowed(E,s,red),false);
 s.viewer="red";assert.equal(K.forestOutlineAllowed(E,s,blue),false);assert.ok(K.forestOutlineAllowed(E,s,red));
 assert.equal(K.forestOutlineAllowed(E,s,{...red,boat:"red-long"}),false);
 s.viewer="blue";s.pieces.push({id:"scout",kind:"warrior",side:"blue",x:red.x+1,y:red.y});assert.equal(E.concealed(s,red,"blue"),false);assert.ok(K.forestOutlineAllowed(E,s,red));
});
