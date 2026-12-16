(function(root){"use strict";
function mount({load,friend,canMessage,onMessage,ownProfile,ownOptions,onOwnNavigate,onModerate}){
 const dialog=document.getElementById("playerCardDialog"),host=document.getElementById("playerCardContent"),closeButton=document.getElementById("playerCardClose"),title=document.getElementById("playerCardTitle");
 let generation=0,controller=null;
 const n=(tag,text)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;return a};
 function render(p,version,actionStatus="",busy=false){
  const self=ownProfile?.()?.id===p.id;
  if(self){
   const profile=ownProfile(),options=ownOptions(profile);
   title.textContent="Mein Profil";
   root.AxtProfileView.mount(host,profile,{...options,onCollection:()=>navigate("collection"),onRewards:()=>navigate("rewards"),onLogout:()=>navigate("logout")});
   return;
  }
  title.textContent="Spielerprofil";
  const privateDisabled=!canMessage()||!p.privateAllowed;
  const options={public:true,title:p.equipmentNames?.title||"Wanderer",frameName:p.equipmentNames?.frame||"Standard",bannerName:p.equipmentNames?.banner||"Standard",avatarName:p.equipmentNames?.avatar||"Standard",clan:p.clan,staffRole:p.staffRole,canModerate:p.canModerate,onModerate:()=>onModerate?.(p.id),statsSource:p.profileSynced?"local":"online",
   friendLabel:p.friendship==="accepted"?"Bereits befreundet":p.friendship==="outgoing"?"Anfrage gesendet":p.friendship==="incoming"?"Anfrage annehmen":"Als Freund hinzufügen",
   friendDisabled:busy||["accepted","outgoing"].includes(p.friendship),messageDisabled:privateDisabled,
   actionHint:privateDisabled?"Private Nachrichten sind außerhalb einer laufenden Partie verfügbar.":"",actionStatus,
   onFriend:async()=>{
    if(busy||["accepted","outgoing"].includes(p.friendship))return;
    render(p,version,"",true);
    try{await friend(p.friendship==="incoming"?"friendRespond":"friendRequest",{targetId:p.id,...(p.friendship==="incoming"?{accept:true}:{})});if(version!==generation||!dialog.open)return;p.friendship=p.friendship==="incoming"?"accepted":"outgoing";render(p,version)}
    catch(e){if(version===generation&&dialog.open)render(p,version,e.message||"Anfrage fehlgeschlagen.")}
   },
   onMessage:()=>{if(canMessage()&&p.privateAllowed){close();onMessage(p)}}
  };
  const formatted={...p,onlineAccount:true,xp:p.xp??Math.max(0,(p.level||1)-1)*100,...(!p.profileSynced?p.onlineStats:{})};
  root.AxtProfileView.mount(host,formatted,options);
 }
 function navigate(where){close();onOwnNavigate?.(where)}
 async function open(id){
  if(typeof id!=="string"||!id)return;controller?.abort();controller=new AbortController();const version=++generation;
  title.textContent="Spielerprofil";host.replaceChildren(n("p","Spielerprofil wird geladen …"));if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
  if(ownProfile?.()?.id===id){render(ownProfile(),version);return}
  try{const data=await load(id,controller.signal);if(version===generation&&dialog.open)render(data.profile,version)}catch(e){if(version===generation&&e.name!=="AbortError")host.replaceChildren(n("p",e.message||"Profil nicht verfügbar."))}
 }
 function close(){if(!dialog.open)return false;dialog.close();generation++;controller?.abort();return true}
 closeButton.onclick=close;dialog.addEventListener("close",()=>{if(!dialog.open){generation++;controller?.abort()}});
 return {open,close};
}
root.AxtPlayerCard={mount};if(typeof module!=="undefined")module.exports=root.AxtPlayerCard;
})(globalThis);
