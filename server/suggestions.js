// Feedback shares the existing account-backed game API (including older Android
// bridges). Only the submitting player and the game administration can read it.
const schema="CREATE TABLE IF NOT EXISTS axt_suggestions (id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)";
const index="CREATE INDEX IF NOT EXISTS axt_suggestions_account_date ON axt_suggestions(account_id,created_at DESC)";
const ready=new WeakMap();
function ensure(db){if(!ready.has(db)){ready.set(db,db.batch([db.prepare(schema),db.prepare(index)]).catch(e=>{ready.delete(db);throw e;}));}return ready.get(db);}
const result=(status,data)=>({status,data});
const canReview=role=>role==="master"||role==="admin";
const fields="s.id,s.title,s.body,s.created_at,a.login_name AS author";
export async function suggestionsAction(db,actor,role,args,now=Date.now()){
 await ensure(db);
 const review=args.action==="suggestionsReview";
 if(review&&!canReview(role))return result(403,{error:"Nur die Spieladministration kann alle Vorschläge ansehen."});
 if(args.action==="suggestionsList"||review){
  const offset=Number(args.offset??0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)return result(400,{error:"Ungültige Seite."});
  const limit=25,query="SELECT "+fields+" FROM axt_suggestions s JOIN accounts a ON a.id=s.account_id "+(review?"":"WHERE s.account_id=? ")+"ORDER BY s.created_at DESC,s.id DESC LIMIT ? OFFSET ?";
  const {results}=await db.prepare(query).bind(...(review?[]:[actor.id]),limit+1,offset).all();
  return result(200,{suggestions:results.slice(0,limit).map(r=>({...r,created_at:new Date(r.created_at).toISOString()})),hasMore:results.length>limit,canReview:canReview(role)});
 }
 if(args.action!=="suggestionsSubmit")return result(400,{error:"Ungültige Vorschlagsaktion."});
 const title=typeof args.title==="string"?args.title.trim():"",body=typeof args.body==="string"?args.body.trim():"";
 if(title.length<3||title.length>80||body.length<10||body.length>800||/[\x00-\x1f\x7f]/.test(title)||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body))return result(400,{error:"Titel: 3–80 Zeichen; Beschreibung: 10–800 Zeichen."});
 // A retry with the same client ID never generates a second suggestion.
 const id=typeof args.id==="string"&&/^[a-zA-Z0-9-]{12,80}$/.test(args.id)?args.id:null;
 if(!id)return result(400,{error:"Ungültige Vorschlags-ID."});
 const existing=await db.prepare("SELECT id,title,body FROM axt_suggestions WHERE id=? AND account_id=?").bind(id,actor.id).first();
 if(existing)return existing.title===title&&existing.body===body?result(200,{ok:true}):result(409,{error:"Dieser Vorschlag wurde bereits eingereicht."});
 const written=await db.prepare("INSERT INTO axt_suggestions(id,account_id,title,body,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM axt_suggestions WHERE account_id=? AND created_at>=?)<5 ON CONFLICT(id) DO NOTHING").bind(id,actor.id,title,body,now,actor.id,now-86400000).run();
 if(!written.meta.changes){const retry=await db.prepare("SELECT id,title,body FROM axt_suggestions WHERE id=? AND account_id=?").bind(id,actor.id).first();if(retry&&retry.title===title&&retry.body===body)return result(200,{ok:true});return result(429,{error:"Du kannst höchstens fünf Vorschläge innerhalb von 24 Stunden einreichen."});}
 return result(201,{ok:true});
}
export async function ensureSuggestions(db){await ensure(db);}
export function suggestionAccountStatement(db,id){return db.prepare("DELETE FROM axt_suggestions WHERE account_id=?").bind(id);}
