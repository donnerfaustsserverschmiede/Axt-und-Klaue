// Use the existing authenticated game API for browser and Android. Previously
// submitted private feedback is never automatically published to the community.
const tables=["axt_suggestions","axt_public_suggestions"];
const schema=tables.flatMap(table=>[
 `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ${table}_account_date ON ${table}(account_id,created_at DESC)`
]).concat([
 "CREATE INDEX IF NOT EXISTS axt_public_suggestions_date ON axt_public_suggestions(created_at DESC,id DESC)",
 "CREATE TABLE IF NOT EXISTS axt_suggestion_votes (suggestion_id TEXT NOT NULL REFERENCES axt_public_suggestions(id) ON DELETE CASCADE, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, value INTEGER NOT NULL CHECK(value IN (-1,1)), PRIMARY KEY(suggestion_id,account_id))",
 "CREATE INDEX IF NOT EXISTS axt_suggestion_votes_account ON axt_suggestion_votes(account_id)"
]);
const ready=new WeakMap();
function ensure(db){if(!ready.has(db)){ready.set(db,db.batch(schema.map(sql=>db.prepare(sql))).catch(e=>{ready.delete(db);throw e;}));}return ready.get(db);}
const result=(status,data)=>({status,data});
const canReview=role=>role==="master"||role==="admin";
const validId=id=>typeof id==="string"&&/^[a-zA-Z0-9-]{12,80}$/.test(id);
const fields="s.id,s.title,s.body,s.created_at,a.login_name AS author";
const votes="(SELECT COUNT(*) FROM axt_suggestion_votes v WHERE v.suggestion_id=s.id AND v.value=1) AS yes_votes,(SELECT COUNT(*) FROM axt_suggestion_votes v WHERE v.suggestion_id=s.id AND v.value=-1) AS no_votes,COALESCE((SELECT v.value FROM axt_suggestion_votes v WHERE v.suggestion_id=s.id AND v.account_id=?),0) AS my_vote";
function project(row){return {id:row.id,title:row.title,body:row.body,author:row.author,created_at:new Date(row.created_at).toISOString(),visibility:row.visibility,yesVotes:Number(row.yes_votes)||0,noVotes:Number(row.no_votes)||0,myVote:Number(row.my_vote)||0};}
export async function suggestionsAction(db,actor,role,args,now=Date.now()){
 await ensure(db);
 const review=args.action==="suggestionsReview",community=args.action==="suggestionsCommunity";
 if(review&&!canReview(role))return result(403,{error:"Nur die Spieladministration kann private Eingänge anderer Spieler ansehen."});
 if(args.action==="suggestionsList"||review||community){
  const offset=Number(args.offset??0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)return result(400,{error:"Ungültige Seite."});
  const limit=25,own=!review&&!community,where=own?" WHERE s.account_id=?":"",params=[actor.id,...(own?[actor.id]:[])];
  let query="SELECT "+fields+",'public' AS visibility,"+votes+" FROM axt_public_suggestions s JOIN accounts a ON a.id=s.account_id"+where;
  if(!community){query+=" UNION ALL SELECT "+fields+",'private' AS visibility,0 AS yes_votes,0 AS no_votes,0 AS my_vote FROM axt_suggestions s JOIN accounts a ON a.id=s.account_id"+where;if(own)params.push(actor.id);}
  query+=" ORDER BY 4 DESC,1 DESC LIMIT ? OFFSET ?";
  const {results}=await db.prepare(query).bind(...params,limit+1,offset).all();
  return result(200,{suggestions:results.slice(0,limit).map(project),hasMore:results.length>limit,canReview:canReview(role)});
 }
 if(args.action==="suggestionsVote"){
  if(!validId(args.id)||![-1,0,1].includes(args.value))return result(400,{error:"Ungültige Stimme."});
  if(!await db.prepare("SELECT id FROM axt_public_suggestions WHERE id=?").bind(args.id).first())return result(404,{error:"Vorschlag nicht gefunden."});
  if(args.value===0)await db.prepare("DELETE FROM axt_suggestion_votes WHERE suggestion_id=? AND account_id=?").bind(args.id,actor.id).run();
  else await db.prepare("INSERT INTO axt_suggestion_votes(suggestion_id,account_id,value) VALUES(?,?,?) ON CONFLICT(suggestion_id,account_id) DO UPDATE SET value=excluded.value").bind(args.id,actor.id,args.value).run();
  const row=await db.prepare("SELECT "+fields+",'public' AS visibility,"+votes+" FROM axt_public_suggestions s JOIN accounts a ON a.id=s.account_id WHERE s.id=?").bind(actor.id,args.id).first();
  return row?result(200,{suggestion:project(row)}):result(404,{error:"Vorschlag nicht gefunden."});
 }
 const publish=args.action==="suggestionsSubmitPublic";
 if(!publish&&args.action!=="suggestionsSubmit")return result(400,{error:"Ungültige Vorschlagsaktion."});
 const table=publish?tables[1]:tables[0];
 const title=typeof args.title==="string"?args.title.trim():"",body=typeof args.body==="string"?args.body.trim():"";
 if(title.length<3||title.length>80||body.length<10||body.length>800||/[\x00-\x1f\x7f]/.test(title)||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(body))return result(400,{error:"Titel: 3–80 Zeichen; Beschreibung: 10–800 Zeichen."});
 const id=args.id;if(!validId(id))return result(400,{error:"Ungültige Vorschlags-ID."});
 const existing=await db.prepare(`SELECT id,title,body FROM ${table} WHERE id=? AND account_id=?`).bind(id,actor.id).first();
 if(existing)return existing.title===title&&existing.body===body?result(200,{ok:true}):result(409,{error:"Dieser Vorschlag wurde bereits eingereicht."});
 // The combined per-account quota applies even if an old private client is used.
 const written=await db.prepare(`INSERT INTO ${table}(id,account_id,title,body,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM axt_suggestions WHERE account_id=? AND created_at>=?)+(SELECT COUNT(*) FROM axt_public_suggestions WHERE account_id=? AND created_at>=?)<5 ON CONFLICT(id) DO NOTHING`).bind(id,actor.id,title,body,now,actor.id,now-86400000,actor.id,now-86400000).run();
 if(!written.meta.changes){const retry=await db.prepare(`SELECT id,title,body FROM ${table} WHERE id=? AND account_id=?`).bind(id,actor.id).first();if(retry&&retry.title===title&&retry.body===body)return result(200,{ok:true});return result(429,{error:"Du kannst höchstens fünf Vorschläge innerhalb von 24 Stunden einreichen."});}
 return result(201,{ok:true});
}
export async function ensureSuggestions(db){await ensure(db);}
export function suggestionAccountStatements(db,id){return [db.prepare("DELETE FROM axt_suggestion_votes WHERE account_id=? OR suggestion_id IN (SELECT id FROM axt_public_suggestions WHERE account_id=?)").bind(id,id),...tables.map(table=>db.prepare(`DELETE FROM ${table} WHERE account_id=?`).bind(id))];}
