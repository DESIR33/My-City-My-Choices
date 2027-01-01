// The Maple Street greenhouse: how plants grow, what each one likes, fair tests, and what a harvest is worth. Rules only,
// in whole cents. Growth follows from care alone, without luck, so a test gives the same answer every time.
export const BEDS=6,TWINS=Object.freeze([0,1]),SEEDS=800,PRIZE=6000,TEST_NIGHTS=3,FULL=10,POUR=2,FOOD_MAX=3;
// What a plant likes: soil moisture from 0 to 10, sun or shade, and spoons of compost. The player has to find this out.
const crop=(id,name,tall,likes,shop,supply,packs,worth,why)=>Object.freeze({id,name,tall,likes:Object.freeze(likes),shop,supply,packs,worth,why:Object.freeze(why)});
export const CROPS=Object.freeze([
 crop('carrots','Carrots',32,{water:4,shade:false,food:0},'market','carrots',2,3800,{water:'Their roots grow down to look for water. In very wet soil they rot.',light:'The leaves need sun to make the sugar that is stored in the root.',food:'With a lot of compost they grow many leaves and crooked roots.'}),
 crop('strawberries','Strawberries',24,{water:6,shade:false,food:2},'cafe','fruit',3,3200,{water:'The berries are mostly water, so the plant drinks a lot.',light:'Sun makes the berries red and sweet.',food:'Making flowers and berries takes a lot of food.'}),
 crop('blueberries','Blueberries',45,{water:6,shade:false,food:1},'bakery','blueberries',2,4200,{water:'Their roots are short and thin and dry out quickly.',light:'With more sun the bush makes more berries.',food:'They grow wild in poor soil and need only a little.'}),
 crop('lettuce','Lettuce',22,{water:7,shade:true,food:2},null,null,0,3600,{water:'The leaves are almost all water.',light:'In strong sun lettuce gets too warm and its leaves turn bitter.',food:'Big leaves need a lot of food.'}),
]);
export const cropOf=id=>CROPS.find(c=>c.id===id)||null;
export const ABOUT=Object.freeze({water:'Water',light:'Light',food:'Compost'});
export const freshGreenhouse=()=>({beds:Array(BEDS).fill(null),known:{},test:null,tests:0,prizes:0,harvests:0});
const round=(v,n=1000)=>Math.round(v*n)/n,setBed=(g,i,b)=>({...g,beds:g.beds.map((q,k)=>k===i?b:q)});
const seedling=id=>({crop:id,grown:.06,health:1,water:4,shade:false,food:0,log:[]});
export const ready=b=>!!b&&b.grown>=1,dead=b=>!!b&&b.health<=0,height=b=>Math.round(cropOf(b.crop).tall*Math.pow(b.grown,.8)*10)/10;
export const feels=w=>w<1?'bone dry':w<3?'dry':w<5?'a little damp':w<8?'damp':'very wet';
export function plant(g,i,id){return cropOf(id)&&i>=0&&i<BEDS&&!g.beds[i]&&!(g.test&&TWINS.includes(i))?setBed(g,i,seedling(id)):null;}
export function clearBed(g,i){if(!g.beds[i])return null;const q=setBed(g,i,null);return g.test&&TWINS.includes(i)?{...q,test:null}:q;}
const alive=b=>b&&!dead(b);
export const pour=(g,i)=>alive(g.beds[i])&&g.beds[i].water<FULL?setBed(g,i,{...g.beds[i],water:Math.min(FULL,g.beds[i].water+POUR)}):null;
export const feed=(g,i)=>alive(g.beds[i])&&g.beds[i].food<FOOD_MAX?setBed(g,i,{...g.beds[i],food:g.beds[i].food+1}):null;
export const blind=(g,i)=>g.beds[i]?setBed(g,i,{...g.beds[i],shade:!g.beds[i].shade}):null;
// How much of its best a plant grows tonight, from 0 to 1.
export function care(b){const l=cropOf(b.crop).likes,w=Math.max(.12,1-Math.abs(b.water-l.water)*.17),s=b.shade===l.shade?1:.55,f=1-Math.abs(b.food-l.food)*.2;return Math.max(.25,w*s*f);}
export function bedNight(b){
 if(dead(b)||ready(b))return b;const grown=Math.min(1,round(b.grown+.22*care(b))),hurt=b.water<1?-.25:b.water>9?-.2:.05,next={...b,grown,health:Math.max(0,Math.min(1,round(b.health+hurt)))};
 next.log=[...b.log,{water:b.water,shade:b.shade,food:b.food,cm:height(next)}].slice(-12);next.water=Math.max(0,b.water-(b.shade?2:3));return next;
}
export const night=g=>({...g,beds:g.beds.map(b=>b&&bedNight(b))});
// What deserves attention in the morning.
export function morning(g){const list=[];g.beds.forEach((b,i)=>{if(!b)return;const n=cropOf(b.crop).name.toLowerCase();if(dead(b))list.push('the '+n+' in bed '+(i+1)+' have died');else if(ready(b))list.push('the '+n+' in bed '+(i+1)+' are ready');else if(b.water<1)list.push('bed '+(i+1)+' is bone dry');});return list;}
// Harvest: full worth for a healthy plant, less for one that has suffered.
export const quality=b=>.4+.6*b.health;
export const standPrice=b=>Math.round(cropOf(b.crop).worth*quality(b)/100)*100;
export const packsOf=b=>cropOf(b.crop).packs&&Math.max(1,Math.round(cropOf(b.crop).packs*quality(b)));
export function harvest(g,i){const b=g.beds[i];if(!ready(b)||dead(b))return null;return {bed:b,state:{...clearBed(g,i),harvests:g.harvests+1}};}

// Fair tests. Two beds of the same plant start alike; she changes one thing and keeps everything else the same.
export function startTest(g,id,about){if(!cropOf(id)||!ABOUT[about]||g.test||TWINS.some(i=>g.beds[i]))return null;let q=g;for(const i of TWINS)q=setBed(q,i,seedling(id));return {...q,test:{crop:id,about}};}
const mean=(log,f)=>log.reduce((n,e)=>n+f(e),0)/Math.max(1,log.length);
// What was really different between the twins, night by night.
export function differences(g){const [a,b]=TWINS.map(i=>g.beds[i]?.log||[]),d=f=>round(mean(a,f)-mean(b,f),100);return {water:d(e=>e.water),light:d(e=>e.shade?0:1),food:d(e=>e.food)};}
const ENOUGH={water:1,light:.5,food:.6},SAME={water:.7,light:.25,food:.4};
// State of a test: 'wait' until there are enough nights, 'same' if nothing was changed, 'unfair' if something else changed
// too, 'close' if it made no real difference, or 'clear' with the twin that grew taller.
export function testResult(g){
 const t=g.test;if(!t)return null;const [a,b]=TWINS.map(i=>g.beds[i]);if(!a||!b)return null;const nights=Math.min(a.log.length,b.log.length);if(nights<TEST_NIGHTS)return {state:'wait',nights};
 const d=differences(g),others=Object.keys(ABOUT).filter(k=>k!==t.about&&Math.abs(d[k])>SAME[k]),cm=[a,b].map(height),gap=round(cm[0]-cm[1],10);
 if(others.length)return {state:'unfair',nights,others,d,cm};if(Math.abs(d[t.about])<ENOUGH[t.about])return {state:'same',nights,d,cm};if(Math.abs(gap)<.5)return {state:'close',nights,d,cm,gap};
 return {state:'clear',nights,d,cm,gap,more:d[t.about]*gap>0};
}
// Ends a clear test: the notebook keeps what it showed. The first time for each question wins a prize.
export function concludeTest(g,more){const r=testResult(g);if(r?.state!=='clear'||r.more!==more)return null;const {crop:id,about}=g.test,first=!g.known[id]?.[about];return {first,state:{...g,test:null,tests:g.tests+1,prizes:g.prizes+(first?1:0),known:{...g.known,[id]:{...g.known[id],[about]:true}}}};}
// What the gardener's book says, once she has found out the answer herself.
export const fact=(id,about)=>{const l=cropOf(id).likes;return about==='water'?'Best at about '+l.water+' on the soil meter':about==='light'?l.shade?'Likes shade':'Likes full sun':l.food?l.food===1?'One spoon of compost':l.food+' spoons of compost':'No compost';};
export const discoveries=g=>Object.values(g.known).reduce((n,k)=>n+Object.keys(k).length,0),ALL=CROPS.length*Object.keys(ABOUT).length;

const num=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,whole=(v,hi=1e6)=>Number.isSafeInteger(v)&&v>=0&&v<=hi;
function restoreBed(q){
 if(!q||!cropOf(q.crop)||!num(q.grown,0,1)||!num(q.health,0,1)||!num(q.water,0,FULL)||!whole(q.food,FOOD_MAX))return null;
 return {crop:q.crop,grown:q.grown,health:q.health,water:q.water,shade:q.shade===true,food:q.food,log:(Array.isArray(q.log)?q.log:[]).filter(e=>e&&num(e.water,0,FULL)&&whole(e.food,FOOD_MAX)&&num(e.cm,0,100)).slice(-12).map(e=>({water:e.water,shade:e.shade===true,food:e.food,cm:e.cm}))};
}
export function restoreGreenhouse(q){
 const g=freshGreenhouse();if(!q||typeof q!=='object')return g;g.beds=g.beds.map((_,i)=>restoreBed(q.beds?.[i]));for(const c of CROPS)for(const k of Object.keys(ABOUT))if(q.known?.[c.id]?.[k]===true)(g.known[c.id]??={})[k]=true;
 for(const k of ['tests','prizes','harvests'])if(whole(q[k]))g[k]=q[k];const t=q.test;if(t&&cropOf(t.crop)&&ABOUT[t.about]&&TWINS.every(i=>g.beds[i]?.crop===t.crop))g.test={crop:t.crop,about:t.about};return g;
}
