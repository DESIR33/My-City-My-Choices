import assert from 'node:assert/strict';
import test from 'node:test';
import * as B from '../assets/shop-business.js';
import * as C from '../assets/cleaning-rules.js';
import {onFloor,routeOn,nearestOn} from '../assets/shop-hands.js';
import {play} from './shop-play.mjs';
const {PLACES}=await import('../assets/shop-cleaning.js');
const IDS=['cafe','bakery','market'],EVERYTHING=id=>Object.entries(C.SLOTS[id]).flatMap(([k,n])=>Array.from({length:n},(_,i)=>k+'-'+i));
const shop=(id,change={})=>({...B.buyShop(B.freshBusiness(),id,1).state.shops[id],...change}),day=(s,t={})=>B.closeShop({...s,today:{...s.today,opened:true,...t}});
test('Mess comes from a day’s work and its deliveries, is the same after a reload, and has a place of its own',()=>{
 for(const id of IDS){assert.deepEqual(shop(id).mess,[],'a new shop is clean');
  let s=shop(id,{orders:{[Object.keys(B.SUPPLIES[id])[0]]:8}});const a=day(s).state.mess,b=day(JSON.parse(JSON.stringify(s))).state.mess;assert.deepEqual(a,b);assert.ok(a.length>=2&&a.length<=6,id+' '+a);assert.equal(a.some(m=>C.kindOf(m)==='box'),id!=='market','store boxes are full until they are unpacked');
  assert.deepEqual(B.closeShop(shop(id)).state.mess,[],'nobody came, nothing got dirty');
  for(let d=0;d<30;d++)s=day({...s,orders:{[Object.keys(B.SUPPLIES[id])[0]]:8}}).state;assert.ok(s.mess.length<=EVERYTHING(id).length);assert.deepEqual(B.restoreBusiness({shops:{[id]:s}}).shops[id].mess,s.mess);
  assert.deepEqual(C.restoreMess(id,['spot-1','spot-1','spot-99','__proto__',5,null,'box-0']),['box-0','spot-1']);assert.deepEqual(C.restoreMess(id,'x'),[]);}
});
test('Customers notice: cleaning earns stars, leaving it costs some, and helpers do part of the work',()=>{
 for(const id of IDS){const s=shop(id),dirty=day({...s,mess:EVERYTHING(id)}).report,clean=day(s,{cleaned:4}).report,same=day(s).report;assert.ok(clean.rating>same.rating&&same.rating>dirty.rating);assert.ok(same.rating-dirty.rating<=.13);assert.equal(dirty.profit,same.profit,'it costs stars, not money');
  const helper=B.applicants({day:3,shop:id})[1],full={...s,mess:EVERYTHING(id),stock:Object.fromEntries(Object.keys(s.stock).map(k=>[k,300]))},one=day({...full,team:[helper]}),two=day({...full,team:[helper,helper]});assert.equal(one.report.helped,C.HELPER_CLEANS);assert.ok(two.state.mess.length<one.state.mess.length);}
 const s={...shop('cafe'),mess:['box-0','spot-1']};assert.equal(B.cleaned(s,'wipe-0'),s);const q=B.cleaned(B.cleaned(s,'box-0'),'box-0');assert.deepEqual(q.mess,['spot-1']);assert.equal(q.today.cleaned,1,'counts once');
 assert.equal(C.messList(['box-0','box-1','spot-0','bag-0']),'2 empty boxes, a spill and a full trash bag');assert.equal(C.messList(['box-0']),'an empty box');
});
test('Everything can be reached on foot in every shop',()=>{
 for(const id of IDS){const P=PLACES[id],from={x:P.start.at[0],z:P.start.at[1]};assert.ok(onFloor(P.floor,from.x,from.z),id);for(const [k,n] of Object.entries(C.SLOTS[id]))assert.equal(P[k].length,n,id+' '+k);
  const all=[...['box','spot','wipe','bag'].flatMap(k=>P[k].map((p,i)=>[k+i,p])),...['paper','trash','cart'].map(k=>[k,P[k]])];
  for(const [name,p] of all){const x=p[0],z=p.at(-1),n=nearestOn(P.floor,x,z);assert.ok(Math.hypot(n.x-x,n.z-z)<1.5,id+' '+name+' '+Math.hypot(n.x-x,n.z-z));assert.ok(routeOn(P.floor,from,n),id+' '+name);}}
});
test('She cleans a whole shop by following the next step, and every job is saved as it is done',()=>{
 for(const id of IDS){const w=play('builder');w.owner.buy(id);w.set(s=>({[id]:{...s[id],mess:EVERYTHING(id)}}));w.owner.desk(id);assert.match(w.last(),/Do this next<\/small><strong>Clean up/);w.owner.clean();let n=EVERYTHING(id).length,steps=0;const said=new Set();
  while(w.hands.active()){assert.ok(steps++<300,[...said].join(' / '));const s=w.hands.session;said.add(s.coach());const g=s.guide();if(!g){w.run(.5);continue;}w.use(g.id);const now=w.shop(id).mess.length;assert.ok(now<=n);n=now;}
  assert.equal(n,0);assert.equal(w.shop(id).today.cleaned,EVERYTHING(id).length);assert.match(w.last(),/Everything shines/);assert.doesNotMatch(w.last(),/Clean up/);for(const t of ['Flatten the empty box','Bring the cardboard to the blue bin','Bring the bag to the gray trash bin','Mop up the spill',id==='market'?'Wipe the counter':'Wipe the table'])assert.ok(said.has(t),t);}
});
test('The right tool and the right bin matter, and boxes she only carries are not gone yet',()=>{
 const w=play('builder'),o=w.owner;o.buy('cafe');w.set(s=>({cafe:{...s.cafe,mess:['box-0','spot-0','wipe-0','bag-0']}}));o.desk('cafe');o.clean();const last=()=>w.log.said.at(-1),left=()=>w.shop('cafe').mess.length;
 w.use('spot-0');assert.match(last(),/needs the mop/);w.use('cloth');w.use('spot-0');assert.match(last(),/needs the mop/);w.use('mop');w.use('wipe-0');assert.match(last(),/needs the cloth/);assert.equal(left(),4);
 w.use('box-0');w.use('box-0');w.use('trash');assert.match(last(),/blue bin/);assert.equal(left(),4);w.use('mop');assert.match(last(),/hands are full/);w.cleaning.leave();assert.equal(left(),4);assert.match(w.last(),/Still to clean: an empty box, a spill, a dirty table and a full trash bag/);
 o.clean();w.use('box-0');w.use('box-0');w.use('paper');assert.equal(left(),3);w.use('bag-0');w.use('paper');assert.match(last(),/gray bin/);w.use('trash');assert.equal(left(),2);
});
test('Unpacking in the store leaves an empty box for every product',()=>{
 const w=play('builder'),o=w.owner;o.buy('market');w.set(s=>({market:{...s.market,boxes:{milk:12,soap:12}}}));o.desk('market');o.unpack();for(const id of ['milk','soap']){w.use('box-'+id);while(w.shop('market').boxes[id])w.use('shelf-'+id);}w.until(()=>!w.hands.active());assert.deepEqual(w.shop('market').mess,['box-0','box-1']);
});
test('The evening report says what customers saw',()=>{
 const w=play('builder'),o=w.owner,ready=mess=>w.set(s=>({cafe:{...s.cafe,mess,today:{...s.cafe.today,opened:true,event:null,rush:{index:4,step:0,level:1,misses:0,done:true,skip:[],make:null}}}}));o.buy('cafe');ready(['spot-0','box-0']);o.closeUp(true);o.report();assert.match(w.last(),/Customers saw 2 things you had not cleaned/);
 ready(['spot-0']);o.desk('cafe');if(/A decision/.test(w.last()))o.decide(1);o.clean();w.use('mop');for(let i=0;i<3;i++)w.use('spot-0');w.until(()=>!w.hands.active());o.closeUp(true);o.report();assert.match(w.last(),/Your shop was spotless/);
});
