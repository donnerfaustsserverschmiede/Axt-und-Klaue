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
function mount(host,fetchNews,{storage,document:doc=root.document,now=()=>Date.now(),timeout=10000}={}){
 function el(tag,cls,text){const n=doc.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
 const page=el("div","news-page"),hero=el("figure","news-hero"),image=el("img");
 image.src="news-banner.webp";image.alt="";image.width=1200;image.height=480;image.onerror=()=>{image.hidden=true;};
 const credit=el("figcaption","news-hero-credit","Donnerfaust Interactive");hero.append(image,credit);
 const controls=el("div","news-controls"),status=el("p","news-status"),refresh=el("button","news-refresh","↻  Aktualisieren");
 refresh.type="button";status.setAttribute("role","status");status.setAttribute("aria-live","polite");controls.append(status,refresh);
 const list=el("div","news-list");list.setAttribute("aria-label","Meldungen");page.append(hero,controls,list);host.append(page);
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
 return {ready,refresh:load,destroy(){stopped=true;activeController?.abort();}};
}
const api={cacheKey,dateValue,normalize,readCache,saveCache,excerpt,mount};
root.AxtNews=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
