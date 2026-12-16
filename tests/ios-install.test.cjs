const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const APP=require("../public/pc-app.js");
const source=fs.readFileSync(path.join(__dirname,"../public/pc-app.js"),"utf8");
const nav={userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",platform:"iPhone",maxTouchPoints:5};
test("iPhone, iPad and desktop-class iPad Safari are detected, not Android or Mac",()=>{
 assert.equal(APP.isIOS(nav),true);
 assert.equal(APP.isIOS({userAgent:"iPad",maxTouchPoints:5}),true);
 assert.equal(APP.isIOS({userAgent:"Macintosh",platform:"MacIntel",maxTouchPoints:5}),true);
 assert.equal(APP.isIOS({userAgent:"Macintosh",platform:"MacIntel",maxTouchPoints:0}),false);
 assert.equal(APP.isIOS({userAgent:"Android",platform:"Linux aarch64",maxTouchPoints:5}),false);
 assert.equal(APP.isInstalled({...nav,standalone:true},()=>({matches:false})),true);
 assert.equal(APP.isInstalled(nav,()=>({matches:true})),true);
});
function fixture({navigator:client=nav,origin=APP.ORIGIN,search="?install=ios",desktop=false}={}){
 const children=[],classes=new Set(),handlers={},elements={},alerts=[],registered=[];
 const el=()=>({hidden:true,textContent:"",events:{},attributes:{},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,f){this.events[k]=f},scrollIntoView(){}});
 for(const id of ["pcInstallLogin","pcInstallMenu","pcInstallHelp","loginScreen"])elements[id]=el();
 elements.loginScreen.hidden=false;
 const viewport={content:"width=device-width, initial-scale=1"};
 const document={head:{append:x=>children.push(x)},documentElement:{classList:{add:x=>classes.add(x)}},querySelector:()=>viewport,createElement:()=>el(),getElementById:id=>elements[id]};
 const window={addEventListener:(k,f)=>handlers[k]=f};
 const navigator={...client,serviceWorker:{register:(...args)=>{registered.push(args);return Promise.resolve()}}};
 vm.runInNewContext(source,{document,window,navigator,location:{origin,search},URLSearchParams,matchMedia:q=>({matches:desktop&&q.includes("hover")}),alert:x=>alerts.push(x),console});
 return {elements,viewport,children,classes,handlers,registered,alerts};
}
test("iOS installer shows accurate Safari steps, icon and safe areas on production only",()=>{
 const f=fixture();
 assert.equal(f.elements.pcInstallLogin.hidden,false);
 assert.equal(f.elements.pcInstallHelp.hidden,false);
 assert.match(f.elements.pcInstallHelp.textContent,/Zum Home-Bildschirm/);
 assert.equal(f.elements.pcInstallLogin.textContent,"Auf iPhone / iPad installieren");
 assert.equal(f.classes.has("ios-web-app"),true);assert.match(f.viewport.content,/viewport-fit=cover/);
 assert.ok(f.children.some(x=>x.rel==="apple-touch-icon"&&x.href==="/pc-icon-192.png"));
 assert.ok(f.children.some(x=>x.rel==="manifest"&&x.href==="/pc-manifest.json"));
 assert.equal(f.registered.length,1);assert.equal(f.registered[0][0],"/pc-sw.js");
 f.elements.pcInstallLogin.events.click();assert.match(f.elements.pcInstallHelp.textContent,/bestehenden Spielerkonto/);
 f.elements.loginScreen.hidden=true;f.elements.pcInstallMenu.events.click();assert.match(f.alerts[0],/Safari/);
 const android=fixture({origin:"https://app.axtundklaue.local",navigator:{userAgent:"Android"}});
 assert.equal(android.children.length,0);assert.equal(android.registered.length,0);
});
test("installed iOS app hides prompts; desktop has browser-only entry even with old install link",()=>{
 const ios=fixture({navigator:{...nav,standalone:true}});
 assert.equal(ios.elements.pcInstallLogin.hidden,true);assert.equal(ios.elements.pcInstallHelp.hidden,true);
 const pc=fixture({navigator:{userAgent:"Windows",platform:"Win32"},search:"?install=1",desktop:true});
 assert.equal(pc.elements.pcInstallLogin.hidden,true);assert.equal(pc.classes.has("ios-web-app"),false);
 assert.equal(pc.elements.pcInstallMenu.hidden,true);assert.equal(pc.registered.length,0);
 assert.equal(pc.children.some(x=>x.rel==="manifest"),false);
});
