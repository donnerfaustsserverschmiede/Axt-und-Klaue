(function(root){"use strict";
const E=root.AxtKlaue||(typeof require==="function"?require("./engine.js"):null);
const other=s=>s==="blue"?"red":"blue",values={jarl:0,warrior:100,longship:85,kingship:100,dragon:320,traitor:150,accomplice:150};
function moves(s){if(s.winner)return [];return [...s.pieces.filter(p=>p.side===s.turn).flatMap(p=>E.actions(s,p.id)),...E.betrayal(s)]}
function position(s,p){return p.boat?E.get(s,p.boat)||p:p}
function dist(a,b){return Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
function evaluate(s,side){if(s.winner)return s.winner==="draw"?0:s.winner===side?1000000:-1000000;let score=0;for(const color of ["blue","red"]){const sign=color===side?1:-1,enemy=other(color),jarl=s.pieces.find(p=>p.kind==="jarl"&&p.side===color),target=s.pieces.find(p=>p.kind==="jarl"&&p.side===enemy);let subtotal=0;for(const p of s.pieces.filter(p=>p.side===color&&!E.concealed(s,p,side))){const q=position(s,p);subtotal+=values[p.kind]||0;if(p.kind!=="jarl"&&!E.isBoat(p)&&!p.boat)subtotal+=Math.max(0,15-dist(q,{x:7,y:7}))*1.6;if(p.boat)subtotal+=15;if(E.isBoat(p)){const passengers=s.pieces.filter(a=>a.boat===p.id);if(passengers.length)subtotal+=Math.max(0,15-dist(p,{x:7,y:7}))*3;}if(s.axes.some(a=>a.carrier===p.id)){subtotal+=95;if(target){const t=position(s,target);subtotal+=Math.max(0,29-dist(q,t))*6;if(!p.boat&&!target.boat&&dist(q,t)===1)subtotal+=150;}}if(p.kind==="jarl"&&!p.boat){for(const neutral of s.pieces.filter(a=>a.side==="neutral"))subtotal+=Math.max(0,7-dist(p,neutral))*4;}}if(jarl&&!jarl.boat){for(const a of s.axes.filter(a=>a.carrier)){const carrier=E.get(s,a.carrier);if(carrier&&carrier.side===enemy&&!carrier.boat&&dist(jarl,carrier)===1)subtotal-=150;}}score+=sign*subtotal}return score}
function rank(s,side){const out=[];for(const a of moves(s)){const next=E.apply(s,a);out.push({a,next,score:evaluate(next,side)})}return out.sort((a,b)=>b.score-a.score)}
function choose(s,difficulty="normal",random=Math.random){if(s.winner)return null;const side=s.turn,rows=rank(s,side);if(!rows.length)return null;if(rows[0].next.winner===side)return rows[0].a;if(difficulty==="easy"){const best=rows.slice(0,Math.min(5,rows.length));return best[Math.min(best.length-1,Math.floor(random()*best.length))].a}let best=null;const limit=difficulty==="hard"?12:5;for(const item of rows.slice(0,limit)){let value=item.score;if(!item.next.winner){let worst=Infinity;for(const reply of moves(item.next)){const after=E.apply(item.next,reply);const val=evaluate(after,side);if(val<worst)worst=val;if(worst<=-1000000)break}if(Number.isFinite(worst))value=worst*0.85+item.score*0.15;}if(!best||value>best.value)best={a:item.a,value};}return best.a}
// Cooperative search: yield between small batches to keep rendering and input responsive.
async function chooseAsync(s,difficulty="normal",cancelled=()=>false,random=Math.random){
 if(s.winner||cancelled())return null;
 const side=s.turn,rows=[],clock=()=>typeof performance!=="undefined"?performance.now():Date.now(),pause=()=>new Promise(r=>setTimeout(r,0));let slice=clock(),start=slice;
 async function checkpoint(){if(clock()-slice>=7){await pause();slice=clock();}return !cancelled();}
 for(const a of moves(s)){if(cancelled())return null;const next=E.apply(s,a);if(next.winner===side)return a;rows.push({a,next,score:evaluate(next,side)});if(!await checkpoint())return null;}
 rows.sort((a,b)=>b.score-a.score);if(!rows.length)return null;
 if(difficulty==="easy"){const best=rows.slice(0,5);return best[Math.min(best.length-1,Math.floor(random()*best.length))].a;}
 let best=null,limit=difficulty==="hard"?12:5,budget=difficulty==="hard"?1100:450;
 for(const item of rows.slice(0,limit)){if(cancelled())return null;let value=item.score,complete=true;if(!item.next.winner){let worst=Infinity;for(const reply of moves(item.next)){const val=evaluate(E.apply(item.next,reply),side);if(val<worst)worst=val;if(!await checkpoint())return null;if(worst<=-1000000)break;if(clock()-start>budget){complete=false;break;}}if(!complete)break;if(Number.isFinite(worst))value=worst*.85+item.score*.15;}if(!best||value>best.value)best={a:item.a,value};}
 return best?.a||rows[0].a;
}
const api={moves,evaluate,choose,chooseAsync};root.AxtAI=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);