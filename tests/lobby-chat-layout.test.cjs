const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const menu=read("public/menu.js"),css=read("public/style.css");

function fixture(){
 const ids=new Map(),resizes={},scrolled=[],sent=[];
 class Element{
  constructor(tag,text,cls){this.tagName=tag;this.textContent=text||"";this.className=cls||"";this.children=[];this.dataset={};this.style={setProperty:(name,value)=>this[name]=value};this.classes=new Set();this.classList={add:x=>this.classes.add(x),contains:x=>this.classes.has(x)};this.value="";this.listeners={};this.disabled=false;this.scrollHeight=200;this.scrollTop=0;this.clientHeight=200;}
  set id(id){this._id=id;ids.set(id,this)}
  get id(){return this._id}
  append(...children){for(const c of children){if(c instanceof Element){c.parentElement=this;if(this.tagName==="form")c.form=this;}this.children.push(c)}}
  replaceChildren(...children){this.children=[];this.append(...children)}
  querySelector(selector){for(const c of this.children){if(!(c instanceof Element))continue;if((selector.startsWith("#")&&c.id===selector.slice(1))||c.tagName===selector)return c;const nested=c.querySelector(selector);if(nested)return nested}return null;}
  setAttribute(){}
  addEventListener(name,fn){this.listeners[name]=fn}
  getBoundingClientRect(){return {top:450,bottom:590}}
 }
 const node=(...args)=>new Element(...args),get=id=>ids.get(id);
 for(const id of ["menuPanel","panelContent"]){node("div").id=id}
 const room={name:"Test",code:"test",host:"a",players:[{id:"a",name:"ThorsonDonnerfaust"}],tables:[{seats:["a",null],status:"waiting"},{seats:[null,null],status:"waiting"}],chat:[]};
 const document={activeElement:null};
 const window={innerHeight:740,visualViewport:{offsetTop:0,height:740,addEventListener:(event,fn)=>resizes.visual=fn},addEventListener:(event,fn)=>resizes.window=fn,scrollBy:(x,y)=>scrolled.push(y)};
 const sandbox={node,$:get,room,document,window,requestAnimationFrame:fn=>fn(),screen:"panel",lobbyLayoutSignature:"",lobbyChatSignature:"",timeoutActive:()=>false,timeoutText:()=>"",btn:(text,fn)=>node("button",text),addButton:()=>{},leaveLobby:()=>{},playerCardUI:null,AxtChatView:{appendRole(){}},lobby:async(action,{message})=>{sent.push(message);return {room:{...room,chat:[{playerId:"a",name:"ThorsonDonnerfaust",message}]}}}};
 vm.createContext(sandbox);
 vm.runInContext(menu.slice(menu.indexOf("// Keep the full composer"),menu.indexOf("async function returnLobby"))+"\nrenderLobby();",sandbox);
 return {get,room,sandbox,document,window,resizes,scrolled,sent,render:()=>vm.runInContext("renderLobby()",sandbox)};
}

test("private lobby uses a multiline composer and retains the unsent draft across polls",async()=>{
 const f=fixture(),input=f.get("lobbyChatInput"),form=input.form,send=form.querySelector("button");
 assert.equal(input.tagName,"textarea");assert.equal(input.rows,3);assert.equal(input.maxLength,500);
 assert.equal(send.textContent,"Senden");assert.equal(form.children[0],input);assert.equal(form.children[1],send);
 input.value="Eine lange Nachricht,\nmit einer zweiten Zeile.";
 f.render();assert.equal(f.get("lobbyChatInput"),input);assert.equal(input.value,"Eine lange Nachricht,\nmit einer zweiten Zeile.");
 let resolve;const original=f.sandbox.lobby;f.sandbox.lobby=(...args)=>new Promise(r=>resolve=async()=>r(await original(...args)));
 const pending=form.onsubmit({preventDefault(){}});assert.equal(send.disabled,true);
 f.render();assert.equal(send.disabled,true,"Polling may not re-enable a pending send");
 await resolve();await pending;
 assert.equal(input.value,"");assert.equal(send.disabled,false);assert.equal(f.sent.length,1);
 assert.equal(f.get("lobbyChatHistory").children[0].children[1].textContent,f.sent[0]);
});

test("mobile keyboard resize requests room for the visible composer",()=>{
 const f=fixture(),input=f.get("lobbyChatInput");f.document.activeElement=input;f.window.visualViewport.height=360;f.resizes.visual();
 assert.equal(f.get("menuPanel")["--lobby-keyboard-space"],"380px");
 assert.equal(f.scrolled.at(-1),242);
 f.window.visualViewport.height=740;f.resizes.visual();
 assert.equal(f.get("menuPanel")["--lobby-keyboard-space"],"0px");
});

test("lobby styles give the chat a full-width mobile row and put sending beneath the editor",()=>{
 assert.match(css,/@media\(max-width:680px\)\{\s*\.active-lobby-panel \.online-lobby-grid\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.active-lobby-panel \.lobby-chat-composer\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.active-lobby-panel \.lobby-chat-composer textarea\{[^}]*width:100%/);
 assert.match(read("android/app/src/main/AndroidManifest.xml"),/android:windowSoftInputMode="adjustResize"/);
 assert.match(read("android/app/src/main/java/de/donnerfaust/axtundklaue/MainActivity.java"),/WindowInsets\.Type\.ime\(\)/);
});
