(function(root){"use strict";
function mount(host,opts){
 const doc=opts.document||document,kind=opts.kind;
 let closed=false,busy=false,data=null,results=[],timer=null;
 const el=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
 const page=el("div",null,"beta-page"),body=el("div",null,"beta-body"),message=el("p","","beta-status");
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=fn;return b};
 const heading=(name,description)=>{const h=el("header",null,"beta-hero");h.append(el("h2",name),el("p",description));return h};
 const section=(name)=>{const s=el("section",null,"beta-section");s.append(el("h3",name));body.append(s);return s};
 const row=(s,name,desc)=>{const r=el("div",null,"beta-row"),text=el("div",null,"beta-copy");text.append(el("strong",name),el("small",desc));r.append(text);s.append(r);return r};
 const controls=(r,...buttons)=>{const actions=el("div",null,"beta-actions");actions.append(...buttons);r.append(actions)};
 async function operation(fn,renderAfter=true){if(busy||closed)return;busy=true;message.textContent="Wird geladen …";try{await fn();if(!closed){message.textContent="";if(renderAfter)render()}}catch(e){if(!closed)message.textContent=e.message||"Online-Dienst nicht erreichbar."}finally{busy=false}}
 const request=(action,args)=>opts.request(action,args||{});
 async function load(){return operation(async()=>{data=await request(kind==="friends"?"friendState":"progress")})}
 function action(label,cmd,args,join=false){return button(label,()=>operation(async()=>{const result=await request(cmd,args);if(closed)return;if(join&&result.room){opts.onRoom(result.room);return}data=result;opts.onChange?.(result)}))}
 const bar=(r,value,total)=>{const track=el("div",null,"xp-track beta-track"),fill=el("div");fill.style.width=(100*Math.min(value,total)/total)+"%";track.append(fill);r.append(track)};
 let query=null;
 if(kind==="friends"){
  page.append(heading("Gefährten","Finde Spieler, knüpfe Freundschaften und lade sie an deine Tafel ein."));
  const search=el("form",null,"beta-search");query=el("input");query.placeholder="Spielername suchen";query.maxLength=24;query.minLength=2;query.required=true;const submit=el("button","🔍","beta-search-button");submit.type="submit";submit.title="Spieler suchen";submit.ariaLabel="Spieler suchen";query.ariaLabel="Spielername";search.append(query,submit);search.onsubmit=e=>{e.preventDefault();operation(async()=>{const response=await opts.search(query.value.trim());results=response.players||[]})};page.append(search)
 }else page.append(kind==="missions"?heading("Aufträge der Jarle","Tägliche und wöchentliche Aufgaben. Fortschritt wird bei der Synchronisierung gezählt."):heading("Schätze der Nordsee","Levelbelohnungen und zusätzliches Silber abholen."));
 page.append(message,body,button("Aktualisieren",load));if(kind==="rewards")page.append(button("Sammlung öffnen",opts.onCollection));host.replaceChildren(page);
 function render(){
  if(closed)return;body.replaceChildren();
  if(!data)return;
  if(kind==="friends"){
   const found=section("Spielersuche");if(!results.length)found.append(el("p","Suche nach einem Namen."));
   for(const p of results){const known=[...data.friends,...data.incoming,...data.outgoing].some(x=>x.id===p.id);const r=row(found,p.name,known?"Bereits verbunden oder angefragt":"Spieler");if(!known)controls(r,action("Anfrage senden","friendRequest",{targetId:p.id}))}
   const incoming=section("Freundschaftsanfragen");if(!data.incoming.length)incoming.append(el("p","Keine neuen Anfragen."));for(const p of data.incoming)controls(row(incoming,p.name,"Möchte dein Freund werden"),action("Annehmen","friendRespond",{targetId:p.id,accept:true}),action("Ablehnen","friendRespond",{targetId:p.id,accept:false}));
   const out=section("Gesendet");if(!data.outgoing.length)out.append(el("p","Keine offenen Anfragen."));for(const p of data.outgoing)controls(row(out,p.name,"Ausstehend"),action("Zurückziehen","friendRemove",{targetId:p.id}));
   const invites=section("Partie-Einladungen");if(!data.invites.length)invites.append(el("p","Keine Einladungen."));for(const i of data.invites)controls(row(invites,i.from.name,"Private Partie"),action("Beitreten","friendInvitation",{id:i.id,accept:true},true),action("Ablehnen","friendInvitation",{id:i.id,accept:false}));
   const friends=section("Freunde · "+data.friends.length);if(!data.friends.length)friends.append(el("p","Noch keine Freunde. Suche nach Spielern."));for(const p of data.friends){const r=row(friends,p.name,p.online?"● Kürzlich online":"○ Offline");controls(r,action("Einladen","friendInvite",{targetId:p.id},true),button("Entfernen",()=>{if(opts.confirm("Freundschaft mit "+p.name+" beenden?"))operation(async()=>{data=await request("friendRemove",{targetId:p.id})})}))}
  }else if(kind==="missions"){
   for(const [key,name] of [["day","Tagesmissionen"],["week","Wochenmissionen"]]){
    const s=section(name);for(const m of data.missions.filter(m=>m.kind===key)){
     const r=row(s,m.name,m.progress+" / "+m.goal+" · "+m.coins+" Silber · "+m.xp+" EP");bar(r,m.progress,m.goal);
     const b=action(m.claimed?"Abgeholt":"Abholen","claimProgress",{kind:"mission",id:m.id,period:m.period});b.disabled=m.claimed||m.progress<m.goal;controls(r,b)
    }
   }
  }else{
   const s=section("Levelbelohnungen");for(const r of data.levels){const line=row(s,r.name,"Level "+r.level+" · "+r.coins+" Silber · "+(r.unlocked?"Freigeschaltet":"Gesperrt"));const b=action(r.claimed?"Abgeholt":"Silber abholen","claimProgress",{kind:"level",id:r.id});b.disabled=r.claimed||!r.unlocked;controls(line,b)}
   const next=data.levels.find(r=>!r.unlocked);if(next)body.append(el("p","Nächste Belohnung: "+next.name+" · Level "+next.level));
  }
 }
 if(!opts.hasAccount){message.textContent="Bitte online anmelden, um diesen Bereich zu verwenden.";return {destroy(){closed=true},ready:Promise.resolve()}}
 const ready=load();if(kind==="friends")timer=setInterval(()=>{if(!closed&&!busy&&doc.activeElement!==query)load()},15000);
 return {ready,destroy(){closed=true;clearInterval(timer)}};
}
root.AxtBetaView={mount};if(typeof module!=="undefined")module.exports=root.AxtBetaView;
})(globalThis);
