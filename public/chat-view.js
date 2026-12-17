(function(root){"use strict";
const LANGS=[["de","Deutsch"],["en","English"],["fr","Français"],["es","Español"],["it","Italiano"],["pt","Português"],["nl","Nederlands"],["pl","Polski"],["tr","Türkçe"],["ru","Русский"],["uk","Українська"],["da","Dansk"],["sv","Svenska"],["no","Norsk"],["fi","Suomi"],["ar","العربية"],["zh","中文"],["ja","日本語"],["ko","한국어"],["other","Andere Sprache"]];
const PREF="axt-chat-language-v1";
const n=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
const choice=(value,label)=>{const a=n("option",label);a.value=value;return a};
const roleLabels={master:"MASTER",admin:"ADMINISTRATOR",moderator:"MODERATOR"};
function appendRole(parent,role){if(Object.hasOwn(roleLabels,role))parent.append(n("span","["+roleLabels[role]+"]","chat-role chat-role-"+role));}
function merge(previous,data){
 const retained=data.reset||previous.roomKey!==data.roomKey?[]:previous.messages.filter(m=>data.visibleIds.includes(m.id));
 const all=new Map(retained.map(m=>[m.id,m]));for(const m of data.messages)all.set(m.id,m);
 return {roomKey:data.roomKey,title:data.title,messages:[...all.values()].map(m=>data.roleByPlayer&&Object.hasOwn(data.roleByPlayer,m.playerId)?{...m,staffRole:data.roleByPlayer[m.playerId]}:m).sort((a,b)=>a.id-b.id).slice(-60)};
}
function mount({request,search,identity,onPlayer,canWrite=()=>true}){
 const $=id=>document.getElementById(id);
 const dialog=$("chatDialog"),preview=$("chatPreview"),lines=$("chatPreviewMessages"),previewStatus=$("chatPreviewStatus"),host=$("chatMessages"),status=$("chatStatus"),roomTitle=$("chatRoomTitle"),input=$("chatMessage"),send=$("chatSend"),langSelect=$("chatLanguage"),contactSelect=$("chatContact"),results=$("chatSearchResults");
 let active=false,account=null,channel="global",recipient="",contacts=new Map(),cache=new Map(),timer=null,poll=null,searchController=null,epoch=0,sending=false,ready=false,lastRendered="",previewSignature="",pending=null,lastContacts=0,unread=0,unreadPeers=new Map();
 let language=(navigator.language||"de").split("-")[0];try{language=localStorage.getItem(PREF)||language}catch{}if(!LANGS.some(l=>l[0]===language))language="de";
 for(const l of LANGS)langSelect.append(choice(...l));langSelect.value=language;
 const key=()=>channel==="language"?"language:"+language:channel==="private"?"private:"+recipient:channel;
 const selected=()=>dialog.open?key():"global";
 const empty=()=>({roomKey:"",title:"",messages:[]});
 const state=k=>cache.get(k)||empty();
 const eligible=()=>active&&!!account&&!document.hidden&&navigator.onLine!==false;
 function connection(ok,text){previewStatus.dataset.online=String(ok);previewStatus.textContent=ok?"● Live":"○ "+(text||"Offline");}
 function say(text,error=false){status.textContent=text;status.dataset.error=String(error)}
 function allow(value){ready=value&&canWrite();input.disabled=send.disabled=!ready||sending;input.placeholder=canWrite()?"Nachricht schreiben …":"Schreiben nach Tutorialabschluss";if(value&&!canWrite())say("Nur lesen · Bitte schließe erst das Tutorial ab.");}
 function resetRequest(){epoch++;clearTimeout(timer);timer=null;poll?.abort();poll=null;searchController?.abort();searchController=null}
 function renderPreview(fallback){
  const messages=state("global").messages.slice(-2);
  const sig=messages.length?messages.map(m=>m.id+":"+m.staffRole).join(","):fallback||"Noch keine Nachrichten.";
  if(sig===previewSignature)return;previewSignature=sig;
  if(!messages.length){lines.replaceChildren(n("span",fallback||"Noch keine Nachrichten."));return}
  lines.replaceChildren(...messages.map((m,i)=>{const row=n("span",null,i===messages.length-1?"chat-new":null);const b=n("b",m.name);appendRole(b,m.staffRole);row.append(b,document.createTextNode(": "+m.message));return row}));
 }
 const label=()=>channel==="global"?"Global":channel==="language"?LANGS.find(x=>x[0]===language)[1]:channel==="clan"?"Clanchat":contacts.get(recipient)?.name||"Privat";
 function renderRoom(force=false,hint){
  if(!dialog.open)return;
  const data=state(key()),sig=key()+"|"+data.roomKey+"|"+data.messages.map(m=>m.id+":"+m.staffRole).join(",")+"|"+(hint||"");
  roomTitle.textContent=channel==="language"?label():(data.title||label());
  if(!force&&sig===lastRendered)return;
  const bottom=force||host.scrollHeight-host.scrollTop-host.clientHeight<70;
  lastRendered=sig;
  if(!data.messages.length){host.replaceChildren(n("p",hint||"Noch keine Nachrichten.","chat-empty"));return}
  host.replaceChildren(...data.messages.map(m=>{const box=n("article",null,"chat-message"+(m.mine?" mine":""));const meta=n("div",null,"chat-message-meta"),time=n("time",new Date(m.at).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"}));time.dateTime=new Date(m.at).toISOString();const name=n("button",m.mine?"Du":m.name,"chat-player-link");appendRole(name,m.staffRole);name.type="button";name.disabled=!m.playerId;name.onclick=()=>onPlayer?.(m.playerId);meta.append(name,time);box.append(meta,n("p",m.message));return box}));
  if(bottom)host.scrollTop=host.scrollHeight;
 }
 function syncContacts(list){
  for(const c of list||[])if(c?.id&&typeof c.name==="string")contacts.set(c.id,c);
  const prior=recipient;contactSelect.replaceChildren(choice("","Spieler auswählen"),...[...contacts.values()].map(c=>choice(c.id,(unreadPeers.has(c.id)?"‼️ ":"")+c.name)));contactSelect.value=prior;
 }
 function applyUnread(data){
  if(!Number.isSafeInteger(data.privateUnread)||data.privateUnread<0||!Array.isArray(data.unreadByPlayer))return;
  unread=data.privateUnread;const previous=JSON.stringify([...unreadPeers]);unreadPeers=new Map(data.unreadByPlayer.filter(p=>p?.id&&Number.isSafeInteger(p.count)&&p.count>0).map(p=>[p.id,p.count]));
  for(const id of ["chatUnread","privateTabUnread"]){const badge=$(id);badge.hidden=unread===0;badge.title=unread+" ungelesene Privatnachrichten";badge.setAttribute("aria-label",badge.title)}
  preview.setAttribute("aria-label",unread?"Chat öffnen · "+unread+" ungelesene Privatnachrichten":"Globalen Chat öffnen");
  if(previous!==JSON.stringify([...unreadPeers]))syncContacts([]);
 }
 function selectChannel(next){
  resetRequest();channel=next;lastRendered="";allow(false);pending=null;
  for(const b of $("chatTabs").querySelectorAll("[data-channel]"))b.setAttribute("aria-pressed",String(b.dataset.channel===channel));
  $("chatLanguageWrap").hidden=next!=="language";
  $("chatPrivateWrap").hidden=next!=="private";
  if(next==="private")lastContacts=0;
  renderRoom(true,next==="private"&&!recipient?"Wähle einen Spieler oder suche nach einem Namen.":null);
  say("Verbindung wird hergestellt …");schedule(0);
 }
 function argsFor(k,action="read"){
  const s=state(k),p={action,channel:k.split(":")[0],roomKey:s.roomKey,after:s.messages.at(-1)?.id||0};
  if(p.channel==="language")p.language=language;if(p.channel==="private")p.targetId=recipient;
  return p;
 }
 function apply(k,data){
  if(!Array.isArray(data.messages)||!Array.isArray(data.visibleIds)||typeof data.roomKey!=="string")throw Error("Ungültige Chat-Antwort");
  applyUnread(data);cache.set(k,merge(state(k),data));if(k==="global")renderPreview();
  if(dialog.open&&k===key())renderRoom();
 }
 function schedule(delay){clearTimeout(timer);timer=null;if(active&&!document.hidden)timer=setTimeout(pulse,delay)}
 async function pulse(){
  if(!active||document.hidden||sending||poll)return;
  if(!eligible()){connection(false,account?"Offline":"Anmeldung erforderlich");renderPreview(account?"Keine Verbindung.":"Melde dich für den Chat an.");allow(false);say(account?"Keine Verbindung.":"Anmeldung erforderlich.",true);schedule(5000);return}
  const k=selected(),id=account,version=epoch,controller=new AbortController();poll=controller;
  const current=()=>epoch===version&&account===id&&active&&!document.hidden;
  try{
   if(dialog.open&&channel==="private"&&Date.now()-lastContacts>(recipient?12000:2000)){
    const c=await request({action:"contacts"},controller.signal);if(!current())return;applyUnread(c);syncContacts(c.contacts);lastContacts=Date.now();
   }
   if(k==="private:"){if(current()){allow(false);say("Spieler auswählen");renderRoom(false,"Wähle einen Spieler oder suche nach einem Namen.");connection(true)}return}
   const data=await request(argsFor(k),controller.signal);if(!current()||selected()!==k)return;
   apply(k,data);connection(true);if(dialog.open){const m=data.moderation;if(m?.timeoutUntil>Date.now()){say("Chat-Timeout bis "+new Date(m.timeoutUntil).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})+" Uhr."+(m.timeoutReason?" Grund: "+m.timeoutReason:""),true);allow(false)}else{say("● Live");allow(true)}}
  }catch(e){if(!current()||e.name==="AbortError")return;
   if(e.status===403||e.status===404||e.code==="IN_MATCH"){cache.delete(k);if(dialog.open){allow(false);renderRoom(true,e.message);say(e.message,true)}else{renderPreview("Chat gerade nicht verfügbar.");connection(false,"Nicht verfügbar")}}
   else{connection(false, e.status===401?"Anmeldung erforderlich":"Verbindung");if(dialog.open){allow(false);say(e.message||"Chat derzeit nicht verfügbar.",true)}else renderPreview("Chat derzeit nicht verfügbar.")}
  }finally{if(poll===controller)poll=null;if(current())schedule(dialog.open?2000:3000)}
 }
 function setActive(value){
  const next=identity();resetRequest();active=value;
  if(account!==next){account=next;cache.clear();contacts.clear();applyUnread({privateUnread:0,unreadByPlayer:[]});recipient="";pending=null;input.value="";results.hidden=true;results.replaceChildren();syncContacts([]);lastRendered="";previewSignature="";lastContacts=0;channel="global";allow(false);connection(false,next?"Verbinden":"Anmeldung erforderlich");renderPreview(next?"Chat wird verbunden …":"Melde dich für den Chat an.")}
  if(!value){if(dialog.open)dialog.close();return}
  schedule(0)
 }
 preview.onclick=()=>{if(!dialog.open){dialog.showModal();selectChannel(unread?"private":channel)}};
 $("chatClose").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>{resetRequest();allow(false);schedule(0)});
 for(const b of $("chatTabs").querySelectorAll("[data-channel]"))b.onclick=()=>selectChannel(b.dataset.channel);
 langSelect.onchange=()=>{language=langSelect.value;try{localStorage.setItem(PREF,language)}catch{}selectChannel("language")};
 contactSelect.onchange=()=>{recipient=contactSelect.value;selectChannel("private")};
 $("chatSearchForm").onsubmit=async e=>{
  e.preventDefault();const q=$("chatSearch").value.trim();if(q.length<2||!eligible())return;
  searchController?.abort();const controller=new AbortController(),id=account;searchController=controller;results.hidden=false;results.replaceChildren(n("span","Suche …"));
  try{const data=await search(q,controller.signal);if(controller.signal.aborted||account!==id||channel!=="private"||!dialog.open)return;
   const buttons=(data.players||[]).map(p=>{const b=n("button",p.name);b.type="button";b.onclick=()=>{contacts.set(p.id,p);recipient=p.id;syncContacts([]);results.hidden=true;selectChannel("private")};return b});
   results.replaceChildren(...(buttons.length?buttons:[n("span","Keine Spieler gefunden.")]));
  }catch(err){if(!controller.signal.aborted&&account===id&&dialog.open)results.replaceChildren(n("span",err.message||"Suche nicht verfügbar."))}
 };
 $("chatComposer").onsubmit=async e=>{
  e.preventDefault();const message=input.value.trim();if(!message||message.length>500||!ready||!canWrite()||sending||!eligible()||!dialog.open)return;
  const k=key(),id=account;resetRequest();const version=epoch;sending=true;allow(true);say("Wird gesendet …");
  if(!pending||pending.key!==k||pending.message!==message)pending={key:k,message,id:(root.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2))};
  const clientId=pending.id;
  try{const data=await request({...argsFor(k,"send"),message,clientId});
   if(account===id&&epoch===version&&dialog.open&&key()===k){apply(k,data);input.value="";pending=null;host.scrollTop=host.scrollHeight;say("● Live");allow(true)}
  }catch(err){if(account===id&&epoch===version&&dialog.open){say(err.message||"Nachricht nicht gesendet. Bitte erneut versuchen.",true);if(err.code==="CHAT_TIMEOUT"){allow(false)}else if(err.status===403||err.status===404||err.code==="IN_MATCH"){cache.delete(k);renderRoom(true,err.message);allow(false)}}}
  finally{sending=false;if(account===id&&epoch===version)allow(ready);schedule(0)}
 };
 document.addEventListener("visibilitychange",()=>{resetRequest();if(!document.hidden)schedule(0)});
 root.addEventListener("online",()=>schedule(0));root.addEventListener("offline",()=>{resetRequest();allow(false);connection(false,"Offline");say("Keine Verbindung.",true)});
 return {setActive,openPrivate(p){if(!active||!account||!p?.id)return false;contacts.set(p.id,p);recipient=p.id;syncContacts([]);if(!dialog.open)dialog.showModal();selectChannel("private");return true},close(){if(dialog.open){dialog.close();return true}return false}};
}
const api={mount,merge,LANGS,appendRole};root.AxtChatView=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
