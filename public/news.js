(function(root){"use strict";
const cacheKey="axt-klaue-news-v1",zone="Europe/Berlin";
const dateFormatter=new Intl.DateTimeFormat("de-DE",{timeZone:zone,day:"2-digit",month:"long",year:"numeric"});
const stampFormatter=new Intl.DateTimeFormat("de-DE",{timeZone:zone,day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});
function dateValue(value){
 if(typeof value!=="string"||!value.trim())return null;
 let v=value.trim();
 if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(v))v=v.replace(" ","T")+"Z";
 const n=Date.parse(v);return Number.isFinite(n)?n:null;
}
function normalize(rows){
 if(!Array.isArray(rows))throw Error("Ungültige Meldungen");
 const seen=new Set(),out=[];
 for(const raw of rows){
  if(!raw||typeof raw.title!=="string"||!raw.title.trim()||typeof raw.body!=="string"||!raw.body.trim())continue;
  const title=raw.title.trim(),body=raw.body.trim(),created_at=typeof raw.created_at==="string"?raw.created_at:"";
  const id=typeof raw.id==="string"||typeof raw.id==="number"?String(raw.id):null;
  const key=id!==null?"id:"+id:"content:"+JSON.stringify([title,created_at,body]);
  if(seen.has(key))continue;seen.add(key);
  out.push({id,title,body,created_at,key,time:dateValue(created_at)});
 }
 return out.sort((a,b)=>(b.time??-Infinity)-(a.time??-Infinity));
}
function readCache(storage){
 try{
  const c=JSON.parse(storage.getItem(cacheKey));
  if(!c||!Number.isFinite(c.savedAt)||!Array.isArray(c.announcements))return null;
  return {savedAt:c.savedAt,announcements:normalize(c.announcements)};
 }catch{return null}
}
function saveCache(storage,announcements,savedAt){
 try{storage.setItem(cacheKey,JSON.stringify({savedAt,announcements:announcements.map(({id,title,body,created_at})=>({id,title,body,created_at}))}));return true;}catch{return false;}
}
function excerpt(body,limit=170){
 const text=body.replace(/\s+/g," ").trim();
 if(text.length<=limit)return text;
 const short=text.slice(0,limit),space=short.lastIndexOf(" ");
 return (space>limit*.65?short.slice(0,space):short).trimEnd()+"…";
}
function mount(host,fetchNews,{storage,document:doc=root.document,now=()=>Date.now(),timeout=10000,suggestionApi=null}={}){
 function el(tag,cls,text){const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
 const page=el("div","news-page"),hero=el("figure","news-hero"),image=el("img");
 image.src="news-banner.webp";image.alt="";image.width=1200;image.height=480;image.onerror=()=>{image.hidden=true;};
 const credit=el("figcaption","news-hero-credit","Donnerfaust Interactive");hero.append(image,credit);
 const controls=el("div","news-controls"),status=el("p","news-status"),refresh=el("button","news-refresh","↻  Aktualisieren");
 refresh.type="button";status.setAttribute("role","status");status.setAttribute("aria-live","polite");controls.append(status,refresh);
 const list=el("div","news-list");list.setAttribute("aria-label","Meldungen");list.setAttribute("tabindex","0");
 const sections=el("div","news-sections");
 function section(label,id,content){
  const wrap=el("section","news-section"),heading=el("h2","news-section-heading"),button=el("button","news-section-toggle"),arrow=el("span","news-arrow");
  arrow.setAttribute("aria-hidden","true");button.type="button";button.id="news-toggle-"+id;button.setAttribute("aria-controls","news-section-"+id);button.append(el("span",null,label),arrow);heading.append(button);
  content.id="news-section-"+id;content.setAttribute("role","region");content.setAttribute("aria-labelledby",button.id);wrap.append(heading,content);sections.append(wrap);return {wrap,button,content};
 }
 const newsContent=el("div","news-section-content news-section-feed");newsContent.append(controls,list);
 const suggestionContent=el("div","news-section-content news-section-suggestions");suggestionContent.setAttribute("tabindex","0");
 const news=section("News","feed",newsContent),suggestions=section("Vorschläge","suggestions",suggestionContent);
 let selected="news",suggestionView=null;
 function activate(which){
  selected=which;
  if(which==="suggestions")suggestionView?.open();
  for(const [key,item] of [["news",news],["suggestions",suggestions]]){
   const open=key===which;item.wrap.dataset.open=String(open);item.button.setAttribute("aria-expanded",String(open));item.content.hidden=!open;
  }
 }
 news.button.onclick=()=>activate(selected==="news"?null:"news");suggestions.button.onclick=()=>activate(selected==="suggestions"?null:"suggestions");activate("news");
 page.append(hero,sections);host.append(page);
 suggestionView=mountSuggestions(suggestionContent,suggestionApi,doc);
 let cache=readCache(storage),busy=false,activeController=null,stopped=false,rendered=false;
 function draw(articles,emptyText="Noch keine News veröffentlicht."){
  const openKeys=new Set(Array.from(list.querySelectorAll("details[open]")).map(d=>d.dataset.newsKey));
  list.replaceChildren();
  if(!articles.length){
   const empty=el("div","news-empty");empty.append(el("h2",null,"Keine Meldungen"),el("p",null,emptyText));list.append(empty);return;
  }
  for(const [i,n] of articles.entries()){
   const card=el("details","news-article"+(i===0?" news-featured":"")),summary=el("summary","news-summary"),copy=el("span","news-summary-copy"),title=el("span","news-headline",n.title);
   card.dataset.newsKey=n.key;card.open=openKeys.has(n.key)||(!rendered&&i===0&&n.body.length<=1200);
   if(n.time!==null){const date=el("time","news-date",dateFormatter.format(n.time));date.dateTime=new Date(n.time).toISOString();copy.append(date);}
   copy.append(title,el("span","news-excerpt",excerpt(n.body)));
   const arrow=el("span","news-arrow");arrow.setAttribute("aria-hidden","true");summary.append(copy,arrow);
   const body=el("div","news-body");body.append(el("p",null,n.body));card.append(summary,body);list.append(card);
  }
  rendered=true;
 }
 function state(text,kind=""){status.textContent=text;status.dataset.state=kind;}
 function stamp(t){return stampFormatter.format(t);}
 if(cache){draw(cache.announcements);state("Gespeicherter Stand: "+stamp(cache.savedAt),"cached");}
 else{state("Meldungen werden geladen …","loading");const load=el("div","news-loading");load.setAttribute("aria-hidden","true");list.append(load);}
 async function load(){
  if(stopped||busy)return;busy=true;refresh.disabled=true;list.setAttribute("aria-busy","true");state("Meldungen werden aktualisiert …","loading");
  const controller=typeof AbortController!=="undefined"?new AbortController():null;activeController=controller;let timer;
  try{
   const data=await Promise.race([Promise.resolve().then(()=>fetchNews(controller?.signal)),new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(Error("Zeitüberschreitung"));},timeout);})]);
   const announcements=normalize(data?.announcements);if(stopped)return;
   cache={savedAt:now(),announcements};saveCache(storage,announcements,cache.savedAt);
   draw(announcements);state("Aktualisiert: "+stamp(cache.savedAt),"ready");
  }catch{
   if(stopped)return;
   if(cache){draw(cache.announcements,"Beim letzten Abruf waren keine Meldungen veröffentlicht.");state("Offline · Stand: "+stamp(cache.savedAt),"cached");}
   else{draw([],"Meldungen können gerade nicht geladen werden. Versuche es erneut.");state("Keine Verbindung zum News-Dienst","error");}
  }finally{clearTimeout(timer);activeController=null;busy=false;refresh.disabled=false;list.setAttribute("aria-busy","false");}
 }
 refresh.onclick=load;const ready=load();
 return {ready,refresh:load,destroy(){stopped=true;activeController?.abort();suggestionView.destroy();}};
}
function mountSuggestions(host,request,doc){
 function el(tag,cls,text){const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
 if(!request){host.append(el("p","suggestion-muted","Melde dich online an, um Vorschläge einzureichen."));return {open(){},destroy(){}};}
 const form=el("form","suggestion-form"),titleLabel=el("label",null,"Titel"),title=el("input"),bodyLabel=el("label",null,"Dein Vorschlag"),body=el("textarea"),send=el("button","suggestion-send","Vorschlag einreichen");
 title.id="suggestion-title";titleLabel.htmlFor=title.id;title.type="text";title.required=true;title.minLength=3;title.maxLength=80;title.placeholder="Kurzer Titel";
 body.id="suggestion-body";bodyLabel.htmlFor=body.id;body.required=true;body.minLength=10;body.maxLength=800;body.rows=3;body.placeholder="Was möchtest du verbessern?";send.type="submit";
 const feedback=el("p","suggestion-status");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
 form.append(el("p","suggestion-muted","Dein Vorschlag und Spielername sind für alle angemeldeten Spieler sichtbar. Bitte keine persönlichen Daten veröffentlichen."),titleLabel,title,bodyLabel,body,send,feedback);
 const toolbar=el("div","suggestion-toolbar"),heading=el("h3",null,"Alle Vorschläge"),reviewButton=el("button","suggestion-action","Meine Vorschläge ansehen"),staffButton=el("button","suggestion-action","Private Eingänge (Admin)"),refresh=el("button","suggestion-action","↻ Aktualisieren");
 reviewButton.type=staffButton.type=refresh.type="button";staffButton.hidden=true;toolbar.append(heading,refresh);
 const status=el("p","suggestion-status"),list=el("div","suggestion-list"),more=el("button","suggestion-action","Weitere Vorschläge laden");more.type="button";more.hidden=true;status.setAttribute("role","status");status.setAttribute("aria-live","polite");list.setAttribute("aria-label","Eingereichte Vorschläge");
 const filters=el("div","suggestion-filters");filters.append(reviewButton,staffButton);host.append(form,toolbar,filters,status,list,more);
 let dead=false,opened=false,view="community",loading=false,sending=false,offset=0,loadGeneration=0,controller=null,submitController=null,pendingId=null,pendingSignature=null;
 function draw(entries){for(const row of entries){
  if(!row||typeof row.title!=="string"||typeof row.body!=="string")continue;
  const card=el("details","news-article suggestion-article"),summary=el("summary","news-summary"),copy=el("span","news-summary-copy"),arrow=el("span","news-arrow");arrow.setAttribute("aria-hidden","true");
  const when=dateValue(row.created_at);if(when!==null)copy.append(el("span","news-date",dateFormatter.format(when)+(typeof row.author==="string"?" · "+row.author:"")+(row.visibility==="private"?" · Privat":"")));
  copy.append(el("span","news-headline",row.title),el("span","news-excerpt",excerpt(row.body)));summary.append(copy,arrow);const copyBody=el("div","news-body");copyBody.append(el("p",null,row.body));card.append(summary,copyBody);
  const entry=el("article","suggestion-entry");entry.append(card);
  if(row.visibility==="public"){
   const voteBar=el("div","suggestion-votes"),yes=el("button","suggestion-vote suggestion-yes"),no=el("button","suggestion-vote suggestion-no"),voteStatus=el("p","suggestion-status");
   yes.type=no.type="button";voteStatus.setAttribute("role","status");voteStatus.setAttribute("aria-live","polite");let vote=Number(row.myVote)||0,voting=false;
   function updateVote(data){vote=Number(data.myVote)||0;yes.textContent="✅ "+(Number(data.yesVotes)||0);no.textContent="❌ "+(Number(data.noVotes)||0);yes.setAttribute("aria-label","Dafür stimmen: "+(Number(data.yesVotes)||0)+" Stimmen");no.setAttribute("aria-label","Dagegen stimmen: "+(Number(data.noVotes)||0)+" Stimmen");yes.setAttribute("aria-pressed",String(vote===1));no.setAttribute("aria-pressed",String(vote===-1));}
   async function cast(value){if(dead||voting)return;voting=true;yes.disabled=no.disabled=true;voteStatus.textContent="";
    try{const response=await request("suggestionsVote",{id:row.id,value:vote===value?0:value});if(dead)return;if(!response?.suggestion)throw Error("Stimme konnte nicht gespeichert werden.");updateVote(response.suggestion);}
    catch(e){if(!dead)voteStatus.textContent=e.message||"Abstimmung momentan nicht verfügbar.";}finally{voting=false;yes.disabled=no.disabled=false;}
   }
   updateVote(row);yes.onclick=()=>cast(1);no.onclick=()=>cast(-1);voteBar.append(yes,no);entry.append(voteBar,voteStatus);
  }
  list.append(entry);
 }}
 async function load(append=false){
  if(dead||loading)return;loading=true;refresh.disabled=reviewButton.disabled=staffButton.disabled=more.disabled=true;
  const generation=++loadGeneration;controller=new AbortController();status.textContent="Vorschläge werden geladen …";
  try{const data=await request(view==="staff"?"suggestionsReview":view==="mine"?"suggestionsList":"suggestionsCommunity",{offset:append?offset:0},controller.signal);if(dead||generation!==loadGeneration)return;
   if(!Array.isArray(data?.suggestions))throw Error("Vorschläge konnten nicht geladen werden.");
   if(!append){list.replaceChildren();offset=0;}draw(data.suggestions);offset+=data.suggestions.length;
   staffButton.hidden=!data.canReview;more.hidden=!data.hasMore;status.textContent=offset?"":view==="mine"?"Du hast noch keine Vorschläge eingereicht.":"Noch keine Vorschläge eingegangen.";
  }catch(e){if(!dead&&generation===loadGeneration)status.textContent=e.message||"Vorschläge momentan nicht verfügbar.";}
  finally{if(generation===loadGeneration){loading=false;refresh.disabled=reviewButton.disabled=staffButton.disabled=more.disabled=false;controller=null;}}
 }
 function changeView(next){view=next;heading.textContent=view==="mine"?"Meine Vorschläge":view==="staff"?"Alle Eingänge (Admin)":"Alle Vorschläge";reviewButton.textContent=view==="community"?"Meine Vorschläge ansehen":"Alle Vorschläge ansehen";staffButton.textContent=view==="staff"?"Zur Community-Liste":"Alle Eingänge (Admin)";list.replaceChildren();offset=0;more.hidden=true;load();}
 refresh.onclick=()=>load();more.onclick=()=>load(true);reviewButton.onclick=()=>changeView(view==="community"?"mine":"community");staffButton.onclick=()=>changeView(view==="staff"?"community":"staff");
 form.onsubmit=async e=>{e.preventDefault();if(dead||sending)return;
  const t=title.value.trim(),b=body.value.trim();if(t.length<3||t.length>80||b.length<10||b.length>800){feedback.textContent="Titel: 3–80 Zeichen; Beschreibung: 10–800 Zeichen.";return;}
  const signature=JSON.stringify([t,b]);if(signature!==pendingSignature){pendingSignature=signature;pendingId=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);}
  sending=true;send.disabled=title.disabled=body.disabled=true;feedback.textContent="Vorschlag wird eingereicht …";submitController=new AbortController();
  try{const data=await request("suggestionsSubmitPublic",{id:pendingId,title:t,body:b},submitController.signal);if(dead)return;if(!data?.ok)throw Error("Vorschlag konnte nicht gespeichert werden.");
   title.value=body.value="";pendingId=pendingSignature=null;feedback.textContent="Dein Vorschlag wurde eingereicht. Vielen Dank!";
   if(loading){controller?.abort();loading=false;}if(!dead)await load();
  }catch(e){if(!dead)feedback.textContent=e.message||"Vorschlag konnte nicht eingereicht werden. Bitte erneut versuchen.";}
  finally{sending=false;send.disabled=title.disabled=body.disabled=false;submitController=null;}
 };
 return {open(){if(!opened){opened=true;load();}},destroy(){dead=true;controller?.abort();submitController?.abort();}};
}
const api={cacheKey,dateValue,normalize,readCache,saveCache,excerpt,mount};
root.AxtNews=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
