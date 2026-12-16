(function(root){"use strict";
const ORIGIN="https://democrat---the-game.donnergardfollowers.workers.dev";
// iPadOS desktop-class Safari identifies as a Mac.
function isIOS(nav){
 return /iPad|iPhone|iPod/i.test(nav.userAgent||"")||
  (/Mac/i.test(nav.platform||"")&&Number(nav.maxTouchPoints)>1);
}
function isInstalled(nav,media){return nav.standalone===true||media("(display-mode: standalone)").matches;}
const IOS_STEPS="Öffne Axt & Klaue in Safari. Tippe auf Teilen, dann auf „Zum Home-Bildschirm“ (ggf. unter „Aktionen bearbeiten“). Aktiviere „Als Web-App öffnen“, falls angeboten, und tippe auf „Hinzufügen“. Öffne anschließend das neue Symbol und melde dich mit deinem bestehenden Spielerkonto an.";
function mount(){
 if(location.origin!==ORIGIN)return;
 const targets=[document.getElementById("pcInstallLogin"),document.getElementById("pcInstallMenu")].filter(Boolean);
 const message=document.getElementById("pcInstallHelp");
 const icon=document.createElement("link");icon.rel="icon";icon.href="/pc-icon-192.png";document.head.append(icon);
 // Desktop remains a normal browser game. Only iOS/iPadOS is offered as an
 // installed web app; the Android APK shell never enters this hosted setup.
 if(!isIOS(navigator)){
  for(const button of targets)button.hidden=true;
  if(message)message.hidden=true;
  // Retire only our previous desktop app's worker, without deleting local
  // account data, saved games, or any unrelated service-worker registration.
  if(navigator.serviceWorker?.getRegistration)navigator.serviceWorker.getRegistration("/").then(reg=>{
   if(reg?.scope===ORIGIN+"/"&&[reg.active,reg.waiting,reg.installing].some(worker=>worker?.scriptURL===ORIGIN+"/pc-sw.js"))return reg.unregister();
  }).catch(error=>console.warn("Browser-Modus:",error));
  return;
 }
 const manifest=document.createElement("link");manifest.rel="manifest";manifest.href="/pc-manifest.json";document.head.append(manifest);
 document.documentElement.classList.add("ios-web-app");
 const viewport=document.querySelector('meta[name="viewport"]');
 if(viewport&&!viewport.content.includes("viewport-fit"))viewport.content+=", viewport-fit=cover";
 const appleIcon=document.createElement("link");appleIcon.rel="apple-touch-icon";appleIcon.href="/pc-icon-192.png";document.head.append(appleIcon);
 for(const [name,content] of [["apple-mobile-web-app-capable","yes"],["apple-mobile-web-app-title","Axt & Klaue"],["apple-mobile-web-app-status-bar-style","black-translucent"]]){
  const meta=document.createElement("meta");meta.name=name;meta.content=content;document.head.append(meta);
 }
 let installed=isInstalled(navigator,matchMedia);
 const login=document.getElementById("pcInstallLogin"),menu=document.getElementById("pcInstallMenu");
 if(login)login.textContent="Auf iPhone / iPad installieren";
 if(menu){menu.textContent="iOS";menu.setAttribute("aria-label","Axt & Klaue auf iPhone oder iPad installieren");}
 const update=()=>{for(const button of targets)button.hidden=installed;if(message)message.hidden=true;};
 const help=()=>{
  if(message&&!document.getElementById("loginScreen")?.hidden){message.textContent=IOS_STEPS;message.hidden=false;message.scrollIntoView({block:"nearest"});}
  else alert(IOS_STEPS);
 };
 // Safari's installation is always initiated by the player through its share menu.
 for(const button of targets)button.addEventListener("click",help);
 window.addEventListener("pageshow",()=>{const next=isInstalled(navigator,matchMedia);if(next!==installed){installed=next;update();}});
 update();
 if(new URLSearchParams(location.search).get("install")==="ios"&&!installed&&message){message.textContent=IOS_STEPS;message.hidden=false;}
 if("serviceWorker" in navigator)navigator.serviceWorker.register("/pc-sw.js",{scope:"/",updateViaCache:"none"}).catch(error=>console.warn("iOS-App-Installation:",error));
}
if(typeof document!=="undefined")mount();
if(typeof module!=="undefined")module.exports={ORIGIN,isIOS,isInstalled,IOS_STEPS};
})(globalThis);
