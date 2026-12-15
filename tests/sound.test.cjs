const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),S=require("../public/sound.js");
test("fallback friction is continuous, short and fades without a terminal clack",()=>{
 for(const seed of [19,53,91]){
  const a=S.sample(44100,seed);assert.equal(a.length,Math.ceil(44100*S.duration));assert.ok(a.every(Number.isFinite));
  const peak=Math.max(...a.map(Math.abs));assert.ok(peak>.5&&peak<=.561);
  const rms=(from,to)=>Math.sqrt(a.slice(Math.round(from*44100),Math.round(to*44100)).reduce((s,v)=>s+v*v,0)/Math.round((to-from)*44100));
  assert.ok(rms(.10,.18)>.01);assert.ok(rms(.315,.33)<rms(.10,.18)*.3);
  assert.ok(rms(.24,.28)<rms(.10,.18)*1.5);
 }
 assert.notDeepEqual(S.sample(44100,19),S.sample(44100,53));
});
test("only successful movement actions trigger the effect, shared by both views",()=>{
 for(const t of ["move","disembark"])assert.equal(S.isStoneMove(t),true);
 for(const t of ["sail","rotate","board","strike","betray","axe",undefined])assert.equal(S.isStoneMove(t),false);
 const a=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");assert.match(a,/s=E\.apply\(s,a\);[\s\S]*?AxtSound\?\.playMove\(a\);render\(\{before,action:a\}\)/);
 const h=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");assert.match(h,/<script src="sound.js"><\/script><script src="app.js">/);
});
