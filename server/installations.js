// Anonymous installation events, not APK downloads or account registrations.
// UUIDs are generated randomly on a new Android installation and survive updates.
const DAY=86400000;
export const INSTALLATIONS_SCHEMA="CREATE TABLE IF NOT EXISTS axt_installations (installation_hash TEXT PRIMARY KEY NOT NULL, first_seen_at INTEGER NOT NULL)";
export async function registerInstallation(db,raw,now=Date.now()){
 if(typeof raw!=="string"||raw.length>256)return {status:400,data:{error:"Ungültige Installationsmeldung"}};
 let body;try{body=JSON.parse(raw)}catch{return {status:400,data:{error:"Ungültige Installationsmeldung"}}}
 const id=body?.installationId;
 if(typeof id!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))return {status:400,data:{error:"Ungültige Installationsmeldung"}};
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(id))),b=>b.toString(16).padStart(2,"0")).join("");
 await db.prepare(INSTALLATIONS_SCHEMA).run();
 await db.prepare("CREATE INDEX IF NOT EXISTS axt_installations_first_seen ON axt_installations(first_seen_at)").run();
 await db.prepare("INSERT INTO axt_installations(installation_hash,first_seen_at) VALUES(?,?) ON CONFLICT(installation_hash) DO NOTHING").bind(hash,now).run();
 return {status:200,data:{ok:true}};
}
