// The first days of owning a shop, one new thing at a time. Each part of the business opens on its own day, counted from
// the day the first shop was bought, so nothing extra is saved. Whatever somebody already uses stays open, and "Show me
// everything" (business.all) opens the lot at once. Only rules here; owner.js draws them.
const LESSONS=Object.freeze([
 {id:'prices',button:'Set prices',day:2,name:'set your own prices',why:'Too high and people walk past. Too low and you work for nothing. Change one price, then look at what happened tonight.'},
 {id:'clean',day:2,name:'keep your shop clean',why:'Yesterday left empty boxes, spills and crumbs. Customers give fewer stars to a messy shop.'},
 {id:'books',day:3,name:'read your books',why:'They show what each day sold, cost and earned.'},
 {id:'team',button:'Meet the helpers',day:3,name:'hire your first helper',why:'A helper serves the people you have no time for, and wants to be paid every day, busy or not.'},
 {id:'plan',button:'Choose a plan',day:4,name:'choose what your shop is known for',why:'Cheap, fine or friendly. Each one brings in different people.'},
 {id:'invest',button:'See the upgrades',day:5,name:'invest in your shop',why:'Better equipment costs money now and earns it back slowly.'},
 {id:'tax',button:'Open the tax jar',day:4,name:'get ready for tax',why:'Every fifth evening one tenth of your profit goes to the city. Put some aside before then.'},
 {id:'goal',button:'See the goals',day:6,name:'pick a goal',why:'Choose something to aim for. Reach it and you earn extra.'},
 {id:'insurance',button:'Look at insurance',day:5,name:'think about insurance',why:'From now on things can break. Insurance costs a little every day, so that an accident costs less.'},
 {id:'money',day:6,name:'put money to work outside your shop',why:'You can buy shares in other companies. They can go up, and they can go down.'}].map(Object.freeze));
export const GUIDE_DAYS=Math.max(...LESSONS.map(l=>l.day));
// Which day of business it is: 1 on the day of the first purchase, 0 without a shop.
export const shopDay=(biz,day)=>{const since=Object.values(biz.shops).map(s=>s.since);return since.length?Math.max(1,day-Math.min(...since)+1):0;};
const any=(biz,f)=>Object.values(biz.shops).some(f),USED={
 prices:b=>any(b,s=>Object.keys(s.prices).length||s.deal),books:b=>any(b,s=>s.history.length>1),team:b=>any(b,s=>s.team.length),plan:b=>any(b,s=>s.plan),
 invest:b=>any(b,s=>s.upgrades.length||s.ad),tax:b=>b.tax.share>0||b.tax.jar>0||b.tax.owed>0||b.tax.paid>0,goal:b=>!!b.goal||b.goalsWon>0,insurance:b=>any(b,s=>s.cover.on||s.broken),money:()=>false,clean:()=>false};
export const isOpen=(biz,id,day)=>{const l=LESSONS.find(l=>l.id===id);return !l||biz.all===true||shopDay(biz,day)>=l.day||!!USED[id](biz);};
export const newToday=(biz,day)=>biz.all?[]:LESSONS.filter(l=>l.day===shopDay(biz,day));
// What opens next, and in how many days. Nothing is left once everything is open.
export function comingUp(biz,day){const n=shopDay(biz,day),shut=LESSONS.filter(l=>!isOpen(biz,l.id,day));if(!n||!shut.length)return null;const d=Math.min(...shut.map(l=>l.day));return {days:d-n,list:shut.filter(l=>l.day===d)};}
// The one thing to do next in a shop. An owner can always do something else.
export function nextStep(s){
 const t=s.today,boxes=Object.keys(s.boxes).length;
 if(t.rush&&!t.rush.done)return 'rush';if(boxes)return 'unpack';if(!t.rush&&!s.team.length)return s.mess.length?'clean':'open';
 return !Object.keys(s.orders).length?'supplies':s.mess.length?'clean':'close';
}
// A starting point for an order: enough for one more day like the ones the shop was bought with, on top of today.
export function suggestOrder(s,supplies){
 const out={};for(const [id,p] of Object.entries(supplies)){const have=(s.stock[id]||0)+(s.boxes[id]||0)+(s.orders[id]||0)*p.uses,packs=Math.round(2*p.start-have/p.uses);if(p.start&&packs>0)out[id]=packs;}return out;
}
