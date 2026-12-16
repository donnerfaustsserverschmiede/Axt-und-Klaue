const configUrl="https://donnerfausts-interactive.donnergardfollowers.workers.dev/api/game-config/axt-und-klaue";
export async function readGameConfig(env){
 const get=url=>{const req=new Request(url,{signal:AbortSignal.timeout(5000),headers:{"Cache-Control":"no-cache"}});return env.WEBSITE?env.WEBSITE.fetch(req):fetch(req)};
 let r=await get(configUrl);
 // Compatibility during staggered deployment: the old website only exposes game-status.
 if(r.status===404)r=await get(configUrl.replace("/game-config/","/game-status/"));
 if(!r.ok)throw Error("Spielkonfiguration nicht erreichbar");
 const c=await r.json();
 if(typeof c.maintenanceRequested!=="boolean"||typeof c.maintenanceMessage!=="string"||!["single","multi","private"].every(k=>typeof c.plannedModes?.[k]==="boolean")||!Array.isArray(c.announcements))throw Error("Ungültige Spielkonfiguration");
 return c;
}
export function requiresGameConfig(action){return ["search","create","join","seat","friendInvite","friendInvitation"].includes(action)}
export function blockedByConfig(c,action){
 if(!requiresGameConfig(action))return null;
 if(!c)return "Spielstatus momentan nicht verfügbar. Bitte erneut versuchen.";
 if(c.maintenanceRequested)return c.maintenanceMessage||"Online-Partien sind wegen Wartungsarbeiten vorübergehend gesperrt.";
 if(action==="search"&&!c.plannedModes.multi)return "Öffentlicher Multiplayer ist momentan gesperrt.";
 if(action!=="search"&&!c.plannedModes.private)return "Private Online-Partien sind momentan gesperrt.";
 return null;
}
