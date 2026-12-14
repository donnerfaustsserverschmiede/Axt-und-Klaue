const test=require("node:test"),assert=require("node:assert/strict"),K=require("../public/board3d.js");
test("all stone models contain finite 3D geometry",()=>{for(const kind of ["jarl","warrior","traitor","accomplice","dragon","longship","kingship","axe"]){const m=K.model(kind,"blue");assert.ok(m.length>10);for(const f of m){assert.ok(f.points.length>=3);assert.ok(f.points.every(p=>p.length===3&&p.every(Number.isFinite)))}}});
test("team colors only on clothing, shields, helmets and special ownership markers",()=>{for(const kind of ["jarl","warrior","traitor","accomplice","dragon","longship","kingship","axe"]){const a=K.model(kind,"blue"),b=K.model(kind,"red"),c=K.model(kind,"neutral");assert.equal(a.length,b.length);assert.equal(a.length,c.length);for(let i=0;i<a.length;i++){if(a[i].color!==b[i].color||a[i].color!==c[i].color)assert.ok(["shirt","helmet","shield","ownership"].includes(a[i].tag));}}});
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
