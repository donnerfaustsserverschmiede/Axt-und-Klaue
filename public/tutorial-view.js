(function(root){"use strict";
const R=root.AxtTutorialRules,E=root.AxtKlaue;
function mount(options){
 const doc=options.document||document,guide=doc.getElementById("tutorialGuide"),practice=doc.getElementById("tutorialPractice");
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;},btn=(text,action,cls)=>{const b=el("button",text,cls);b.type="button";b.onclick=action;return b;};
 let saved=R.progress(options.progress),state=R.replay(saved.moves),stage="tour",opened=false,activeTarget=null,selected=false,busy=false,closed=false,notice="",timer=null;
 function persist(){options.saveProgress({tour:saved.tour,moves:[...saved.moves]});}
 function clearTarget(){activeTarget?.classList.remove("tutorial-target");activeTarget=null;}
 function portrait(){const n=el("div",null,"tutorial-jarl");n.setAttribute("role","img");n.setAttribute("aria-label","Jarl Eirik");return n;}
 function speech(text,step){const row=el("div",null,"tutorial-speech"),copy=el("div",null,"tutorial-bubble");copy.append(el("small",step),el("strong","Jarl Eirik"),el("p",text));row.append(portrait(),copy);return row;}
 function clickGuard(e){if(closed||stage!=="tour"||guide.contains(e.target))return;if(!opened&&activeTarget&&activeTarget.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();openStep();return;}}
 doc.addEventListener("click",clickGuard,true);doc.body.classList.add("tutorial-running");
 function renderTour(){if(closed)return;stage="tour";clearTarget();guide.hidden=false;guide.replaceChildren();practice.hidden=true;
  const step=R.tour[saved.tour];if(!step){startPractice();return;}
  doc.body.classList.add("tutorial-tour");
  const intro=saved.tour===0?"Sei gegrüßt! Ich bin Jarl Eirik. Ich zeige dir die Tafel von Axt & Klaue. ":"";
  guide.append(speech(opened?step.text:intro+"Tippe auf das gold markierte Menü „"+step.label+"“.","Einführung · "+(saved.tour+1)+" / "+R.tour.length));
  if(opened)guide.append(btn(saved.tour===R.tour.length-1?"Test-Match starten":"Weiter",nextStep,"tutorial-primary"));
  else {activeTarget=doc.querySelector('#mainMenu [data-panel="'+step.panel+'"]');activeTarget?.classList.add("tutorial-target");guide.append(btn("„"+step.label+"“ öffnen",openStep,"tutorial-primary"));requestAnimationFrame(()=>{if(!closed&&!opened&&activeTarget&&!doc.getElementById("mainMenu").hidden)activeTarget.scrollIntoView({block:"center",inline:"nearest",behavior:"auto"});});}guide.append(btn("Tutorial später fortsetzen",()=>options.pause(),"tutorial-pause"));
 }
 function openStep(){if(opened||closed)return;const step=R.tour[saved.tour];if(!step)return;opened=true;clearTarget();options.openPanel(step.panel);renderTour();}
 function nextStep(){if(!opened||closed)return;saved.tour++;persist();opened=false;if(saved.tour===R.tour.length){startPractice();return;}options.showMenu();renderTour();}
 function startPractice(){if(closed)return;stage="practice";clearTarget();guide.hidden=true;doc.body.classList.remove("tutorial-tour");doc.body.classList.add("tutorial-practice-mode");options.showPractice();practice.hidden=false;state=R.replay(saved.moves);renderPractice();}
 function selectUnit(){if(busy||closed)return;selected=true;notice="";renderPractice();}
 function renderPractice(){if(closed)return;practice.replaceChildren();const index=saved.moves.length,lesson=R.lessons[index],done=index===R.lessons.length;
  const head=el("header",null,"tutorial-practice-head");head.append(el("h1","Test-Match"),el("small",done?"Übung abgeschlossen":"Blau · Trainingsaufgabe "+(index+1)+" / "+R.lessons.length));practice.append(head);
  if(done){const finish=el("section",null,"tutorial-finish");finish.append(speech("Du hast das Tutorial erfolgreich abgeschlossen! Du kennst nun die Grundlagen unserer Tafel. Möge der Donner dich begleiten. Viel Glück, Jarl! Deine Belohnung: 60 EP und 15 Silber.","Sieg · Ausbildung abgeschlossen"),btn(busy?"Belohnung wird gespeichert …":"Belohnung erhalten & Spiel freischalten",async()=>{if(busy||closed)return;busy=true;renderPractice();try{await options.complete({version:R.VERSION,tour:saved.tour,moves:[...saved.moves]});}catch(e){busy=false;notice=e.message||"Speichern fehlgeschlagen. Bitte erneut versuchen.";renderPractice();}},"tutorial-primary"));if(notice&&!busy)finish.append(el("p",notice,"tutorial-feedback"));if(!busy)finish.append(btn("Später abschließen",()=>options.pause(),"tutorial-pause"));practice.append(finish);return;}
  const grid=el("div",null,"tutorial-board");grid.setAttribute("aria-label","Übungsbrett, 15 mal 15 Felder");
  const unit=lesson&&E.get(state,lesson.id);
  for(let y=0;y<E.N;y++)for(let x=0;x<E.N;x++){
   const p=E.at(state,x,y),axe=state.axes.find(a=>!a.carrier&&a.x===x&&a.y===y),source=!!lesson&&!lesson.ability&&p?.id===lesson.id,target=!!lesson&&lesson.x===x&&lesson.y===y,mark=!busy&&(selected?target:source);
   const coord=String.fromCharCode(65+x)+(y+1),b=btn("",()=>{if(busy||closed)return;if(source&&!selected)selectUnit();else if(target&&selected)perform();else{notice=lesson?.ability&&!selected?"Wähle zuerst die markierte Fähigkeit.":"Tippe auf das gold markierte Feld.";renderPractice();}},"tutorial-cell "+(E.land(x,y)?(E.forest(x,y)?"wood":"ground"):"sea")+(mark?" tutorial-cell-target":"")+(selected&&source?" tutorial-cell-selected":""));
   b.setAttribute("aria-label",coord+(p?" · "+E.names[p.kind]+" "+E.color(p.side):axe?" · Kriegsaxt":"")+(mark?" · nächster Schritt":""));b.disabled=busy;
   if(p){const token=el("span",({jarl:"♛",warrior:"●",dragon:"♞",traitor:"◆",accomplice:"◈",longship:"⛵",kingship:"♜"})[p.kind],"tutorial-token "+p.side);if(state.axes.some(a=>a.carrier===p.id))token.append(el("small","🪓"));b.append(token);}else if(axe)b.append(el("span","🪓","tutorial-axe"));
   if(x===0||y===0)b.append(el("small",x===0?String(y+1):String.fromCharCode(65+x),"tutorial-coordinate"));grid.append(b);
  }
  const game=el("div",null,"tutorial-practice-layout"),info=el("section",null,"tutorial-practice-info");
  info.append(speech(busy?"Der Computer führt seinen Übungszug aus …":lesson?.text||"Der gegnerische Jarl wurde besiegt.","Test-Match · "+Math.min(index+1,R.lessons.length)+" / "+R.lessons.length));
  if(notice)info.append(el("p",notice,"tutorial-feedback"));
  if(lesson&&!busy){if(lesson.ability&&!selected)info.append(btn(lesson.ability+" aktivieren",selectUnit,"tutorial-primary"));else if(!selected&&unit)info.append(btn(E.names[unit.kind]+" "+String.fromCharCode(65+unit.x)+(unit.y+1)+" auswählen",selectUnit,"tutorial-primary"));else if(selected)info.append(btn("Ziel "+String.fromCharCode(65+lesson.x)+(lesson.y+1)+" bestätigen",perform,"tutorial-primary"));}
  const status=el("p",busy?"Rot ist am Zug":"Du bist am Zug · Blau","tutorial-turn");status.setAttribute("role","status");info.append(status,btn("Tutorial pausieren",()=>{if(!busy)options.pause();},"tutorial-pause"));
  game.append(grid,info);practice.append(game);
 }
 function perform(){if(busy||closed||!selected)return;const index=saved.moves.length,lesson=R.lessons[index],action=R.actionFor(lesson);let result;try{result=R.advance(state,index,action);}catch(e){notice=e.message;renderPractice();return;}busy=true;selected=false;state=result.blue;notice=lesson.success;root.AxtSound?.playMove(action);renderPractice();timer=setTimeout(()=>{if(closed)return;state=result.state;saved.moves.push(action);persist();busy=false;selected=false;renderPractice();},index===R.lessons.length-1?350:550);}
 function destroy(){if(closed)return;closed=true;clearTimeout(timer);clearTarget();guide.hidden=true;practice.hidden=true;guide.replaceChildren();practice.replaceChildren();doc.body.classList.remove("tutorial-running","tutorial-tour","tutorial-practice-mode");doc.removeEventListener("click",clickGuard,true);}
 if(saved.tour===R.tour.length)startPractice();else renderTour();
 return {destroy,screenChanged(next){if(stage==="tour"&&(next==="menu"||next==="panel"))renderTour();},back(){if(!busy)options.pause();return true;}};
}
root.AxtTutorialView={mount};if(typeof module!=="undefined")module.exports={mount};
})(globalThis);
