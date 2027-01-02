import assert from 'node:assert/strict';
import test from 'node:test';
import * as F from '../assets/first-days.js';
import * as B from '../assets/shop-business.js';
import {play} from './shop-play.mjs';
const IDS=['cafe','bakery','market'],own=(id,day=1)=>B.buyShop(B.freshBusiness(),id,day).state,ALL=['clean','prices','books','team','plan','invest','tax','goal','insurance','money'];
const has=(html,name)=>html.includes('onclick="shopOwner.'+name+'()"');
test('Each part opens on its own day, counted from the first shop, and what is in use never closes',()=>{
 assert.equal(F.shopDay(B.freshBusiness(),9),0);assert.equal(F.comingUp(B.freshBusiness(),9),null);const b=own('cafe',7);let before=0;
 for(let d=7;d<16;d++){const open=ALL.filter(id=>F.isOpen(b,id,d)).length,n=F.shopDay(b,d),next=F.comingUp(b,d);assert.ok(open>=before);assert.ok(F.newToday(b,d).length<=2,'two new things at most');assert.equal(open-before,F.newToday(b,d).length);before=open;assert.equal(!next,n>=F.GUIDE_DAYS);if(next)assert.equal(next.days,1,'something new every day');}
 assert.equal(before,ALL.length);assert.equal(F.isOpen(b,'team',7+B.HIRE_DAY-1),true);assert.equal(F.isOpen(b,'team',7+B.HIRE_DAY-2),false,'opens when hiring is possible');
 const second=B.buyShop(b,'market',12).state;assert.equal(F.shopDay(second,12),6,'a second shop starts nothing over');
 const edit=f=>({...b,...f}),shop=f=>edit({shops:{cafe:{...b.shops.cafe,...f}}});
 for(const [id,q] of [['prices',shop({prices:{coffee:500}})],['plan',shop({plan:{id:'value',from:7}})],['invest',shop({ad:2})],['team',shop({team:[{}]})],['goal',edit({goalsWon:1})],['tax',edit({tax:{...b.tax,share:10}})],['insurance',shop({cover:{on:true}})]])assert.ok(F.isOpen(q,id,7)&&!F.isOpen(b,id,7),id);
 const all=B.restoreBusiness(JSON.parse(JSON.stringify(edit({all:true}))));assert.ok(ALL.every(id=>F.isOpen(all,id,7)));assert.equal(F.comingUp(all,7),null);assert.equal(B.restoreBusiness({...b,all:'yes'}).all,undefined);
});
test('The suggested order is enough for a normal day and never more than is missing',()=>{
 for(const id of IDS){const s=own(id).shops[id],o=F.suggestOrder(s,B.SUPPLIES[id]);assert.ok(Object.keys(o).length>3);for(const [k,n] of Object.entries(o)){assert.ok(Number.isInteger(n)&&n>0);assert.ok(Math.abs(n-B.SUPPLIES[id][k].start)<=1,k);}
  assert.deepEqual(F.suggestOrder({...s,orders:o},B.SUPPLIES[id]),{},'asking twice adds nothing');assert.ok(B.orderCost(s,o)<150000,id+' '+B.orderCost(s,o));}
});
test('A new owner who follows the next step gets through the first week, and earns',()=>{
 for(const tier of ['sprout','builder','planner'])for(const id of IDS){const w=play(tier),o=w.owner;o.buy(id);assert.match(w.last(),/This is your first day/);let seen=new Set();const start=w.wallet();
  for(let day=1;day<=6;day++){const steps=[];
   for(let i=0;i<9;i++){o.desk(id);if(/A decision to make/.test(w.last())){o.decide(1);o.desk(id);}const html=w.last(),step=F.nextStep(w.shop(id));steps.push(step);
    for(const k of ['prices','plan','goal','invest','team','insurance','tax','books'])assert.equal(has(html,k),F.isOpen(w.city().business,k,day),tier+' '+id+' day '+day+' '+k);
    if(day<F.GUIDE_DAYS){assert.equal(html.split('Do this next').length,2);assert.equal((html.match(/class="primary"/g)||[]).length,1,'one clear button');assert.match(html,/Show me everything now/);assert.ok(w.owner.objective()[0].length>5);}else{assert.doesNotMatch(html,/Do this next|Show me everything/);assert.ok(has(html,'open')||w.shop(id).today.rush?.done);}
    if(step==='open'){w.set(s=>({[id]:{...s[id],today:{...s[id].today,opened:true,rush:{index:4,step:0,level:1,misses:0,done:true,skip:[],make:null}},...(id==='bakery'?{shelf:{roll:12,croissant:10,muffin:10}}:{})}}));}
    else if(step==='clean'){assert.ok(has(html,'clean'));w.set(s=>({[id]:s[id].mess.reduce(B.cleaned,s[id])}));}
    else if(step==='unpack')w.set(s=>({[id]:B.unpackAll(s[id])}));
    else if(step==='supplies'){o.supplies();if(day<F.GUIDE_DAYS)assert.ok(has(w.last(),'suggest'));o.suggest();o.place();if(!Object.keys(w.shop(id).orders).length)break;}
    else if(step==='close')break;}
   assert.ok(steps.indexOf('open')<steps.indexOf('supplies'),steps.join());for(const k of F.newToday(w.city().business,day))seen.add(k.id);
   o.closeUp(true);o.report();if(day<5)assert.match(w.last(),/New today/);if(day<3)assert.doesNotMatch(w.last(),/Tax so far/);}
  assert.equal(seen.size,ALL.length);assert.ok(w.wallet()>start-60000,tier+' '+id+' '+(w.wallet()-start));const sum=w.shop(id).history.reduce((n,h)=>n+h.profit,0);assert.ok(sum>0,id+' earned '+sum);}
});
test('Show me everything opens the whole desk at once, and it stays that way',()=>{
 const w=play('builder'),o=w.owner;o.compare();assert.doesNotMatch(w.last(),/Shares|The bank|End the day/,'only the three shops on day one');o.buy('cafe');o.desk('cafe');assert.ok(!has(w.last(),'tax'));o.everything();for(const k of ['prices','plan','goal','invest','team','insurance','tax','books'])assert.ok(has(w.last(),k),k);assert.doesNotMatch(w.last(),/Do this next/);assert.equal(w.city().business.all,true);o.compare();assert.match(w.last(),/Shares/);
});
test('Somebody who cannot pay for a shop can reach the bank on the first day',()=>{const w=play('builder',{cash:400000});w.owner.compare();assert.match(w.last(),/The bank/);});
