/* Original, locally generated stone-on-stone foley. No remote audio or music. */
globalThis.AxtSound=(function(){
 "use strict";
 const duration=.46;
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:.65));
 function sample(rate=44100,seed=19){
  const n=Math.ceil(rate*duration),data=new Float32Array(n);
  let rng=seed|0||19,low=0,mid=0,slow=0,peak=0;
  function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/2147483648-1;}
  // Dry granular friction, a heavy landing and short irregular stone resonances.
  const lp=1-Math.exp(-2*Math.PI*320/rate),mp=1-Math.exp(-2*Math.PI*3100/rate),sp=1-Math.exp(-2*Math.PI*32/rate);
  const modes=[ [186,.20,32],[347,.15,43],[619,.10,58],[1127,.075,86],[1949,.055,115],[2971,.027,160] ];
  const detune=.96+((seed>>>0)%17)/200;
  for(let i=0;i<n;i++){
   const t=i/rate,w=noise();low+=lp*(w-low);mid+=mp*(w-mid);slow+=sp*(w-slow);
   const grit=mid-low,edge=w-mid;
   const scrape=t<.235?Math.sin(Math.PI*t/.235)**1.5:0;
   const grain=.52+.28*Math.sin(2*Math.PI*47*t+seed)+.16*Math.sin(2*Math.PI*93*t+2*seed);
   let v=scrape*(.29*grit+.035*edge)*grain;
   // A little contact at the start, then a firm, non-metallic clack at the end of the move.
   const start=t-.006;
   if(start>=0&&start<.045)v+=(.15*grit+.038*edge)*Math.exp(-start*115);
   const q=t-.30;
   if(q>=0){
    const onset=Math.min(1,q/.0012);
    v+=onset*(.60*grit+.14*edge+.24*low)*Math.exp(-q*85);
    for(const [hz,amp,decay] of modes)v+=onset*amp*Math.sin(2*Math.PI*hz*detune*q)*Math.exp(-decay*q);
    v+=.09*Math.sin(2*Math.PI*104*q)*Math.exp(-q*37);
   }
   const end=Math.min(1,(duration-t)/.018);
   data[i]=v*end;peak=Math.max(peak,Math.abs(data[i]));
  }
  if(peak>0)for(let i=0;i<n;i++)data[i]*=.72/peak;
  return data;
 }
 let context=null,master=null,buffers=[],volume=.65,index=0;
 function configure(value){volume=clamp(Number(value));if(master&&context)master.gain.setTargetAtTime(volume,context.currentTime,.015);}
 function unlock(){
  try{
   if(!context){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return null;
    context=new Audio();master=context.createGain();master.gain.value=volume;master.connect(context.destination);
    buffers=[19,53,91].map(seed=>{const data=sample(context.sampleRate,seed),b=context.createBuffer(1,data.length,context.sampleRate);b.getChannelData(0).set(data);return b;});
   }
   if(context.state==="suspended"||context.state==="interrupted")return context.resume().catch(()=>{});
  }catch{}return null;
 }
 function play(){
  if(volume<=0)return;
  try{
   const ready=unlock();if(!context||!buffers.length)return;
   const start=()=>{try{if(context.state!=="running"||volume<=0)return;const source=context.createBufferSource();source.buffer=buffers[index++%buffers.length];source.connect(master);source.start();source.onended=()=>source.disconnect();}catch{}};
   if(ready&&context.state!=="running")ready.then(start);else start();
  }catch{}
 }
 const isStoneMove=type=>type==="move"||type==="disembark";
 function playMove(action){if(action&&isStoneMove(action.type))play();}
 // Android WebView requires an actual user gesture before audio can start.
 if(typeof document!=="undefined"){
  for(const name of ["pointerup","click","keydown"])document.addEventListener(name,()=>{if(volume>0)unlock();},{capture:true,passive:true});
 }
 return {configure,play,playMove,isStoneMove,sample,duration};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=globalThis.AxtSound;
