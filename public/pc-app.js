(function(root){"use strict";
const ORIGIN="https://democrat---the-game.donnergardfollowers.workers.dev";
// iPadOS desktop-class Safari identifies as a Mac. Touch points distinguish it
// from an actual Mac without introducing a second account or server.
function isIOS(nav){
 return /iPad|iPhone|iPod/i.test(nav.userAgent||"")||
  (/Mac/i.test(nav.platform||"")&&Number(nav.maxTouchPoints)>1);
}
function isInstalled(nav,media){return nav.standalone===true||media("(display-mode: standalone)").matches;}
const IOS_STEPS="Öffne Axt & Klaue in Safari. Tippe auf Teilen, dann auf „Zum Home-Bildschirm“ (ggf. unter „Aktionen bearbeiten“). Aktiviere „Als Web-App öffnen“, falls angeboten, und tippe auf „Hinzufügen“. Öffne anschließend das neue Symbol und melde dich mit deinem bestehenden Spielerkonto an.";
const PC_STEPS="In Chrome oder Edge: Öffne das Browsermenü und wähle „App installieren“ bzw. „Diese Website als App installieren“. Danach startet Axt & Klaue über das Startmenü oder den Desktop.";
function mount(){
 if(location.origin!==ORIGIN)return;
 const ios=isIOS(navigator);
 const manifest=document.createElement("link");manifest.rel="manifest";manifest.href="/pc-manifest.json";document.head.append(manifest);
 const icon=document.createElement("link");icon.rel="icon";icon.href="/pc-icon-192.png";document.head.append(icon);
 if(ios){
  document.documentElement.classList.add("ios-web-app");
  const viewport=document.querySelector('meta[name="viewport"]');
  if(viewport&&!viewport.content.includes("viewport-fit"))viewport.content+=", viewport-fit=cover";
  const appleIcon=document.createElement("link");appleIcon.rel="apple-touch-icon";appleIcon.href="/pc-icon-192.png";document.head.append(appleIcon);
  for(const [name,content] of [["apple-mobile-web-app-capable","yes"],["apple-mobile-web-app-title","Axt & Klaue"],["apple-mobile-web-app-status-bar-style","black-translucent"]]){
   const meta=document.createElement("meta");meta.name=name;meta.content=content;document.head.append(meta);
  }
 }
 let promptEvent=null,installed=isInstalled(navigator,matchMedia);
 const targets=[document.getElementById("pcInstallLogin"),document.getElementById("pcInstallMenu")].filter(Boolean);
 const message=document.getElementById("pcInstallHelp");
 if(ios){if(targets[0])targets[0].textContent="Auf iPhone / iPad installieren";const menu=document.getElementById("pcInstallMenu");if(menu){menu.textContent="iOS";menu.setAttribute("aria-label","Axt & Klaue auf iPhone oder iPad installieren");}}
 const update=()=>{for(const button of targets)button.hidden=installed||(!ios&&!matchMedia("(hover: hover) and (pointer: fine)").matches);if(message)message.hidden=true;};
 const help=()=>{
  const steps=ios?IOS_STEPS:PC_STEPS;
  if(message&&!document.getElementById("loginScreen")?.hidden){message.textContent=steps;message.hidden=false;message.scrollIntoView({block:"nearest"});}
  else alert(steps);
 };
 const install=async()=>{
  // Safari offers no programmatic installation dialog. Never imitate a native installer.
  if(ios||!promptEvent){help();return}
  const event=promptEvent;promptEvent=null;
  try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==="accepted"){installed=true;update();}}catch{help()}
 };
 for(const button of targets)button.addEventListener("click",install);
 window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();promptEvent=event;update()});
 window.addEventListener("appinstalled",()=>{installed=true;promptEvent=null;update()});
 function checkInstalled(){if(isInstalled(navigator,matchMedia)!==installed){installed=isInstalled(navigator,matchMedia);update();}}
 // Safari can restore a page from its back-forward cache.
 window.addEventListener("pageshow",checkInstalled);
 update();
 const installMode=new URLSearchParams(location.search).get("install");
 if(((installMode==="ios"&&ios)||(installMode==="1"&&!ios))&&!installed){
  const button=targets[0];
  if(button&&!button.hidden){if(!ios)button.textContent="Axt & Klaue jetzt installieren";button.scrollIntoView({block:"nearest"});}
  // Login is revealed by menu.js after the startup screen.
  if(ios&&message){
   message.textContent=IOS_STEPS;
   message.hidden=false;
  }
 }
 // Static game resources only. API and account requests always go to the server.
 if("serviceWorker" in navigator)navigator.serviceWorker.register("/pc-sw.js",{scope:"/",updateViaCache:"none"}).catch(error=>console.warn("App-Installation:",error));
}
if(typeof document!=="undefined")mount();
if(typeof module!=="undefined")module.exports={ORIGIN,isIOS,isInstalled,IOS_STEPS};
})(globalThis);
