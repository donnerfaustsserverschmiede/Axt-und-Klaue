const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),E=require("../public/engine.js"),T=require("../public/tutorial-rules.js");
const proof=()=>({version:T.VERSION,tour:T.tour.length,moves:T.lessons.map(T.actionFor)});
test("scripted real-engine tutorial guarantees victory, teaches legal axe pickup, enclosure, sailing, dragon and betrayal",()=>{
 let s=T.initial();const moves=proof().moves;
 for(const [i,a] of moves.entries()){
  assert.equal(s.turn,"blue");const result=T.advance(s,i,a);
  if(i===0)assert.equal(result.blue.axes[0].carrier,"axe");
  if(i===1)assert.equal(E.get(result.blue,"enemy"),undefined);
  if(i===2)assert.equal(E.get(result.blue,"ship").x,5);
  if(i===3){assert.equal(E.get(result.blue,"enemyship"),undefined);assert.equal(result.blue.dragonAttacks.blue,2);}
  if(i===4){assert.equal(E.get(result.blue,"traitor"),undefined);assert.equal(E.get(result.blue,"rew").side,"blue");}
  if(i<6)assert.equal(result.state.turn,"blue");else assert.equal(result.state.winner,"blue");
  s=result.state;
 }
 assert.equal(T.validateProof(proof()),true);assert.equal(s.number,14);
});
test("wrong, missing, reordered or extra moves do not unlock tutorial; saved partial exercises replay unchanged",()=>{
 let p=proof();assert.equal(T.validateProof({...p,tour:0}),false);assert.equal(T.validateProof({...p,moves:p.moves.slice(0,-1)}),false);assert.equal(T.validateProof({...p,moves:[p.moves[1],...p.moves.slice(1)]}),false);assert.equal(T.validateProof({...p,moves:[...p.moves,p.moves[0]]}),false);
 assert.throws(()=>T.advance(T.initial(),0,{...p.moves[0],x:6}));for(let i=0;i<7;i++){const raw={tour:T.tour.length,moves:p.moves.slice(0,i)},saved=T.progress(raw);assert.deepEqual(saved,raw);assert.deepEqual(T.replay(saved.moves),T.replay(raw.moves));}
 assert.deepEqual(T.progress({tour:999,moves:[{}]}),{tour:T.tour.length,moves:[]});
});
test("tutorial UI is bundled, unlock is server-confirmed, real online presence and chat reading remain independent",()=>{
 const read=p=>fs.readFileSync(p,"utf8"),html=read("public/index.html"),menu=read("public/menu.js"),worker=read("server/worker.js"),sw=require("../public/pc-sw.js");
 for(const name of ["tutorial-rules.js","tutorial-view.js"]){assert.ok(html.includes('src="'+name+'"'));assert.ok(sw.ASSETS.has("/"+name));assert.ok(read("scripts/build-content.py").includes('"'+name+'"'));}
 assert.match(menu,/function showTutorialLock/);assert.match(menu,/canWrite:tutorialDone/);assert.match(menu,/reportGamePresence\(\)/);assert.match(menu,/result.tutorialVersion!==proof.version/);assert.match(worker,/Tutorial.validateProof/);assert.match(worker,/TUTORIAL_REQUIRED/);
});
test("tutorial UI drives actual menu callbacks, persists each step, accepts only the highlighted exercise and supports pause/resume",async t=>{
 const V=require("../public/tutorial-view.js");t.mock.method(globalThis,"setTimeout",(f)=>{f();return 1;});t.mock.method(globalThis,"clearTimeout",()=>{});const old=globalThis.requestAnimationFrame;globalThis.requestAnimationFrame=f=>f();t.after(()=>{globalThis.requestAnimationFrame=old});
 function n(tag){return {tag,children:[],textContent:"",hidden:false,className:"",style:{},classList:{add(){},remove(){}},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},setAttribute(){},contains(x){return this===x||this.children.some(c=>c.contains(x))},scrollIntoView(){},all(){return this.children.flatMap(x=>[x,...x.all()])}};}
 const guide=n("section"),practice=n("section"),menu=n("section"),target=n("button"),body=n("body"),doc={body,createElement:n,getElementById:id=>({tutorialGuide:guide,tutorialPractice:practice,mainMenu:menu}[id]),querySelector:()=>target,addEventListener(){},removeEventListener(){}};
 let saved=null,opened=[],paused=false,completed=null;const options={document:doc,openPanel:p=>opened.push(p),showMenu(){menu.hidden=false;},showPractice(){menu.hidden=true;},pause(){paused=true;},saveProgress:p=>saved=p,complete:async p=>{completed=p;}};
 const primary=host=>host.all().find(x=>x.tag==="button"&&x.className==="tutorial-primary");
 const view=V.mount(options);for(const step of T.tour){assert.ok(primary(guide));primary(guide).onclick();assert.equal(opened.at(-1),step.panel);primary(guide).onclick();}
 assert.equal(saved.tour,T.tour.length);assert.equal(practice.hidden,false);
 const wrong=practice.all().find(x=>x.className.startsWith("tutorial-cell")&&!x.className.includes("tutorial-cell-target"));wrong.onclick();assert.equal(saved.moves.length,0);
 primary(practice).onclick();primary(practice).onclick();assert.equal(saved.moves.length,1);practice.all().find(x=>x.textContent==="Tutorial pausieren").onclick();assert.equal(paused,true);view.destroy();
 const restored=V.mount({...options,progress:saved});
 for(let i=1;i<T.lessons.length;i++){primary(practice).onclick();primary(practice).onclick();}
 assert.equal(saved.moves.length,T.lessons.length);await primary(practice).onclick();assert.equal(T.validateProof(completed),true);restored.destroy();
});
