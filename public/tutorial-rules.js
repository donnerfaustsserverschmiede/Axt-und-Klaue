(function(root){"use strict";
const E=root.AxtKlaue||(typeof require==="function"?require("./engine.js"):null),VERSION=1;
const tour=[
 {panel:"profile",label:"Profil",text:"Hier siehst du deinen Namen, Level, Erfahrung, Statistik und Ausrüstung."},
 {panel:"news",label:"News",text:"Hier erfährst du Neuigkeiten und kannst online Vorschläge einreichen und abstimmen."},
 {panel:"shop",label:"Händler",text:"Dein Silber kannst du für wechselnde kosmetische Gegenstände ausgeben. Angebote erneuern sich um Mitternacht."},
 {panel:"collection",label:"Sammlung",text:"Hier findest du deine freigeschalteten Rahmen, Banner, Symbole und Titel und kannst sie ausrüsten."},
 {panel:"clans",label:"Clans",text:"Ab Level 5 kannst du einem Clan beitreten oder einen gründen. Gemeinsam erfüllt ihr Aufgaben und schaltet Clanverbesserungen frei."},
 {panel:"ranked",label:"Rangliste",text:"Ab Level 10 kannst du gewertete Online-Partien spielen. Steige von Bronze bis Platin auf."},
 {panel:"missions",label:"Missionen",text:"Erfülle Aufgaben und sammle zusätzliche Belohnungen. Im Menü Belohnungen siehst du auch deine Freischaltungen."},
 {panel:"rewards",label:"Belohnungen",text:"Hier findest du verfügbare und bereits freigeschaltete Belohnungen."},
 {panel:"match",label:"Match starten",text:"Singleplayer spielt sich gegen den Computer, Multiplayer gegen andere Spieler. Private Partien sind für Freunde. Freunde und Einstellungen findest du oben im Hauptmenü. Jetzt üben wir gemeinsam!"}
];
const lessons=[
 {type:"move",id:"axe",x:7,y:9,title:"Kriegsaxt aufnehmen",text:"Blau beginnt! Tippe auf den markierten Krieger H11 und danach auf H10 mit der Kriegsaxt. Krieger ziehen bis zu drei Felder geradeaus.",success:"Die Kriegsaxt gehört jetzt deinem Krieger."},
 {type:"move",id:"axe",x:7,y:8,title:"Gegner einkesseln",text:"Ziehe den Axtträger von H10 nach H9. Zusammen mit dem Krieger auf F9 schließt du den roten Krieger auf G9 ein. Zwei direkt angrenzende eigene Landfiguren schlagen ihn automatisch; auch über Eck.",success:"Der gegnerische Krieger wurde geschlagen."},
 {type:"sail",id:"ship",x:5,y:11,title:"Über das Meer",text:"Wähle das Königsschiff H12 und fahre nach F12. Das Königsschiff zieht bis zu zwei Wasserfelder, das Langschiff bis zu drei. Ein- und Aussteigen ist jeweils ein Zug.",success:"Das Schiff ist am neuen Anlegeplatz."},
 {type:"strike",id:"dragon",x:2,y:5,target:"enemyship",title:"Drachenangriff",ability:"Drache",text:"Drücke zuerst Drache, dann das rote Schiff auf C6. Ein Drache kann ein angrenzendes Schiff unabhängig von seiner Besatzung versenken; bis zu drei direkte Angriffe pro Partie.",success:"Das Schiff wurde versenkt."},
 {type:"betray",id:"traitor",x:4,y:6,target:"rew",title:"Verrat",ability:"Verräter",text:"Drücke Verräter und tippe auf den roten Krieger E7. Der Verräter opfert sich und der Krieger wechselt zu Blau. Der Komplize kann das ebenfalls einmal.",success:"Der Krieger kämpft jetzt für Blau."},
 {type:"move",id:"flank",x:8,y:6,title:"Den Jarl umstellen",text:"Ziehe den Krieger von I8 nach I7. Für den Sieg musst du den gegnerischen Jarl mit zwei direkt benachbarten Landfiguren umstellen; mindestens eine trägt eine Axt.",success:"Der erste Krieger steht neben dem roten Jarl."},
 {type:"move",id:"axe",x:7,y:7,title:"Der entscheidende Zug",text:"Ziehe den Axtträger von H9 nach H8. Zwei deiner Landfiguren grenzen dann direkt an den roten Jarl. So gewinnst du!",success:"Der Jarl wurde besiegt!"}
];
const same=(a,b)=>!!a&&a.type===b.type&&a.id===b.id&&a.x===b.x&&a.y===b.y&&(a.target||"")===(b.target||"");
const actionFor=l=>({type:l.type,id:l.id,x:l.x,y:l.y,...(l.target?{target:l.target}:{})});
function initial(){
 const s=E.initial(),p=(id,kind,side,x,y)=>({id,kind,side,x,y});
 s.pieces=[p("bj","jarl","blue",7,14),p("rj","jarl","red",7,6),p("axe","warrior","blue",7,10),p("support","warrior","blue",5,8),p("flank","warrior","blue",8,7),p("enemy","warrior","red",6,8),p("ship","kingship","blue",7,11),p("dragon","dragon","blue",2,4),p("enemyship","kingship","red",2,5),p("rd","dragon","red",10,1),p("traitor","traitor","blue",4,7),p("rew","warrior","red",4,6)];
 s.axes=[{id:"tutorial-axe",side:"blue",x:7,y:9,carrier:null}];s.repetitions={[E.key(s)]:1};return s;
}
function advance(state,index,action){
 const lesson=lessons[index];if(!lesson||state.turn!=="blue"||state.winner||!same(action,lesson))throw Error("Folge der markierten Übungsaufgabe.");
 const list=lesson.type==="betray"?E.betrayal(state):E.actions(state,lesson.id);
 const legal=list.find(a=>same(a,action));if(!legal)throw Error("Ungültiger Übungszug.");
 const blue=E.apply(state,legal);if(index===lessons.length-1){if(blue.winner!=="blue")throw Error("Übung nicht gewonnen.");return {blue,state:blue};}
 if(blue.winner)throw Error("Übung zu früh beendet.");
 const red=E.actions(blue,"rd").find(a=>a.type==="move"&&a.x===10&&a.y===(index%2===0?2:1));if(!red)throw Error("Computerzug nicht verfügbar.");
 const next=E.apply(blue,red);if(next.winner||next.turn!=="blue")throw Error("Übung unterbrochen.");return {blue,state:next};
}
function replay(moves=[]){if(!Array.isArray(moves)||moves.length>lessons.length)throw Error("Ungültiger Übungsfortschritt.");let s=initial();for(let i=0;i<moves.length;i++)s=advance(s,i,moves[i]).state;return s;}
function validateProof(proof){try{return proof?.version===VERSION&&proof.tour===tour.length&&Array.isArray(proof.moves)&&proof.moves.length===lessons.length&&replay(proof.moves).winner==="blue";}catch{return false;}}
function progress(raw){let index=Number.isInteger(raw?.tour)?Math.max(0,Math.min(tour.length,raw.tour)):0;let moves=[];if(index===tour.length){try{replay(raw.moves);moves=raw.moves.map(a=>actionFor(a));}catch{}}return {tour:index,moves};}
const api={VERSION,tour,lessons,actionFor,initial,advance,replay,validateProof,progress};root.AxtTutorialRules=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
