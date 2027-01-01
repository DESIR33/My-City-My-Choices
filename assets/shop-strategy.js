// Strategy for the shop owner: how customers react to prices, the three business plans, what rivals, suppliers and the
// calendar do, and the goals she can choose. Rules only, in whole cents. Everything is worked out from the day, so a
// reload never changes it, and nothing here looks at age.
import {createRng} from './learning/rng.js';
// Prices go up and down in coins, from a quarter of the usual price to almost double.
export const LOWEST=.25,HIGHEST=1.8;
export const coinStep=fair=>fair>=500?50:25;
export const clampPrice=(fair,cents)=>{const q=v=>Math.max(25,Math.round(v/25)*25);return Math.max(q(fair*LOWEST),Math.min(q(fair*HIGHEST),q(cents)));};
// How many buy when something costs `x` times what people expect (1 = as usual). `sense` is how closely they compare.
// Cheaper always brings more people, but each step down brings fewer new ones; dear prices lose people faster and faster.
export const pull=(x,sense=1)=>Math.exp(-sense*(1.75*(x-1)+2*Math.max(0,x-1)**2));
export const levelName=x=>x<.8?'Bargain':x<.95?'Low':x<=1.07?'Usual':x<=1.25?'High':'Very high';

// The plan is a promise to customers. It needs a few days to be noticed, and a new one starts from the beginning.
export const PLANS=Object.freeze({
 value:Object.freeze({name:'Low prices, many customers',cost:0,sense:1.8,speed:.25,saves:.12,regulars:0,text:'You buy big and keep things simple. Stock costs 12% less and you serve 25% more people. Customers compare closely: low prices bring crowds, high prices chase them away.',needs:'Needs low prices, full shelves and many hands. Bargain hunters do not become regulars.'}),
 quality:Object.freeze({name:'The best in town',cost:2500,sense:.5,speed:-.05,saves:0,regulars:1,text:'Better ingredients and pretty packaging, $25.00 a day. People mind high prices much less, and happy customers talk. Each one takes a little longer.',needs:'Needs at least 3.5 stars. Without them nobody pays more.'}),
 friendly:Object.freeze({name:'Everybody knows your name',cost:1200,sense:1,speed:0,saves:0,regulars:2,text:'Small treats and time to chat, $12.00 a day. Regulars come twice as fast, and you can have twice as many.',needs:'Needs steady prices. Regulars leave when prices jump or shelves are empty.'}),
});
export const PLAN_DAYS=3,PLAN_STARS=3.5;
export const planStrength=(plan,day)=>plan?Math.max(0,Math.min(1,(day-plan.from+1)/PLAN_DAYS)):0;
export function planSense(plan,day,rating){const p=plan&&PLANS[plan.id];if(!p||plan.id==='quality'&&rating<PLAN_STARS)return 1;return 1+(p.sense-1)*planStrength(plan,day);}

// What goes on in town. Something new every six days, two or three days long, and announced the evening before.
export const RIVALS=Object.freeze({cafe:'The Copper Kettle',bakery:'Sunrise Bakes',market:'Hilltop Foods'});
const FIRST=4,BLOCK=6,KINDS=['rivalSale','supplyUp','festival','saving','supplyDown','rivalShut'];
const ITEMS={cafe:['beans','milk','bread','cheese'],bakery:['flour','butter','milk'],market:['bread','milk','eggs','cereal','juice']};
export function newsOn(shop,day){
 if(day<FIRST)return null;const k=Math.floor((day-FIRST)/BLOCK),cycle=Math.floor(k/KINDS.length),id=createRng('news:'+shop+':'+cycle).shuffle(KINDS)[k%KINDS.length],rng=createRng('news:'+shop+':'+k+':day');
 const from=FIRST+k*BLOCK+1+Math.floor(rng.next()*2),to=from+(id==='festival'?1:2);if(day<from||day>to)return null;
 return {id,from,to,left:to-day+1,...(id.startsWith('supply')?{item:ITEMS[shop][Math.floor(rng.next()*ITEMS[shop].length)]}:{})};
}
const EFFECT={rivalSale:{expect:.86},rivalShut:{expect:1.1,demand:.2},festival:{demand:.45},saving:{sense:.55},supplyUp:{cost:1.5},supplyDown:{cost:.7}};
export const newsEffect=news=>({expect:1,demand:0,sense:0,cost:1,...(news?EFFECT[news.id]:{})});
// What the owner reads. It says what is going on, never what to do about it.
export function newsText(shop,news,nameOf=id=>id){
 if(!news)return '';const rival=RIVALS[shop],item=news.item?nameOf(news.item).toLowerCase():'';
 return {rivalSale:rival+' has cut its prices. Customers compare, so your usual prices look higher to them.',rivalShut:rival+' is closed for repairs. Its customers are looking for somewhere else to go.',festival:'The Maple Street festival is on. Many more people are out and about.',saving:'School starts soon and families have a lot to buy. They look twice at every price.',supplyUp:'A bad harvest: a pack of '+item+' costs half as much again.',supplyDown:'A good harvest: a pack of '+item+' costs 30% less.'}[news.id];
}
export const newsTitle=news=>({rivalSale:'A rival cuts prices',rivalShut:'A rival is closed',festival:'Festival',saving:'Families are saving',supplyUp:'Supplies cost more',supplyDown:'Supplies cost less'})[news?.id]||'';

// Goals: she picks one for the next five days. Missing it costs nothing.
export const GOAL_DAYS=5,GOAL_REWARD=20000;
const round=(v,to)=>Math.max(to,Math.round(v/to)*to);
// `recent` holds the last days of all her shops together: profit and customers served, per day.
export function goalOffers({day,recent=[],shops=1}){
 const mean=k=>recent.length?recent.reduce((n,d)=>n+d[k],0)/recent.length:0,third=['serve','steady','fund'][Math.floor(day/GOAL_DAYS)%3];
 const all={profit:{id:'profit',target:round(Math.max(40000*shops,mean('profit')*GOAL_DAYS*1.1),5000)},full:{id:'full',target:3},serve:{id:'serve',target:round(Math.max(130*shops,mean('served')*GOAL_DAYS*1.1),10)},steady:{id:'steady',target:GOAL_DAYS},fund:{id:'fund',target:100000}};
 return [all.profit,all.full,all[third]];
}
export const GOAL_IDS=Object.freeze(['profit','full','serve','steady','fund']);
export function goalText(goal,money){return {profit:['Earn '+money(goal.target)+' profit','Add up the profit of the next '+GOAL_DAYS+' days.'],full:['Three days without empty shelves','Nobody may leave with nothing, '+goal.target+' days in a row.'],serve:['Serve '+goal.target+' customers','Count everyone who buys something in the next '+GOAL_DAYS+' days.'],steady:['A profit every day','Every one of the next '+GOAL_DAYS+' days has to end with a profit.'],fund:['Build an emergency fund','Have at least '+money(goal.target)+' in your wallet after '+GOAL_DAYS+' days, with no debt.']}[goal.id];}
export const startGoal=(offer,day)=>({id:offer.id,target:offer.target,from:day,days:0,have:0});
// After each evening. Returns the goal and whether it is won, lost or still going.
export function goalDay(goal,{profit,served,missed,worked,wallet,loan}){
 const g={...goal,days:goal.days+1},last=g.days>=GOAL_DAYS;
 if(g.id==='profit')g.have=goal.have+profit;if(g.id==='serve')g.have=goal.have+served;if(g.id==='full')g.have=worked&&!missed?goal.have+1:0;if(g.id==='steady')g.have=goal.have+(profit>0?1:0);if(g.id==='fund')g.have=loan?0:wallet;
 if(g.id==='fund')return {goal:g,state:last?g.have>=g.target?'won':'lost':'on'};
 if(g.have>=g.target)return {goal:g,state:'won'};if(last||g.id==='steady'&&profit<=0)return {goal:g,state:'lost'};return {goal:g,state:'on'};
}
