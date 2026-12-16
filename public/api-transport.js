(function(root,factory){
 "use strict";
 const transport=factory(root);
 if(typeof module!=="undefined")module.exports=transport;
 else root.AxtApiTransport=transport;
})(globalThis,function(root){
 "use strict";
 const ANDROID="https://app.axtundklaue.local", SERVER="https://axt-und-klaue.donnergardfollowers.workers.dev";
 function create({origin,bridge,fetcher,timeoutMs=35000}) {
  const android=origin===ANDROID, native=android&&bridge&&typeof bridge.postMessage==="function";
  const pending=new Map();let sequence=0;
  // Reply messages are correlated with one in-flight request, never used as executable code.
  if(native)bridge.onmessage=e=>{
   let reply;try{reply=JSON.parse(e.data)}catch{return}
   if(!reply||typeof reply.id!=="string")return;
   const finish=pending.get(reply.id);if(finish)finish(reply);
  };
  function abortError(){return Object.assign(new Error("Anfrage abgebrochen"),{name:"AbortError"})}
  function networkError(message,code="NETWORK"){return Object.assign(new Error(message),{code})}
  function nativeRequest(path,method,body,token,signal){
   return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(abortError());return}
    const id=String(++sequence);
    let timer;
    function cleanup(){pending.delete(id);clearTimeout(timer);signal?.removeEventListener("abort",abort)}
    function abort(){cleanup();reject(abortError())}
    pending.set(id,reply=>{
     cleanup();
     if(reply.error){reject(networkError(reply.error,reply.code||"NETWORK"));return}
     if(!Number.isInteger(reply.status)||reply.status<100||reply.status>599||typeof reply.body!=="string"){reject(networkError("Ungültige Serverantwort.","BAD_RESPONSE"));return}
     resolve({ok:reply.status>=200&&reply.status<300,status:reply.status,json:async()=>JSON.parse(reply.body)});
    });
    timer=setTimeout(()=>{cleanup();reject(networkError("Zeitüberschreitung bei der Android-Verbindung. Bitte erneut versuchen.","TIMEOUT"))},timeoutMs);
    signal?.addEventListener("abort",abort,{once:true});
    try{bridge.postMessage(JSON.stringify({id,path,method,token:token||"",body:body===undefined||body===null?"":JSON.stringify(body)}))}
    catch{cleanup();reject(networkError("Android-Verbindung konnte nicht gestartet werden.","NATIVE_UNAVAILABLE"))}
   });
  }
  async function request(path,method="GET",body,token,signal){
   if(native)return nativeRequest(path,method,body,token,signal);
   // Hosted browser/iOS clients use same-origin requests. Older APKs retain
   // the previous endpoint until they install the native connectivity update.
   try{return await fetcher((android?SERVER:"")+"/api/"+path,{
    method,signal,cache:"no-store",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    ...(body===undefined||body===null?{}:{body:JSON.stringify(body)})
   })}catch(error){
    if(signal?.aborted||error?.name==="AbortError")throw error;
    throw networkError(android?"Online-Verbindung fehlgeschlagen. Bitte installiere das aktuelle Android-Update und versuche es erneut.":"Server nicht erreichbar. Bitte überprüfe deine Internetverbindung und versuche es erneut.");
   }
  }
  return {request,mode:native?"android-native":android?"android-legacy":"browser"};
 }
 const client=create({origin:root.location?.origin,bridge:root.AxtNativeApi,fetcher:(...args)=>root.fetch(...args)});
 return {create,request:client.request,mode:client.mode};
});
