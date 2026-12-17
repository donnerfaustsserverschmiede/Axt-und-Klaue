const test=require("node:test"),assert=require("node:assert/strict"),N=require("../public/news.js"),fs=require("node:fs"),path=require("node:path");
const first={id:1,title:"Neue Regeln",body:"Die Waldtarnung endet nach drei gegnerischen Zügen.",created_at:"2026-12-15 23:15:00"};
const second={id:2,title:"Ausblick",body:"Weitere Meldungen folgen.\n\nDanke für eure Rückmeldungen.",created_at:"2026-12-16T08:30:00Z"};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
function element(tag){return {tag,children:[],dataset:{},attrs:{},className:"",textContent:"",open:false,disabled:false,append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},setAttribute(k,v){this.attrs[k]=v},querySelectorAll(q){const flat=this.children.flatMap(n=>[n,...n.querySelectorAll("*")]);return q==="details[open]"?flat.filter(n=>n.tag==="details"&&n.open):flat}};}
const doc={createElement:element};
const select=(host,cls)=>host.querySelectorAll("*").find(n=>n.className.split(" ").includes(cls));
test("news sorts real valid announcements newest first, handles UTC dates and removes duplicates",()=>{
 const rows=N.normalize([first,second,first,{title:" ",body:"x"},{title:"no date",body:"text"}]);
 assert.deepEqual(rows.map(x=>x.title),["Ausblick","Neue Regeln","no date"]);assert.equal(rows[1].time,Date.parse("2026-12-15T23:15:00Z"));assert.equal(rows[2].time,null);assert.throws(()=>N.normalize({}));
 assert.ok(N.excerpt("Wort ".repeat(100)).endsWith("…"));assert.equal(N.excerpt("Kurzer\nText"),"Kurzer Text");
});
test("public news cache is safe across reloads, missing or broken storage is tolerated",()=>{
 const s=storage(),now=Date.parse("2026-12-16T12:00Z");assert.equal(N.readCache(s),null);
 assert.ok(N.saveCache(s,N.normalize([first,second]),now));const c=N.readCache(s);
 assert.equal(c.savedAt,now);assert.deepEqual(c.announcements.map(x=>x.title),["Ausblick","Neue Regeln"]);
 s.setItem(N.cacheKey,"invalid JSON");assert.equal(N.readCache(s),null);assert.equal(N.saveCache(null,[],now),false);
});
test("news page displays actual article text, refreshes, and retains expanded articles and cached content on failure",async()=>{
 const s=storage(),host=element("root");let fail=false,calls=0;
 const source=()=>{calls++;if(fail)throw Error("unavailable");return {announcements:[first,second,{id:5,title:"<script>alert(1)</script>",body:"<img src=x onerror=alert(1)>",created_at:"2026-12-13"}]}};
 const page=N.mount(host,source,{storage:s,document:doc,now:()=>Date.parse("2026-12-16T12:00:00Z")});
 await page.ready;assert.equal(calls,1);
 let cards=select(host,"news-list").children;
 assert.equal(cards.length,3);assert.equal(cards[0].open,true);assert.equal(cards[1].open,false);
 assert.equal(select(cards[2],"news-headline").textContent,"<script>alert(1)</script>");assert.equal(select(cards[2],"news-body").children[0].textContent,"<img src=x onerror=alert(1)>");
 cards[1].open=true;cards[0].open=false;await page.refresh();cards=select(host,"news-list").children;assert.equal(cards[1].open,true);assert.equal(cards[0].open,false);
 fail=true;await page.refresh();assert.equal(select(host,"news-list").children.length,3);assert.match(select(host,"news-status").textContent,/Stand:/);assert.equal(calls,3);
 const secondHost=element("root");const offline=N.mount(secondHost,()=>Promise.reject(Error("down")),{storage:s,document:doc});await offline.ready;assert.equal(select(secondHost,"news-list").children.length,3);assert.equal(select(secondHost,"news-status").dataset.state,"cached");
});
test("news distinguishes genuine empty feed and connection error; retry can recover",async()=>{
 const host=element("root"),s=storage();let fail=true;
 const page=N.mount(host,()=>{if(fail)throw Error("offline");return {announcements:[]};},{storage:s,document:doc});
 await page.ready;assert.match(select(host,"news-empty").children[1].textContent,/nicht geladen/);assert.equal(select(host,"news-status").dataset.state,"error");assert.equal(N.readCache(s),null);
 fail=false;await page.refresh();assert.match(select(host,"news-empty").children[1].textContent,/Noch keine News/);assert.equal(select(host,"news-status").dataset.state,"ready");assert.deepEqual(N.readCache(s).announcements,[]);
});
test("news requests abort on navigation and never render a late result on a dismissed page",async()=>{
 const host=element("root"),s=storage();let finish;
 const page=N.mount(host,()=>new Promise(resolve=>{finish=resolve;}),{storage:s,document:doc});await Promise.resolve();page.destroy();finish({announcements:[first]});await page.ready;
 assert.equal(N.readCache(s),null);assert.equal(select(host,"news-article"),undefined);
});
test("news artwork and module are bundled and the menu style is isolated",()=>{
 const root=path.join(__dirname,"../public"),read=p=>fs.readFileSync(path.join(root,p),"utf8"),asset=fs.readFileSync(path.join(root,"news-banner.webp"));
 assert.equal(asset.subarray(8,12).toString(),"WEBP");assert.ok(asset.length<200000);
 assert.ok(read("index.html").indexOf('src="news.js"')<read("index.html").indexOf('src="menu.js"'));
 assert.match(read("menu.js"),/AxtNews\.mount\(host,signal=>api\("news"/);assert.match(read("menu.js"),/classList\.toggle\("news-panel",which==="news"\)/);assert.match(read("style.css"),/\.menu-panel\.news-panel/);
});
test("news and suggestions toggle independently from the fixed banner; suggestion data is requested only on demand",async()=>{
 const host=element("root"),actions=[],source=async(action,args)=>{actions.push({action,args});return {suggestions:[first],hasMore:false,canReview:false}};
 const page=N.mount(host,async()=>({announcements:[first]}),{storage:storage(),document:doc,suggestionApi:source});await page.ready;
 const sections=select(host,"news-sections").children,news=sections[0],suggestions=sections[1],toggle=section=>select(section,"news-section-toggle");
 assert.equal(news.dataset.open,"true");assert.equal(suggestions.dataset.open,"false");assert.equal(actions.length,0);
 toggle(suggestions).onclick();await new Promise(r=>setImmediate(r));assert.equal(news.dataset.open,"false");assert.equal(suggestions.dataset.open,"true");assert.equal(actions[0].action,"suggestionsCommunity");assert.equal(select(host,"suggestion-article").tag,"details");
 toggle(suggestions).onclick();assert.equal(suggestions.dataset.open,"false");assert.equal(news.dataset.open,"false");toggle(news).onclick();assert.equal(news.dataset.open,"true");page.destroy();
 const css=fs.readFileSync(path.join(__dirname,"../public/style.css"),"utf8");assert.match(css,/\.news-section-suggestions,\.news-list\{overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain/);assert.match(css,/\.news-panel #panelContent\{[^}]*height:100%;overflow:hidden/);
});
test("suggestion form keeps the draft on failure, reuses its retry ID, and clears only after a successful server response",async()=>{
 const host=element("root"),sent=[];let fail=true;
 const source=async(action,args)=>{if(action==="suggestionsSubmitPublic"){sent.push(args);if(fail)throw Error("Keine Verbindung");return {ok:true};}return {suggestions:[],hasMore:false,canReview:false};};
 const page=N.mount(host,async()=>({announcements:[]}),{storage:storage(),document:doc,suggestionApi:source});await page.ready;
 select(select(host,"news-sections").children[1],"news-section-toggle").onclick();await new Promise(r=>setImmediate(r));
 const form=select(host,"suggestion-form"),title=form.children.find(n=>n.tag==="input"),body=form.children.find(n=>n.tag==="textarea"),submit=()=>form.onsubmit({preventDefault(){}});
 title.value="Vorschlag";body.value="Dies ist ein Vorschlag.";await submit();assert.equal(title.value,"Vorschlag");assert.equal(body.value,"Dies ist ein Vorschlag.");assert.match(select(form,"suggestion-status").textContent,/Keine Verbindung/);
 fail=false;await submit();assert.equal(sent[0].id,sent[1].id);assert.equal(title.value,"");assert.equal(body.value,"");assert.match(select(form,"suggestion-status").textContent,/eingereicht/);page.destroy();
});
test("public suggestions show both voting buttons below the card with the player's current choice",async()=>{
 const host=element("root"),actions=[],row={...first,id:'community-0001',visibility:'public',yesVotes:2,noVotes:1,myVote:0};
 const page=N.mount(host,async()=>({announcements:[]}),{storage:storage(),document:doc,suggestionApi:async(action,args)=>{actions.push({action,args});if(action==='suggestionsVote')return {suggestion:{...row,yesVotes:args.value===1?3:2,noVotes:args.value===-1?2:1,myVote:args.value}};return {suggestions:[row],hasMore:false,canReview:false};}});await page.ready;
 select(select(host,'news-sections').children[1],'news-section-toggle').onclick();await new Promise(r=>setImmediate(r));
 const yes=select(host,'suggestion-yes'),no=select(host,'suggestion-no');assert.equal(yes.textContent,'✅ 2');assert.equal(no.textContent,'❌ 1');
 await yes.onclick();assert.equal(yes.attrs['aria-pressed'],'true');assert.equal(yes.textContent,'✅ 3');await no.onclick();assert.equal(yes.attrs['aria-pressed'],'false');assert.equal(no.attrs['aria-pressed'],'true');await no.onclick();assert.equal(no.attrs['aria-pressed'],'false');assert.deepEqual(actions.filter(x=>x.action==='suggestionsVote').map(x=>x.args.value),[1,-1,0]);page.destroy();
});
