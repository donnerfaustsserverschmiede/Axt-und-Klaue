(function(root){"use strict";
function mount({load,friend,canMessage,onMessage}){
 const dialog=document.getElementById("playerCardDialog"),host=document.getElementById("playerCardContent"),closeButton=document.getElementById("playerCardClose");
 let generation=0,controller=null;
 const n=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
 const button=(label,fn)=>{const b=n("button",label,"player-card-action");b.type="button";b.onclick=fn;return b};
 function render(p,version){
  const card=n("article",null,"player-public-card"),hero=n("div",null,"player-public-hero"),emblem=n("span","ᛟ","player-public-emblem"),name=n("div");name.append(n("h3",p.name),n("p","Level "+p.level),n("p",p.clan?("["+p.clan.tag+"] "+p.clan.name):"Kein Clan"));hero.append(emblem,name);card.append(hero);
  const stats=n("div",null,"player-public-grid");for(const [label,value] of [["Online-Partien",p.onlineStats?.played],["Siege",p.onlineStats?.wins],["Niederlagen",p.onlineStats?.losses],["Remis",p.onlineStats?.draws]]){const box=n("div");box.append(n("strong",String(value??0)),n("small",label));stats.append(box)}card.append(stats);
  const actions=n("div",null,"player-public-actions"),status=n("p","","player-public-status");
  if(p.friendship!=="self"){
   const f=button(p.friendship==="accepted"?"Bereits befreundet":p.friendship==="outgoing"?"Anfrage gesendet":p.friendship==="incoming"?"Anfrage annehmen":"Freund hinzufügen",async()=>{
    f.disabled=true;try{await friend(p.friendship==="incoming"?"friendRespond":"friendRequest",{targetId:p.id,...(p.friendship==="incoming"?{accept:true}:{})});if(version!==generation)return;p.friendship=p.friendship==="incoming"?"accepted":"outgoing";render(p,version)}catch(e){if(version===generation){status.textContent=e.message;f.disabled=false}}
   });
   f.disabled=["accepted","outgoing"].includes(p.friendship);
   const privateButton=button("Private Nachricht",()=>{if(canMessage()&&p.privateAllowed){dialog.close();onMessage(p)}});
   privateButton.disabled=!canMessage()||!p.privateAllowed;actions.append(f,privateButton);
   if(privateButton.disabled)actions.append(n("small",!canMessage()?"Private Nachrichten sind außerhalb einer Partie verfügbar.":"Spieler ist möglicherweise in einer Partie. Private Nachrichten sind dann gesperrt."));
  }else actions.append(n("p","Dein Spielerprofil"));
  card.append(actions,status);host.replaceChildren(card);
 }
 async function open(id){
  if(typeof id!=="string"||!id)return;controller?.abort();controller=new AbortController();const version=++generation;
  host.replaceChildren(n("p","Spielerprofil wird geladen …"));if(!dialog.open)dialog.showModal();
  try{const data=await load(id,controller.signal);if(version===generation&&dialog.open)render(data.profile,version)}catch(e){if(version===generation&&e.name!=="AbortError")host.replaceChildren(n("p",e.message||"Profil nicht verfügbar."))}
 }
 function close(){if(!dialog.open)return false;dialog.close();generation++;controller?.abort();return true}
 closeButton.onclick=close;dialog.addEventListener("close",()=>{generation++;controller?.abort()});
 return {open,close};
}
root.AxtPlayerCard={mount};
})(globalThis);
