// Owning Maple Cafe, Maple Bakery or Maple Market: what a shop costs to buy and run, its stock, prices, upgrades, team,
// reputation and books, and what a day brings in. Rules only, in whole cents; owner.js shows them and holds the wallet.
// Prices and costs are the same for every player. Nothing here looks at age.
import {createRng} from './learning/rng.js';
import {addBox,nightMess,messFeels,restoreMess} from './cleaning-rules.js';
import {TOWN} from './economy.js';
import {CAFE_MENU,BAKERY_MENU,menuPrice} from './city-rules.js';
import {GOODS,goodPrice} from './market-rules.js';
import {pull,clampPrice,PLANS,planSense,planStrength,newsOn,newsEffect,GOAL_IDS,GOAL_DAYS} from './shop-strategy.js';
import {PREMIUM,SLOW,accidentOn,accident,repairCost,freshTax,freshCover,restoreTax,restoreCover,restoreBroken} from './shop-safety.js';
export const START_MONEY=1000000,SHOP_PRICE=500000,HIRE_DAY=3,TEAM_MAX=3,LOAN_STEP=100000,LOAN_FEE=.1,LOAN_MAX=300000,RUSH=4,SOLO=30,TIP=200;
const supply=(name,uses,cost,start=1)=>Object.freeze({name,uses,cost,start});
// A pack of each supply: how many it makes, what it costs, and how many packs come with the shop.
export const SUPPLIES=Object.freeze({
 cafe:Object.freeze({beans:supply('Coffee beans',24,2400),milk:supply('Milk',20,1600),cocoa:supply('Cocoa',16,1600),oranges:supply('Oranges',12,1800),fruit:supply('Fresh fruit',12,1200),bread:supply('Bread',14,1400),cheese:supply('Cheese',14,1700)}),
 // Measured in batches: one batch uses one of each ingredient on its card.
 bakery:Object.freeze({flour:supply('Flour',6,2400),milk:supply('Milk',6,1500),butter:supply('Butter',5,2200),blueberries:supply('Blueberries',4,2400)}),
 market:Object.freeze(Object.fromEntries(GOODS.map(g=>[g.id,supply(g.name,12,Math.round(goodPrice(g.id)*.6/5)*5*12,['bread','milk','eggs','apples','pasta','soup','cereal','juice'].includes(g.id)?1:0)]))),
});
export const SHOPS=Object.freeze({
 cafe:Object.freeze({id:'cafe',name:'Maple Cafe',kind:'cafe',running:7000,demand:44,basket:2,about:'Make drinks and lunches to order. Few supplies to track, and quick hands count.'}),
 bakery:Object.freeze({id:'bakery',name:'Maple Bakery',kind:'bakery',running:7000,demand:42,basket:2.4,about:'Bake in the morning and sell all day. Bake too little and you sell out. Bake too much and it goes stale.'}),
 market:Object.freeze({id:'market',name:'Maple Market',kind:'grocery store',running:8000,demand:40,basket:4,about:'Keep 18 products on the shelves. Small earnings on each thing, so full shelves and many customers matter.'}),
});
// A batch fills the oven. One that got too dark has to be sorted, and part of it is lost.
export const BAKED_IDS=Object.freeze(['roll','croissant','muffin']),BATCH=36,BURNT=24;
export const BATCH_USES=Object.freeze({roll:['flour','milk','butter'],croissant:['flour','milk','butter'],muffin:['flour','milk','blueberries']});
// What one of everything on the cafe menu takes out of the storeroom.
export const RECIPE_USES=Object.freeze({coffee:['beans'],espresso:['beans'],latte:['beans','milk'],cocoa:['cocoa','milk'],juice:['oranges'],fruit:['fruit'],sandwich:['bread','cheese']});
export const menuOf=id=>id==='cafe'?CAFE_MENU:id==='bakery'?BAKERY_MENU.filter(m=>BAKED_IDS.includes(m.id)):GOODS;
export const fairPrice=(shop,item)=>shop==='market'?goodPrice(item):menuPrice(menuOf(shop).find(m=>m.id===item),TOWN);
// Older saves kept one of five steps for each price. New ones keep the price itself.
const OLD_STEPS=[.75,.9,1,1.15,1.35];
export const priceAt=(shop,item,step)=>clampPrice(fairPrice(shop,item),fairPrice(shop,item)*OLD_STEPS[step]);
export const priceOf=(s,item)=>s.prices[item]??fairPrice(s.id,item);
// What is going on today, and what it does to costs and customers.
export const newsFor=(s,day=s.today.day)=>day-s.since<2?null:newsOn(s.id,day);
const planGives=(s,k)=>s.plan?PLANS[s.plan.id][k]*planStrength(s.plan,s.today.day):0;
const supplyFactor=(s,id)=>{const n=newsFor(s);return (n?.item===id?newsEffect(n).cost:1)*(1-planGives(s,'saves'));};
// What one costs to make or to buy in. With a shop it is today's cost, without one the usual cost.
export function unitCost(shop,item,s=null){
 const S=SUPPLIES[shop],one=id=>S[id].cost/S[id].uses*(s?supplyFactor(s,id):1);if(shop==='market')return Math.round(one(item));if(shop==='cafe')return Math.round(RECIPE_USES[item].reduce((n,id)=>n+one(id),0));
 return Math.round(BATCH_USES[item].reduce((n,id)=>n+one(id),0)/BATCH);
}
// Her prices next to the usual ones: 1 is the same, 1.1 is ten percent more.
export const priceLevel=s=>{const m=menuOf(s.id);return m.reduce((n,i)=>n+priceOf(s,i.id)/fairPrice(s.id,i.id),0)/m.length;};
export const UPGRADES=Object.freeze({
 sign:Object.freeze({name:'A bright new sign',cost:40000,text:'More people notice you. 12% more customers, every day.',demand:.12}),
 seats:Object.freeze({name:'More room for customers',cost:90000,text:'Space for more people at once. 20% more customers, every day.',demand:.2}),
 machine:Object.freeze({name:'Faster equipment',cost:120000,text:'You and your team can serve 12 more customers a day.',speed:12}),
 cooling:Object.freeze({name:'Better storage',cost:70000,text:'Each pack you order costs 8% less, because you can buy in bulk.',saves:.08}),
});
export const AD=Object.freeze({name:'Flyers around town',cost:12000,days:3,demand:.3});
const NAMES=['Ava','Ben','Carla','Diego','Ella','Farid','Grace','Hugo','Iris','Jonah','Kira','Leo'];
// Three people who would like a job today.
export function applicants({day,shop}){
 const rng=createRng(`applicants:${shop}:${Math.floor(day/2)}`),names=rng.shuffle(NAMES);return [[6000,15,.55,'New to this, eager to learn.'],[8500,24,.8,'Has worked in a shop before.'],[11500,33,.95,'Fast, careful and friendly.']].map(([wage,speed,care,note],i)=>({name:names[i],wage,speed,care,note}));
}
// Something that asks for a decision, every other day.
const EVENTS=Object.freeze([
 {id:'repair',text:'An old part wore out and only half of your equipment works. Insurance does not pay for things that wear out.',options:[{label:'Call the repair shop',cost:15000,demand:0,say:'Fixed before opening.'},{label:'Work around it today',cost:0,demand:-.4,say:'The line moves slowly, and some people give up.'}]},
 {id:'school',text:'The school asks you to help pay for its sports day. Your name would be on the banner.',options:[{label:'Support the sports day',cost:10000,demand:.25,rating:.15,say:'Families come by to say thank you.'},{label:'Not this time',cost:0,demand:0,say:'The school understands.'}]},
 {id:'rain',text:'Heavy rain is on the way. Fewer people will walk past today.',options:[{label:'Offer free delivery',cost:5000,demand:-.05,rating:.05,say:'Customers order from home.'},{label:'Wait it out',cost:0,demand:-.3,say:'It is a quiet day.'}]},
 {id:'review',text:'A local writer is visiting shops on Maple Street today.',options:[{label:'Put out free samples',cost:6000,demand:.1,rating:.2,say:'“A lovely stop,” says the review.'},{label:'Carry on as usual',cost:0,demand:0,rating:-.05,say:'The review is short.'}]},
]);
export function dayEvent({day,shop}){if(day<2||day%2)return null;return EVENTS[Math.floor(createRng(`event:${shop}:${day}`).next()*EVENTS.length)];}

export const freshBusiness=()=>({version:1,shops:{},loan:0,gift:false,goal:null,goalsWon:0,tax:freshTax()});
export function buyShop(biz,id,day){
 if(!SHOPS[id]||biz.shops[id])return {ok:false,reason:'This shop already has an owner.'};const stock={};for(const [k,p] of Object.entries(SUPPLIES[id]))stock[k]=p.uses*p.start;
 const s={id,since:day,stock,shelf:id==='bakery'?{roll:6,croissant:6,muffin:6}:{},orders:{},boxes:{},prices:{},upgrades:[],ad:0,team:[],rating:3,earned:0,history:[],plan:null,deal:null,regulars:0,habit:1,cover:freshCover(),broken:null,mess:[],today:freshToday(day)};
 return {ok:true,state:{...biz,shops:{...biz.shops,[id]:s}}};
}
export const freshToday=day=>({day,rush:null,opened:false,sales:0,tips:0,served:0,careful:0,lost:0,used:0,spent:0,cleaned:0,event:null});
export const supplyCost=(s,id)=>Math.round(SUPPLIES[s.id][id].cost*supplyFactor(s,id)*(1-s.upgrades.reduce((n,u)=>n+(UPGRADES[u].saves||0),0))/5)*5;
// Orders arrive tomorrow. Today costs a quarter more.
export const orderCost=(s,order,express=false)=>Math.round(Object.entries(order).reduce((n,[id,packs])=>n+packs*supplyCost(s,id),0)*(express?1.25:1));
export function receive(s,order){
 const stock={...s.stock},boxes={...s.boxes};for(const [id,packs] of Object.entries(order)){const n=packs*SUPPLIES[s.id][id].uses;if(s.id==='market')boxes[id]=(boxes[id]||0)+n;else stock[id]=(stock[id]||0)+n;}return {...s,stock,boxes};
}
export const has=(s,ids)=>ids.every(id=>(s.stock[id]||0)>0);
const eachCost=(s,id)=>SUPPLIES[s.id][id].cost/SUPPLIES[s.id][id].uses*supplyFactor(s,id);
export function useUp(s,ids){if(!has(s,ids))return null;const stock={...s.stock};let cost=0;for(const id of ids){stock[id]--;cost+=eachCost(s,id);}return {...s,stock,today:{...s.today,used:s.today.used+Math.round(cost)}};}
export const canMake=(s,item)=>s.id==='cafe'?has(s,RECIPE_USES[item]):s.id==='bakery'?(s.shelf[item]||0)>0:(s.stock[item]||0)>0;
export const REGULARS=8;
export const regularsMax=s=>s.plan?.id==='friendly'?REGULARS*2:REGULARS;
const clampRating=r=>Math.round(Math.max(1,Math.min(5,r))*100)/100;
export const stars=r=>'★'.repeat(Math.round(r))+'☆'.repeat(5-Math.round(r));
// How much people like today's prices. They compare with what they expect, which news and rivals can change.
const pulls=(s,at=id=>priceOf(s,id))=>{const e=newsEffect(newsFor(s)),sense=planSense(s.plan,s.today.day,s.rating)+e.sense;return Object.fromEntries(menuOf(s.id).map(m=>[m.id,pull(at(m.id)/fairPrice(s.id,m.id)/e.expect,sense)]));};
const liking=(s,at)=>{const p=pulls(s,at),all=Object.values(p),mean=all.reduce((a,b)=>a+b,0)/all.length;return s.deal&&p[s.deal]>mean?mean*.7+Math.min(2.2,p[s.deal])*.3:mean;};
// How many people would like to buy something today. Regulars come whatever the weather.
export function demandOf(s,at){
 const more=s.upgrades.reduce((n,u)=>n+(UPGRADES[u].demand||0),0)+(s.ad>0?AD.demand:0)+(s.today.event?.demand||0)+newsEffect(newsFor(s)).demand;
 return Math.max(0,Math.round(SHOPS[s.id].demand*(.55+s.rating*.15)*liking(s,at)*Math.max(.2,1+more)))+s.regulars;
}
// How many more would have come at the usual prices.
export const scaredOff=s=>Math.max(0,demandOf(s,id=>fairPrice(s.id,id))-demandOf(s));
export const capacityOf=s=>Math.round(((s.today.opened?SOLO:0)+s.team.reduce((n,t)=>n+t.speed,0)+(s.today.opened||s.team.length?s.upgrades.reduce((n,u)=>n+(UPGRADES[u].speed||0),0):0))*(1+planGives(s,'speed'))*(s.broken?SLOW:1));
// The rest of the day, after the rush the player worked by hand. Real stock goes out, and what has run out is missed.
export function runDay(s){
 const rng=createRng(`day:${s.id}:${s.today.day}`),want=demandOf(s),room=capacityOf(s),stock={...s.stock},shelf={...s.shelf},out={},sold={},each=id=>eachCost(s,id);let served=0,missed=0,sales=0,used=0,baked=0;
 // A team with ingredients bakes what the shelf is short of.
 if(s.id==='bakery'&&s.team.length)for(const id of [...BAKED_IDS].sort((a,b)=>(shelf[a]||0)-(shelf[b]||0)))if((shelf[id]||0)<18&&baked<s.team.length&&BATCH_USES[id].every(i=>stock[i]>0)){for(const i of BATCH_USES[id]){stock[i]--;used+=each(i);}shelf[id]=(shelf[id]||0)+BATCH;baked++;}
 const like=pulls(s),menu=menuOf(s.id).map(m=>({id:m.id,w:like[m.id]*(s.deal===m.id?1.5:1)})),sum=menu.reduce((n,m)=>n+m.w,0),pick=()=>{let v=rng.next()*sum;for(const m of menu)if((v-=m.w)<=0)return m.id;return menu[0].id;};
 const avg=SHOPS[s.id].basket,visits=room?Math.min(want,room):0;
 for(let i=0;i<visits;i++){const n=Math.max(1,Math.floor(avg)+(rng.next()<avg%1?1:0));let got=0;for(let k=0;k<n;k++){const id=pick();let ok=false;if(s.id==='cafe'){const r=RECIPE_USES[id];if(r.every(q=>stock[q]>0)){for(const q of r){stock[q]--;used+=each(q);}ok=true;}}else if(s.id==='bakery'){if(shelf[id]>0){shelf[id]--;ok=true;}}else if(stock[id]>0){stock[id]--;used+=each(id);ok=true;}
   if(ok){got++;sold[id]=(sold[id]||0)+1;sales+=priceOf(s,id);}else out[id]=(out[id]||0)+1;}got?served++:missed++;}
 return {want,room,served,missed,crowded:room?Math.max(0,want-room):0,sales,used:Math.round(used),out,sold,stock,shelf,baked};
}
// Closes the books on a day for one shop: everything earned and paid, the new rating, and deliveries for tomorrow.
export function closeShop(s){
 const day=s.today.day,worked=s.today.opened||s.team.length>0,r=worked?runDay(s):{want:demandOf(s),room:0,served:0,missed:0,crowded:0,sales:0,used:0,out:{},sold:{},stock:{...s.stock},shelf:{...s.shelf},baked:0};
 const wages=s.team.reduce((n,t)=>n+t.wage,0),running=SHOPS[s.id].running,stale={};let waste=0;
 // Baked goods do not keep: what is left at night is given away.
 if(s.id==='bakery')for(const id of BAKED_IDS){const n=r.shelf[id]||0;if(n){stale[id]=n;waste+=n*unitCost('bakery',id,s);r.shelf[id]=0;}}
 // Whole dollars, so that the day is easy to add up. What was given away counts as stock used only once.
 const dollars=c=>Math.round(c/100)*100,sales=s.today.sales+r.sales,tips=s.today.tips,used=dollars(s.today.used+r.used),extra=s.today.spent,promise=s.plan?PLANS[s.plan.id].cost:0,cover=s.cover.on?PREMIUM[s.id]:0,profit=sales+tips-used-wages-running-extra-promise-cover,served=s.today.served+r.served,missed=s.today.lost+r.missed;
 const care=s.team.length?s.team.reduce((n,t)=>n+t.care,0)/s.team.length:.75,shareOut=missed/Math.max(1,served+missed),level=priceLevel(s),news=newsFor(s),fine=s.plan?.id==='quality'&&s.rating>=3.5?1.3:1.1,dear=Math.max(0,level-fine);
 let change=worked?(care-.6)*.25+(s.today.served?s.today.careful/s.today.served*.12:0)-Math.min(.5,shareOut*.9)-(r.crowded>r.room*.5?.06:0)-Math.min(.25,dear*.6)+(s.plan?.id==='quality'?.04:0):-.12;change+=s.today.event?.rating||0;const feels=worked?messFeels(s):0;change+=feels;
 // Regulars like a shop that is open, stocked, and costs what it did last time. A big jump sends them away.
 const jump=level/s.habit,gone=!worked?1:jump>1.1?Math.ceil((jump-1)*20):shareOut>.25?2:0,came=worked&&!gone&&jump<1.05&&s.rating>=2.8?s.plan?PLANS[s.plan.id].regulars:1:0,regulars=Math.max(0,Math.min(Math.max(regularsMax(s),s.regulars-1),s.regulars-gone+came));
 const loss=Object.entries(r.sold).reduce((n,[id,k])=>n+Math.max(0,unitCost(s.id,id,s)-priceOf(s,id))*k,0);
 const packs=Object.values(s.orders).reduce((a,b)=>a+b,0),night=nightMess(s,{served:worked?served:0,packs});
 const report={mess:s.mess.length,cleaned:s.today.cleaned,helped:night.helped,cover,broken:s.broken?.id||null,level,news,promise,plan:s.plan?.id||null,dear:worked?scaredOff(s):0,loss,regulars,regularsWas:s.regulars,room:r.room,event:s.today.event?.id||null,flyers:s.ad>0,day,worked,sales,tips,used,wages,running,extra,profit,served,missed,crowded:r.crowded,want:r.want,out:r.out,stale,waste,baked:r.baked,hand:s.today.served,rating:clampRating(s.rating+change),was:s.rating};
 let next={...s,mess:night.mess,stock:r.stock,shelf:r.shelf,rating:report.rating,ad:Math.max(0,s.ad-1),earned:s.earned+profit,regulars,habit:worked?Math.round((s.habit+(level-s.habit)*.3)*1000)/1000:s.habit,history:[...s.history,{day,sales:sales+tips,profit,served,missed,level:Math.round(level*100),kept:sales+tips-used,want:r.want,mark:news?.id||(s.ad>0?'flyers':s.today.event?.demand?'event':'')}].slice(-14),today:freshToday(day+1)};
 // What breaks in the night is found in the morning. Insurance counts only if it was paid for today.
 const hit=s.broken?null:accidentOn(s.id,day+1,s.since);next={...next,cover:{...s.cover,paid:s.cover.paid+cover},broken:hit?{id:hit.id,covered:s.cover.on,seen:false}:s.broken};
 const orders=s.orders;next={...receive(next,orders),orders:{}};
 // Someone on the team unpacks deliveries overnight; without a team they wait for the player.
 if(s.id==='market'&&s.team.length)next=unpackAll(next);
 return {state:next,report,arrived:orders,cash:r.sales-wages-running-promise-cover};
}
// Repairs count as a cost of the day. What the insurance pays never touches her wallet.
export function repair(s){const cost=repairCost(s.id,s.broken);if(!s.broken)return null;const back=s.broken.covered?accident(s.id,s.broken.id).cost-cost:0;return {cost,back,state:{...s,broken:null,cover:{...s.cover,back:s.cover.back+back},today:{...s.today,spent:s.today.spent+cost}}};}
export function unpackAll(s){const stock={...s.stock};for(const [id,n] of Object.entries(s.boxes))stock[id]=(stock[id]||0)+n;return {...s,stock,boxes:{}};}
export const cleaned=(s,id)=>s.mess.includes(id)?{...s,mess:s.mess.filter(m=>m!==id),today:{...s.today,cleaned:s.today.cleaned+1}}:s;
export const emptied=s=>({...s,mess:addBox(s.id,s.mess)});
export const rated=(s,change)=>({...s,rating:clampRating(s.rating+change)});
export const worth=s=>Math.round(SHOP_PRICE*.6*(.5+s.rating/6));

// The rush worked by hand: which customer, which step, and how it is going.
export const startRush=(s,level=1)=>s.today.rush?s:{...s,today:{...s.today,opened:true,rush:{index:0,step:0,level:Math.max(1,Math.min(5,level)),misses:0,done:false,skip:[],make:null}}};
export const rushLength=s=>s.id==='bakery'?3:s.id==='market'?3:RUSH+(s.rating>=4?1:0);

const whole=(v,hi=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=hi,counts=(o,ids,hi=5000)=>Object.fromEntries(ids.flatMap(id=>whole(o?.[id],hi)?[[id,o[id]]]:[]));
export function restoreBusiness(saved){
 const b=freshBusiness();if(!saved||typeof saved!=='object')return b;if(whole(saved.loan,LOAN_MAX*2))b.loan=saved.loan;b.gift=saved.gift===true;if(saved.all===true)b.all=true;b.tax=restoreTax(saved.tax);if(whole(saved.goalsWon,1e5))b.goalsWon=saved.goalsWon;
 {const g=saved.goal;if(g&&GOAL_IDS.includes(g.id)&&whole(g.target)&&g.target&&whole(g.from,1e5)&&whole(g.days,GOAL_DAYS-1)&&Number.isSafeInteger(g.have))b.goal={id:g.id,target:g.target,from:g.from,days:g.days,have:g.have};}
 for(const id of Object.keys(SHOPS)){const q=saved.shops?.[id];if(!q||typeof q!=='object'||!whole(q.since,1e5))continue;const sup=Object.keys(SUPPLIES[id]),menu=menuOf(id).map(m=>m.id),t=q.today||{},r=t.rush;
  const s={id,since:q.since,stock:{...Object.fromEntries(sup.map(k=>[k,0])),...counts(q.stock,sup)},shelf:id==='bakery'?counts(q.shelf,BAKED_IDS):{},orders:counts(q.orders,sup,50),boxes:id==='market'?counts(q.boxes,sup):{},prices:Object.fromEntries(menu.flatMap(m=>{const v=q.prices?.[m];return !whole(v,1e5)?[]:[[m,v<5?priceAt(id,m,v):clampPrice(fairPrice(id,m),v)]];})),upgrades:Object.keys(UPGRADES).filter(u=>q.upgrades?.includes?.(u)),ad:whole(q.ad,30)?q.ad:0,
   team:(Array.isArray(q.team)?q.team:[]).filter(p=>p&&NAMES.includes(p.name)&&whole(p.wage,50000)&&whole(p.speed,60)&&Number.isFinite(p.care)&&p.care>=0&&p.care<=1).slice(0,TEAM_MAX).map(({name,wage,speed,care})=>({name,wage,speed,care})),rating:Number.isFinite(q.rating)?clampRating(q.rating):3,earned:Number.isSafeInteger(q.earned)?q.earned:0,
   history:(Array.isArray(q.history)?q.history:[]).filter(h=>h&&whole(h.day,1e5)&&whole(h.sales)&&Number.isSafeInteger(h.profit)).slice(-14).map(h=>({day:h.day,sales:h.sales,profit:h.profit,served:whole(h.served)?h.served:0,missed:whole(h.missed)?h.missed:0,...(whole(h.level,400)&&h.level?{level:h.level,kept:Number.isSafeInteger(h.kept)?h.kept:0,want:whole(h.want)?h.want:0,mark:typeof h.mark==='string'&&/^[a-zA-Z]{0,12}$/.test(h.mark)?h.mark:''}:{})})),plan:PLANS[q.plan?.id]&&whole(q.plan.from,1e5)?{id:q.plan.id,from:q.plan.from}:null,deal:menu.includes(q.deal)?q.deal:null,regulars:whole(q.regulars,REGULARS*2)?q.regulars:0,habit:Number.isFinite(q.habit)&&q.habit>=.3&&q.habit<=2?q.habit:1,cover:restoreCover(q.cover),broken:restoreBroken(id,q.broken),today:freshToday(whole(t.day,1e5)&&t.day>0?t.day:1)};
  const d=s.today;d.opened=t.opened===true;s.mess=restoreMess(id,q.mess);for(const k of ['sales','tips','served','careful','lost','used','spent','cleaned'])if(whole(t[k]))d[k]=t[k];
  const e=EVENTS.find(v=>v.id===t.event?.id),o=e?.options[t.event.choice];if(o)d.event={id:e.id,choice:t.event.choice,demand:o.demand||0,rating:o.rating||0};
  if(r&&whole(r.index,9)&&whole(r.step,3))d.rush={index:r.index,step:r.step,level:whole(r.level,5)&&r.level?r.level:1,misses:whole(r.misses,999)?r.misses:0,done:r.done===true,skip:(Array.isArray(r.skip)?r.skip:[]).filter(v=>menu.includes(v)),make:menu.includes(r.make)||r.make==='none'&&id==='bakery'?r.make:null};
  b.shops[id]=s;}
 return b;
}
export const takeEvent=(s,choice)=>{const e=dayEvent({day:s.today.day,shop:s.id}),o=e?.options[choice];return o&&!s.today.event?{cost:o.cost,say:o.say,state:{...s,today:{...s.today,spent:s.today.spent+o.cost,event:{id:e.id,choice,demand:o.demand||0,rating:o.rating||0}}}}:null;};
// The bank lends in steps and asks for a fee on top. Whoever borrows pays back more than they got.
export const loanFee=amount=>Math.round(amount*LOAN_FEE);
