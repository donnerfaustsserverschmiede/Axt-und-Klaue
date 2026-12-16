const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const T=require("../public/api-transport.js");
const ANDROID="https://app.axtundklaue.local",SERVER="https://axt-und-klaue.donnergardfollowers.workers.dev",token="a".repeat(64);
function bridgeStub(){const requests=[];const bridge={postMessage:s=>requests.push(JSON.parse(s)),onmessage:null};return{bridge,requests,reply:(request,status,data)=>bridge.onmessage({data:JSON.stringify({id:request.id,status,body:JSON.stringify(data)})})};}
test("Android registration/login and authenticated requests use the native bridge rather than CORS fetch",async()=>{
 const b=bridgeStub(),client=T.create({origin:ANDROID,bridge:b.bridge,fetcher:()=>{throw Error("web fetch must not run")}});
 assert.equal(client.mode,"android-native");
 const first=client.request("register","POST",{name:"Tester",password:"secret"});
 const second=client.request("login","POST",{name:"Tester",password:"secret"});
 assert.equal(b.requests[0].path,"register");assert.equal(b.requests[1].path,"login");
 assert.equal(JSON.parse(b.requests[0].body).name,"Tester");
 b.reply(b.requests[1],401,{error:"Ungültige Zugangsdaten"});b.reply(b.requests[0],201,{token});
 const res=await first;assert.equal(res.ok,true);assert.equal((await res.json()).token,token);
 const login=await second;assert.equal(login.ok,false);assert.equal(login.status,401);
 const profile=client.request("profile","GET",undefined,token);
 assert.equal(b.requests[2].token,token);assert.equal(b.requests[2].body,"");b.reply(b.requests[2],200,{profile:{name:"Tester"}});
 assert.equal((await (await profile).json()).profile.name,"Tester");
});
test("Browser and iOS use same-origin API, bypass any injected bridge and preserve authentication",async()=>{
 const b=bridgeStub();const calls=[];const client=T.create({origin:SERVER,bridge:b.bridge,fetcher:async(...args)=>{calls.push(args);return {status:200,ok:true}}});
 await client.request("login","POST",{name:"Tester"},token);
 assert.equal(client.mode,"browser");assert.equal(calls[0][0],"/api/login");assert.equal(calls[0][1].headers.Authorization,"Bearer "+token);
 assert.equal(calls[0][1].cache,"no-store");assert.equal(b.requests.length,0);
});
test("Legacy Android fallback uses the current host and returns useful network errors",async()=>{
 let url;const client=T.create({origin:ANDROID,bridge:null,fetcher:async u=>{url=u;throw new TypeError("Failed to fetch")}});
 await assert.rejects(client.request("login","POST",{}),/aktuelle Android-Update/);
 assert.equal(url,SERVER+"/api/login");
});
test("Native errors and aborts do not resend registration or login through fetch",async()=>{
 const b=bridgeStub();let calls=0;const client=T.create({origin:ANDROID,bridge:b.bridge,fetcher:()=>{calls++}});
 const one=client.request("register","POST",{});b.bridge.onmessage({data:JSON.stringify({id:b.requests[0].id,error:"TLS fehlgeschlagen",code:"TLS"})});
 await assert.rejects(one,e=>e.code==="TLS");
 const controller=new AbortController(),two=client.request("login","POST",{},null,controller.signal);controller.abort();
 await assert.rejects(two,e=>e.name==="AbortError");
 b.reply(b.requests[1],200,{token});assert.equal(calls,0);assert.equal(b.requests.length,2);
});
test("Native timeout releases pending requests without repeating writes",async()=>{
 const b=bridgeStub();const client=T.create({origin:ANDROID,bridge:b.bridge,fetcher:()=>{},timeoutMs:10});
 await assert.rejects(client.request("register","POST",{}),e=>e.code==="TIMEOUT");assert.equal(b.requests.length,1);
});
test("Native bridge is limited to trusted main-frame messages, exact routes and TLS without redirects",()=>{
 const root=path.join(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8"),java=read("android/app/src/main/java/de/donnerfaust/axtundklaue/NativeApiBridge.java"),main=read("android/app/src/main/java/de/donnerfaust/axtundklaue/MainActivity.java");
 assert.match(java,/Collections\.singleton\(ORIGIN\)/);assert.match(java,/!isMainFrame/);assert.match(java,/routeAllowed/);assert.match(java,/new URL\(SERVER\+uri\.toASCIIString\(\)\)/);assert.match(java,/setInstanceFollowRedirects\(false\)/);
 assert.match(java,/HttpsURLConnection/);assert.doesNotMatch(java,/setHostnameVerifier|setSSLSocketFactory|addJavascriptInterface/);
 assert.match(main,/nativeApi\.install\(web\)/);assert.match(main,/nativeApi\.close\(\)/);
 assert.match(read("public/index.html"),/src="api-transport.js"><\/script><script src="menu.js"/);
 assert.ok(require("../public/pc-sw.js").ASSETS.has("/api-transport.js"));
 assert.match(read("public/menu.js"),/AxtApiTransport\.request\(path,method,body,requestedToken,signal\)/);
});
