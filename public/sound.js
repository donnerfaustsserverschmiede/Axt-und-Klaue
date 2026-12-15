/* Locally bundled real stone friction, with continuous noise fallback. No impact sounds. */
globalThis.AxtSound=(function(){
 "use strict";
 const duration=.33;
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:.65));
 // Offline fallback only: continuous broadband granular friction without any impact,
 // periodic clicks, resonant notes, or a terminal knock.
 function sample(rate=44100,seed=19){
  const n=Math.ceil(rate*duration),data=new Float32Array(n);let rng=seed|0||19,lo=0,mid=0,hi=0,pressure=0,peak=0;
  function noise(){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/2147483648-1;}
  const coeff=f=>1-Math.exp(-2*Math.PI*f/rate),l=coeff(190),m=coeff(1500),h=coeff(4600),p=coeff(24);
  for(let i=0;i<n;i++){
   const t=i/rate,w=noise();lo+=l*(w-lo);mid+=m*(w-mid);hi+=h*(w-hi);pressure+=p*(noise()-pressure);
   const fade=Math.min(1,t/.038,(duration-t)/.048),env=fade*fade*(3-2*fade);
   const v=env*(.76+.18*pressure)*(.72*(mid-lo)+.21*(hi-mid)+.07*(w-hi));
   data[i]=v;peak=Math.max(peak,Math.abs(v));
  }
  if(peak)for(let i=0;i<n;i++)data[i]*=.56/peak;return data;
 }
 function recorded(ctx){
  const clip=globalThis.AxtStoneRecording;
  if(!clip||!Array.isArray(clip.pcm)||!clip.pcm.length)return [];
  try{return clip.pcm.map(s=>{const bytes=atob(s),n=bytes.length/2,buffer=ctx.createBuffer(1,n,clip.rate),out=buffer.getChannelData(0);for(let i=0;i<n;i++){let k=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8);if(k>=32768)k-=65536;out[i]=k/32768;}return buffer;});}catch{return [];}
 }
 let context=null,master=null,buffers=[],volume=.65,index=0;
 function configure(value){volume=clamp(Number(value));if(master&&context)master.gain.setTargetAtTime(volume,context.currentTime,.015);}
 function unlock(){
  try{
   if(!context){
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return null;
    context=new Audio();master=context.createGain();master.gain.value=volume;master.connect(context.destination);
    buffers=recorded(context);if(!buffers.length)buffers=[19,53,91].map(seed=>{const data=sample(context.sampleRate,seed),b=context.createBuffer(1,data.length,context.sampleRate);b.getChannelData(0).set(data);return b;});
   }
   if(context.state==="suspended"||context.state==="interrupted")return context.resume().catch(()=>{});
  }catch{}return null;
 }
 function play(){
  if(volume<=0)return;
  try{
   const ready=unlock();if(!context||!buffers.length)return;
   const start=()=>{try{if(context.state!=="running"||volume<=0)return;const source=context.createBufferSource();source.buffer=buffers[index++%buffers.length];source.playbackRate.value=source.buffer.duration/duration;source.connect(master);source.start();source.onended=()=>source.disconnect();}catch{}};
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
