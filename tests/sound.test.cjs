const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),S=require("../public/sound.js");
test("stone foley is finite, short, normalised and has a landing transient",()=>{
 for(const seed of [19,53,91]){
  const a=S.sample(44100,seed);assert.equal(a.length,Math.ceil(44100*S.duration));assert.ok(a.every(Number.isFinite));
  const peak=Math.max(...a.map(Math.abs));assert.ok(peak>.6&&peak<=.721);
  const rms=(from,to)=>Math.sqrt(a.slice(Math.round(from*44100),Math.round(to*44100)).reduce((s,v)=>s+v*v,0)/Math.round((to-from)*44100));
  assert.ok(rms(.30,.34)>rms(.26,.29));assert.ok(rms(.08,.15)>.003);assert.ok(rms(.44,.46)<.005);
 }
 assert.notDeepEqual(S.sample(44100,19),S.sample(44100,53));
});
test("only successful movement actions trigger the effect, shared by both views",()=>{
 for(const t of ["move","disembark"])assert.equal(S.isStoneMove(t),true);
 for(const t of ["sail","rotate","board","strike","betray","axe",undefined])assert.equal(S.isStoneMove(t),false);
 const a=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");assert.match(a,/s=E\.apply\(s,a\);[\s\S]*?AxtSound\?\.playMove\(a\);render\(\{before,action:a\}\)/);
 const h=fs.readFileSync(path.join(__dirname,"../public/index.html"),"utf8");assert.match(h,/<script src="sound.js"><\/script><script src="app.js">/);
});
