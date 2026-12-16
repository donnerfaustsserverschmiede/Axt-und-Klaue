const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("Discord is the final ninth main-menu tile and uses the official studio invite",()=>{
 const html=read("public/index.html");
 const grid=html.match(/<nav class="norse-grid"[^>]*>(.*?)<\/nav>/s)[1];
 assert.equal((grid.match(/class="norse-tile"/g)||[]).length,9);
 assert.match(grid,/<span>Belohnungen<\/span><\/button><a id="discordLink" class="norse-tile" href="https:\/\/discord\.gg\/HbzprvcHXZ" target="_blank" rel="noopener noreferrer"[^>]*>[\s\S]*<span>Discord<\/span><\/a>$/);
 assert.match(read("public/style.css"),/\.norse-tile\[href\]\{text-decoration:none\}/);
 assert.match(read("public/menu.js"),/location\.hostname==="app\.axtundklaue\.local"&&\$\("discordLink"\)\)\$\("discordLink"\)\.target="_self"/);
});
test("Android sends only the exact approved Discord invitation outside the trusted WebView",()=>{
 const java=read("android/app/src/main/java/de/donnerfaust/axtundklaue/MainActivity.java");
 assert.match(java,/"https:\/\/discord\.gg\/HbzprvcHXZ"\.equals\(uri\.toString\(\)\)/);
 assert.match(java,/request\.isForMainFrame\(\) && request\.hasGesture\(\) && started && trustedPage\(view\) && discordInvite\(uri\)/);
 assert.match(java,/new Intent\(Intent\.ACTION_VIEW,uri\)/);
 assert.match(java,/startActivity\(intent\)/);
 assert.match(java,/return !trusted\(uri\)/);
 assert.match(java,/Build\.VERSION\.SDK_INT < 24 && started && trustedPage\(view\) && discordInvite\(uri\)/);
 assert.ok(Number(read("android/native-revision.txt").trim())>=6);
});
