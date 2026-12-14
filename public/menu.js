(()=>{"use strict";
const $=id=>document.getElementById(id);
let screen="splash";
const preferenceKey="axt-klaue-preferences-v1";
let preferences={coordinates:true,highlights:true};
try{const p=JSON.parse(localStorage.getItem(preferenceKey));if(p&&typeof p==="object"){preferences.coordinates=p.coordinates!==false;preferences.highlights=p.highlights!==false;}}catch{}
function applyPreferences(){document.body.classList.toggle("hide-coordinates",!preferences.coordinates);document.body.classList.toggle("hide-highlights",!preferences.highlights);globalThis.AxtBoard3D?.refresh();}
function store(){try{localStorage.setItem(preferenceKey,JSON.stringify(preferences));}catch{}applyPreferences();}
function show(next){screen=next;$("mainMenu").hidden=next!=="menu";$("menuPanel").hidden=next!=="panel";$("gameScreen").hidden=next!=="game";window.scrollTo(0,0);globalThis.AxtBoard3D?.refresh();}
function appendText(text){const p=document.createElement("p");p.textContent=text;$("panelContent").append(p);}
function addButton(label,action){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=action;$("panelContent").append(b);}
function addSetting(label,key){const row=document.createElement("label");row.className="setting-row";const name=document.createElement("span");name.textContent=label;const input=document.createElement("input");input.type="checkbox";input.checked=preferences[key];input.onchange=()=>{preferences[key]=input.checked;store()};row.append(name,input);$("panelContent").append(row);}
function panel(which){
 const titles={single:"Singleplayer",multi:"Multiplayer",private:"Private Partie",settings:"Einstellungen",credits:"Credits"};
 $("panelTitle").textContent=titles[which];$("panelContent").replaceChildren();
 switch(which){
 case "single":appendText("Der Computergegner befindet sich noch in Entwicklung. Dieser Modus ist in der aktuellen Alpha noch nicht spielbar.");break;
 case "multi":appendText("Online-Multiplayer befindet sich im Aufbau. Cloudflare D1 ist noch nicht verbunden. Die Spielersuche ist derzeit nicht verfügbar.");break;
 case "private":appendText("Spiele mit einem Freund am selben Gerät. Online-Einladungen und Partiecodelobbys sind noch nicht verfügbar.");addButton("Lokales Duell starten / fortsetzen",()=>show("game"));break;
 case "settings":addSetting("Feldkoordinaten anzeigen","coordinates");addSetting("Gültige Züge hervorheben","highlights");appendText("Die Einstellungen werden auf diesem Gerät gespeichert.");addButton("Standardeinstellungen wiederherstellen",()=>{preferences={coordinates:true,highlights:true};store();panel("settings")});break;
 case "credits":appendText("Axt & Klaue");appendText("Entwicklung und Veröffentlichung: Donnerfaust Interactive");appendText("Eigenständiges nordisches Strategiespiel, inspiriert von historischen Tafl-Spielen und fiktionalen Strategiebrettern.");appendText("Android Alpha 0.1.2");break;
 }
 show("panel");
}
document.querySelectorAll("[data-panel]").forEach(b=>b.onclick=()=>panel(b.dataset.panel));
$("panelBack").onclick=()=>show("menu");$("home").onclick=()=>show("menu");
globalThis.AxtMenuBack=()=>{if(screen==="game"||screen==="panel"){if($("help").open){$("help").close();return true}show("menu");return true}return screen==="splash";};
applyPreferences();
setTimeout(()=>{$("mtrw-content-warning").hidden=true;show("menu");},2400);
})();