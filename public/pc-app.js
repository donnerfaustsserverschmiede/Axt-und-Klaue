(function(root){"use strict";
const ORIGIN="https://democrat---the-game.donnergardfollowers.workers.dev";
function mount(){
 if(location.origin!==ORIGIN)return;
 const manifest=document.createElement("link");manifest.rel="manifest";manifest.href="/pc-manifest.json";document.head.append(manifest);
 const icon=document.createElement("link");icon.rel="icon";icon.href="/pc-icon-192.png";document.head.append(icon);
 let promptEvent=null,installed=matchMedia("(display-mode: standalone)").matches;
 const targets=[document.getElementById("pcInstallLogin"),document.getElementById("pcInstallMenu")].filter(Boolean);
 const message=document.getElementById("pcInstallHelp");
 const update=()=>{for(const button of targets)button.hidden=installed||!matchMedia("(hover: hover) and (pointer: fine)").matches;if(message)message.hidden=true;};
 const help=()=>{if(message&&!document.getElementById("loginScreen")?.hidden){message.textContent="In Chrome oder Edge: Öffne das Browsermenü und wähle „App installieren“ bzw. „Diese Website als App installieren“. Danach startet Axt & Klaue über das Startmenü oder den Desktop.";message.hidden=false;}else alert("Öffne das Browsermenü in Chrome oder Edge und wähle „App installieren“.");};
 const install=async()=>{if(!promptEvent){help();return}const event=promptEvent;promptEvent=null;try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==="accepted"){installed=true;update();}}catch{help()}};
 for(const button of targets)button.addEventListener("click",install);
 window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();promptEvent=event;update()});
 window.addEventListener("appinstalled",()=>{installed=true;promptEvent=null;update()});
 update();if(new URLSearchParams(location.search).get("install")==="1"&&!installed){const button=targets[0];if(button){button.textContent="Axt & Klaue jetzt installieren";button.scrollIntoView({block:"nearest"});}}
 // Static game resources only. API and account requests always go to the server.
 if("serviceWorker" in navigator)navigator.serviceWorker.register("/pc-sw.js",{scope:"/",updateViaCache:"none"}).catch(error=>console.warn("PC-App-Installation:",error));
}
if(typeof document!=="undefined")mount();
if(typeof module!=="undefined")module.exports={ORIGIN};
})(globalThis);
