(function(root){"use strict";
const rules={unlockLevel:5,unlockXP:400,initialCapacity:10,capacityStep:5,maxCapacity:30,warGoal:100,warDays:7,winScore:10,drawScore:5,rankAward:[0,1,3],clanAward:[2,5,10],rankNames:["Anwärter","Krieger","Veteran","Huscarl","Jarl"],flags:{point:"Spitzbanner",square:"Rechteckbanner",split:"Schwalbenschwanz"},shields:{round:"Rundschild",kite:"Spitzschild",heater:"Wappenschild"},symbols:{raven:"Rabe",wolf:"Wolf",dragon:"Drache",axes:"Äxte",rune:"Rune"},colors:{navy:"Dunkelblau",red:"Weinrot",green:"Waldgrün",black:"Schwarz",silver:"Silber",gold:"Gold"},defaultCrest:{flag:"point",flagColor:"navy",shield:"round",shieldColor:"red",symbol:"raven",symbolColor:"gold"},tasks:[... [5,10,15,20,25,30].map((goal,i)=>({id:"members-"+goal,kind:"members",goal,points:5+i*2})),...[5,10,25,50,100].map((goal,i)=>({id:"wins-"+goal,kind:"wins",goal,points:5+i*3}))]};
function crest(value){if(!value||typeof value!=="object")return null;const p={};for(const [field,allowed] of [["flag",rules.flags],["flagColor",rules.colors],["shield",rules.shields],["shieldColor",rules.colors],["symbol",rules.symbols],["symbolColor",rules.colors]]){if(typeof value[field]!=="string"||!Object.hasOwn(allowed,value[field]))return null;p[field]=value[field];}return p;}
function capacityCost(cap){return cap>=rules.maxCapacity?null:10+Math.max(0,(cap-rules.initialCapacity)/rules.capacityStep)*5;}
function crestClasses(value){const p=crest(value)||rules.defaultCrest;return {flag:"clan-flag flag-"+p.flag+" clan-color-"+p.flagColor,shield:"clan-shield shield-"+p.shield+" clan-color-"+p.shieldColor,symbol:"clan-symbol symbol-"+p.symbol+" clan-color-"+p.symbolColor};}
const upgradeDefinitions=[
 {id:"capacity",name:"Langhaus",description:"Mehr Mitgliederplätze für euren Clan.",initial:rules.initialCapacity,values:[15,20,25,30],costs:[10,15,20,25]},
 {id:"training",name:"Trainingshalle",description:"Zusätzliche Erfahrungspunkte aus belohnten Online-Partien.",initial:0,values:[5,10,15],costs:[8,14,22]},
 {id:"treasury",name:"Schatzkammer",description:"Mehr Silbermünzen aus belohnten Online-Partien.",initial:0,values:[10,20,30],costs:[8,14,22]},
 {id:"trade",name:"Handelshalle",description:"Rabatt auf kosmetische Gegenstände beim Händler.",initial:0,values:[5,10,15],costs:[10,16,24]}
];
function upgradeView(clan){return upgradeDefinitions.map(d=>{const raw=d.id==="capacity"?Math.floor(((clan?.capacity??rules.initialCapacity)-rules.initialCapacity)/rules.capacityStep):clan?.upgradeLevels?.[d.id];const level=Number.isInteger(raw)?Math.max(0,Math.min(d.values.length,raw)):0;return {id:d.id,name:d.name,description:d.description,level,maxLevel:d.values.length,current:level?d.values[level-1]:d.initial,next:d.values[level]??null,cost:d.costs[level]??null};});}
function clanBonuses(clan){const u=upgradeView(clan);return {xp:u[1].current,silver:u[2].current,discount:u[3].current};}
function bonusAmount(base,percent){return Math.floor(base*percent/100);}
const api={...rules,crest,capacityCost,crestClasses,upgradeView,clanBonuses,bonusAmount};root.AxtClanRules=api;if(typeof module!=="undefined")module.exports=api;
})(globalThis);
