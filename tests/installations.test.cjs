const test=require("node:test"),assert=require("node:assert/strict"),{DatabaseSync}=require("node:sqlite"),fs=require("node:fs");
test("installation reports persist only a hash and first receipt, duplicates and malformed IDs do not inflate totals",async()=>{
 const {registerInstallation}=await import("../server/installations.js");const sql=new DatabaseSync(":memory:");const db={prepare(q){let a=[];return{bind(...v){a=v;return this},async run(){return {meta:sql.prepare(q).run(...a)}}}}};
 const id="12345678-1234-4abc-8def-123456789abc",raw=JSON.stringify({installationId:id});
 assert.equal((await registerInstallation(db,raw,1000)).status,200);
 assert.equal((await registerInstallation(db,raw,2000)).status,200);
 assert.equal((await registerInstallation(db,JSON.stringify({installationId:"fake"}),2000)).status,400);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM axt_installations").get().n,1);
 const row=sql.prepare("SELECT * FROM axt_installations").get();assert.equal(row.first_seen_at,1000);assert.notEqual(row.installation_hash,id);
 sql.close();
 const client=fs.readFileSync("android/app/src/main/java/de/donnerfaust/axtundklaue/InstallationTracker.java","utf8");
 assert.match(client,/firstInstallTime < TRACKING_START/);assert.match(client,/UUID.randomUUID/);assert.match(client,/putString\("id", id\).commit/);
});
