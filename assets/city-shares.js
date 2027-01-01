// Shares in the city's businesses: what there is to buy, how prices move, news, and what an owner holds. Rules only, in
// whole cents. A price depends on the save's own seed and the day, so a reload never changes it, and nobody can know it
// in advance. The same for every player: nothing here looks at age.
import {createRng} from './learning/rng.js';
// `grow` is the usual rise in a day, `bump` how much a normal day jumps about, `pay` what each share pays out on pay day.
const company=(id,name,start,grow,bump,pay,about,risk)=>Object.freeze({id,name,start,grow,bump,pay,about,risk});
export const COMPANIES=Object.freeze([
 company('metro','City Metro',2000,.0022,.007,.008,'People ride the train every day, rain or shine. It grows slowly and pays its owners a little every five days.','Calm'),
 company('airport','Maple Airport',4000,.0045,.016,.004,'Busy when people travel, quiet when they stay at home. Pays its owners a little.','Some ups and downs'),
 company('hotel','Flamingo Hotel',2500,.006,.027,0,'Full in a good season, empty in a bad one. It keeps its earnings to build more rooms.','Big ups and downs'),
 company('drones','Bright Sky Drones',1000,.0075,.06,0,'A young company with a new idea. Its price could double, or you could lose most of your money.','Very risky'),
]);
// How much of each company is inside one share of the mix. The risky one gets the smallest part.
export const INSIDE=Object.freeze({metro:.3,airport:.3,hotel:.25,drones:.15});
export const MIX=Object.freeze({id:'mix',name:'City Mix',start:2400,about:'A little of all four companies in one share. When one has a bad day, the others can make up for it.',risk:'Smoother than most',pay:COMPANIES.reduce((n,c)=>n+c.pay*INSIDE[c.id],0)});
export const SHARES=Object.freeze([...COMPANIES,MIX]),PAY_DAYS=5,MOST=999,BEFORE=30;
export const shareOf=id=>SHARES.find(c=>c.id===id)||null;
// News moves a price overnight. People read it the next morning, when the price has already changed.
const NEWS=[
 {text:'The metro opens a new station.',move:{metro:.05}},{text:'A train broke down and thousands were late.',move:{metro:-.045}},
 {text:'A storm closed the airport for a day.',move:{airport:-.07,hotel:-.04}},{text:'Three new flight routes start at the airport.',move:{airport:.07,hotel:.03}},
 {text:'A big wedding filled every room of the Flamingo Hotel.',move:{hotel:.08}},{text:'Guests complain about noise at the Flamingo Hotel.',move:{hotel:-.08}},
 {text:'The hospital orders drones to carry medicine.',move:{drones:.22}},{text:'A drone landed in a fountain. Customers want answers.',move:{drones:-.2}},{text:'Another company sells a cheaper drone.',move:{drones:-.16}},{text:'Bright Sky Drones wins a prize for its new idea.',move:{drones:.15}},
];
const SLUMP={every:40,fall:3,down:.045,back:14,up:.0095};
const paths=new Map();
// A random number that is usually small and now and then large.
const bell=rng=>rng.next()+rng.next()+rng.next()-1.5;
function path(seed){
 let p=paths.get(seed);if(p)return p;if(paths.size>8)paths.clear();p={days:[{price:Object.fromEntries(COMPANIES.map(c=>[c.id,1])),news:null,slump:0}]};paths.set(seed,p);return p;
}
function dayAt(seed,n){
 const p=path(seed);
 while(p.days.length<=n){
  const d=p.days.length,was=p.days[d-1],rng=createRng('shares:'+seed+':'+d),k=Math.floor(d/SLUMP.every),at=k*SLUMP.every+8+Math.floor(createRng('slump:'+seed+':'+k).next()*14),into=d-at,slump=d>BEFORE&&into>=0&&into<SLUMP.fall?-SLUMP.down:d>BEFORE&&into>=SLUMP.fall&&into<SLUMP.fall+SLUMP.back?SLUMP.up:0;
  const news=!slump&&d%3===1?NEWS[Math.floor(rng.next()*NEWS.length)]:null,price={};
  // Growth adds up steadily instead of running away, and prices slowly find their way back to what a company is worth.
  for(const c of COMPANIES){const worth=Math.log(1+c.grow*d),x=Math.log(was.price[c.id]);price[c.id]=Math.max(.08,Math.exp(x+c.grow/(1+c.grow*d)+bell(rng)*c.bump*2+slump*(c.id==='metro'?.6:c.id==='drones'?1.4:1)+(news?.move[c.id]||0)-(x-worth)*.02));}
  p.days.push({price,news,slump});
 }
 return p.days[n];
}
const nth=(s,day)=>Math.max(0,day-s.from+BEFORE);
export const freshShares=(seed,day)=>({seed:String(seed),from:day,held:{},cost:{},earned:0,paid:0});
export function priceOn(s,id,day){const p=dayAt(s.seed,nth(s,day)).price,c=shareOf(id);return Math.max(50,Math.round((id==='mix'?COMPANIES.reduce((n,q)=>n+p[q.id]*INSIDE[q.id],0):p[id])*c.start/5)*5);}
export const pricesBack=(s,id,day,n=20)=>Array.from({length:n+1},(_,i)=>priceOn(s,id,day-n+i));
// What everybody is talking about this morning.
export function cityNews(s,day){const d=dayAt(s.seed,nth(s,day));return d.news?d.news.text:d.slump<0?'Prices fall all over the city. Many people are worried and sell.':d.slump>0?'The city is slowly getting over the bad days.':'';}
export const worthOf=(s,day)=>SHARES.reduce((n,c)=>n+(s.held[c.id]||0)*priceOn(s,c.id,day),0);
export const costOf=s=>Object.values(s.cost).reduce((a,b)=>a+b,0);
export const holds=s=>SHARES.some(c=>s.held[c.id]>0);
export function buyShares(s,id,n,day,wallet){
 const have=s.held[id]||0;if(!shareOf(id)||!Number.isSafeInteger(n)||n<1||have+n>MOST)return null;const cents=n*priceOn(s,id,day);if(cents>wallet)return null;
 return {cents,state:{...s,held:{...s.held,[id]:have+n},cost:{...s.cost,[id]:(s.cost[id]||0)+cents}}};
}
export function sellShares(s,id,n,day){
 const have=s.held[id]||0;if(!shareOf(id)||!Number.isSafeInteger(n)||n<1||n>have)return null;const cents=n*priceOn(s,id,day),cost=n===have?s.cost[id]:Math.round(s.cost[id]*n/have),held={...s.held,[id]:have-n},left={...s.cost,[id]:s.cost[id]-cost};if(n===have){delete held[id];delete left[id];}
 return {cents,gain:cents-cost,state:{...s,held,cost:left,earned:s.earned+cents-cost}};
}
// Overnight: how much everything she holds changed, and what the companies pay out.
export function nightShares(s,day){
 const change=worthOf(s,day)-worthOf(s,day-1),payout=(day-s.from)%PAY_DAYS?0:SHARES.reduce((n,c)=>n+Math.round((s.held[c.id]||0)*priceOn(s,c.id,day)*c.pay),0);return {change,payout,state:payout?{...s,paid:s.paid+payout}:s};
}
// How much of her shares sits in one single company, counting what is inside the mix.
export function biggest(s,day){const all=worthOf(s,day);if(!all)return null;const mix=(s.held.mix||0)*priceOn(s,'mix',day);return COMPANIES.map(c=>({id:c.id,part:((s.held[c.id]||0)*priceOn(s,c.id,day)+mix*INSIDE[c.id])/all})).sort((a,b)=>b.part-a.part)[0];}
const whole=(v,hi=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=hi;
export function restoreShares(q){
 if(!q||typeof q!=='object'||typeof q.seed!=='string'||!/^[\w-]{1,40}$/.test(q.seed)||!whole(q.from,1e5)||!q.from)return null;const s=freshShares(q.seed,q.from);
 for(const c of SHARES)if(whole(q.held?.[c.id],MOST)&&q.held[c.id]){s.held[c.id]=q.held[c.id];s.cost[c.id]=whole(q.cost?.[c.id])?q.cost[c.id]:q.held[c.id]*c.start;}
 if(Number.isSafeInteger(q.earned))s.earned=q.earned;if(whole(q.paid))s.paid=q.paid;return s;
}
