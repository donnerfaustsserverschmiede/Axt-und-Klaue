(function(root){"use strict";
const roleLabels={player:"Spieler",moderator:"Moderator",admin:"Administrator",master:"Master"};
const labels={role:"Rolle geändert",timeout:"Chat-Timeout",untimeout:"Chat-Timeout aufgehoben",ban:"Kontosperre",unban:"Kontosperre aufgehoben"};
const rank={player:0,moderator:1,admin:2,master:3};
const timeoutChoices=[[5,"5 Minuten"],[15,"15 Minuten"],[30,"30 Minuten"],[60,"1 Stunde"],[180,"3 Stunden"],[1440,"24 Stunden"]];
const banChoices=[[60,"1 Stunde"],[1440,"24 Stunden"],[10080,"7 Tage"],[43200,"30 Tage"],[-1,"Dauerhaft"]];
const date=t=>new Date(t).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});
const until=t=>t===-1?"Dauerhaft":t>0?date(t):"Keine";
function canManage(viewer,player,selfId){return player.id!==selfId&&(rank[viewer]||0)>(rank[player.role]||0)}
function presenceLabel(p){return p.banUntil||p.active===false?{text:"Nicht aktiv",className:"moderation-inactive"}:p.active===true?{text:"Aktiv",className:"moderation-ok"}:{text:"Status unbekannt",className:"moderation-inactive"};}
function mount({request,identity,role,confirmAction=message=>confirm(message),document:doc=document}){
 const dialog=doc.getElementById("moderationDialog"),host=doc.getElementById("moderationContent"),closeButton=doc.getElementById("moderationClose"),status=doc.getElementById("moderationStatus");
 let serial=0,controller=null,page=1,q="",selected=null,busy=false,loading=false,presenceTimer=null,presenceController=null;const visibleMembers=new Map();
 const n=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!=null)a.textContent=String(text);if(cls)a.className=cls;return a};
 const btn=(text,action,cls)=>{const a=n("button",text,cls||"profile-link-button");a.type="button";a.onclick=action;return a};
 const card=(...children)=>{const a=n("section",null,"profile-block moderation-card");a.append(...children);return a};
 const say=(text,bad=false)=>{status.textContent=text;status.dataset.error=String(bad)};
 const fresh=()=>{controller?.abort();presenceController?.abort();controller=new AbortController();loading=true;return {id:++serial,signal:controller.signal}};
 const valid=id=>id===serial&&dialog.open;
 function updateMember(p){const m=visibleMembers.get(p.id);if(!m)return;const state=presenceLabel(p);m.activity.textContent=state.text;m.activity.className=state.className;m.penalty.textContent=p.banUntil?"Gesperrt · "+until(p.banUntil):p.timeoutUntil?"Chat-Timeout · "+until(p.timeoutUntil):"";m.penalty.className=p.banUntil?"moderation-danger":"moderation-warning";m.penalty.hidden=!p.banUntil&&!p.timeoutUntil;}
 const member=p=>{const box=n("div",null,"moderation-member"),activity=n("small"),penalty=n("small");visibleMembers.set(p.id,{activity,penalty});box.append(n("strong",p.name),n("small",roleLabels[p.role]||"Spieler","moderation-badge"),activity,penalty);updateMember(p);return box};
 async function refreshPresence(){if(!dialog.open||loading||busy||presenceController||doc.visibilityState==="hidden"||!visibleMembers.size)return;const generation=serial,task=new AbortController();presenceController=task;
  try{const data=await request(selected?"moderation?id="+encodeURIComponent(selected):"moderation?"+new URLSearchParams({q,page:String(page)}),"GET",undefined,task.signal);if(valid(generation))for(const p of (selected?[data.player]:data.players||[]))if(p)updateMember(p);}
  catch(e){if(valid(generation)&&e.name!=="AbortError")for(const item of visibleMembers.values()){item.activity.textContent="Status unbekannt";item.activity.className="moderation-inactive";}}finally{if(presenceController===task)presenceController=null;}
 }
 function select(parent,label,choices){const lab=n("label",label),s=n("select");for(const [v,t] of choices){const o=n("option",t);o.value=String(v);s.append(o)}lab.append(s);parent.append(lab);return s}
 function renderList(data){
  visibleMembers.clear();
  const search=n("input");search.type="search";search.value=q;search.maxLength=24;search.placeholder="Spielername suchen";search.setAttribute("aria-label","Spielername suchen");
  search.onkeydown=e=>{if(e.key==="Enter"){q=search.value.trim();loadList(1)}};
  const form=n("div",null,"moderation-search");form.append(search,btn("Suchen",()=>{q=search.value.trim();loadList(1)}));
  host.replaceChildren(card(n("h3",roleLabels[data.viewerRole]||"Moderation"),form,n("small",data.matches+" Spieler gefunden")));
  for(const p of data.players){const row=card(member(p),btn("Ansehen",()=>loadDetail(p.id)));row.classList.add("moderation-row");host.append(row)}
  if(!data.players.length)host.append(card(n("p","Keine Spieler gefunden.")));
  const prev=btn("← Zurück",()=>loadList(page-1)),next=btn("Weiter →",()=>loadList(page+1));prev.disabled=page<=1;next.disabled=page*data.pageSize>=data.matches;
  const nav=n("div",null,"moderation-nav");nav.append(prev,n("span","Seite "+page),next);host.append(nav);
 }
 async function loadList(next=1){
  page=next;selected=null;const task=fresh();say("Spieler werden geladen …");
  try{const data=await request("moderation?"+new URLSearchParams({q,page:String(page)}),"GET",undefined,task.signal);if(valid(task.id)){renderList(data);say("")}}
  catch(e){if(valid(task.id)&&e.name!=="AbortError"){host.replaceChildren(card(n("p",e.message)));say(e.message,true)}}finally{if(task.id===serial)loading=false}
 }
 function renderDetail(data){
  visibleMembers.clear();
  const p=data.player,viewer=data.viewerRole,allowed=canManage(viewer,p,identity());
  host.replaceChildren(btn("← Spielerliste",()=>loadList(page)),card(member(p),n("p","Chat-Timeout: "+until(p.timeoutUntil)),p.timeoutUntil?n("small",p.timeoutReason):n("span"),n("p","Kontosperre: "+until(p.banUntil)),p.banUntil?n("small",p.banReason):n("span")));
  if(allowed){
   const box=card(n("h3","Moderationsmaßnahme")),ops=[["timeout","Chat-Timeout verhängen"],["untimeout","Chat-Timeout aufheben"]];
   if(viewer==="admin"||viewer==="master")ops.push(["ban","Spieler sperren"],["unban","Spielersperre aufheben"]);
   const action=select(box,"Aktion",ops),duration=select(box,"Dauer",timeoutChoices),label=n("label","Begründung"),reason=n("textarea");reason.rows=3;reason.maxLength=250;reason.placeholder="Grund für die Maßnahme";label.append(reason);box.append(label);
   const adjust=()=>{duration.parentElement.hidden=!["timeout","ban"].includes(action.value);duration.replaceChildren(...(action.value==="ban"?banChoices:timeoutChoices).map(([v,t])=>{const o=n("option",t);o.value=String(v);return o}))};action.onchange=adjust;adjust();
   const submit=btn("Maßnahme ausführen",async()=>{
    if(busy)return;if(reason.value.trim().length<3){say("Bitte eine Begründung eingeben.",true);return}
    const a=action.value;if(!confirmAction((labels[a]||a)+" für "+p.name+" bestätigen?"))return;
    busy=true;submit.disabled=true;
    const generation=serial;
    try{await request("moderation","POST",{targetId:p.id,action:a,minutes:Number(duration.value),reason:reason.value});if(valid(generation)){await loadDetail(p.id);say("Gespeichert und im Entwicklerbereich protokolliert.")}}
    catch(e){if(valid(generation))say(e.message,true)}
    finally{busy=false;submit.disabled=false}
   });box.append(submit);host.append(box);
  }else host.append(card(n("p","Dieses Konto darfst du nicht moderieren.")));
  host.append(n("h3","Maßnahmenverlauf"));
  for(const e of data.audit||[])host.append(card(n("strong",labels[e.action]||e.action),n("small",date(e.at)+" · "+e.actorName),n("p",e.kind==="role"?"Neue Rolle: "+(roleLabels[e.value]||e.value):e.until?"Bis: "+until(e.until):"Aufgehoben"),n("p","Grund: "+e.reason)));
  if(!data.audit?.length)host.append(card(n("p","Keine Maßnahmen vorhanden.")));
 }
 async function loadDetail(id){
  selected=id;const task=fresh();say("Spieler wird geladen …");
  try{const data=await request("moderation?id="+encodeURIComponent(id),"GET",undefined,task.signal);if(valid(task.id)){renderDetail(data);say("");dialog.scrollTop=0}}
  catch(e){if(valid(task.id)&&e.name!=="AbortError"){host.replaceChildren(card(n("p",e.message)));say(e.message,true)}}finally{if(task.id===serial)loading=false}
 }
 function stopPresence(){clearInterval(presenceTimer);presenceTimer=null;presenceController?.abort();presenceController=null;visibleMembers.clear();loading=false;}
 function open(id){if(!["moderator","admin","master"].includes(role()))return false;if(!dialog.open)dialog.showModal();if(presenceTimer===null)presenceTimer=setInterval(refreshPresence,10000);host.replaceChildren();if(id)loadDetail(id);else loadList(1);return true}
 function close(){if(!dialog.open)return false;serial++;controller?.abort();stopPresence();dialog.close();say("");return true}
 closeButton.onclick=close;dialog.addEventListener("close",()=>{if(!dialog.open){serial++;controller?.abort();stopPresence()}});
 return {open,close,selected:()=>selected};
}
const api={mount,canManage,roleLabels,presenceLabel};root.AxtModerationView=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
