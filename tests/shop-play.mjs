// Plays the owner's morning in a shop without a screen: the real session, rules and business, with a stand-in for the
// first-person engine (shop-hands.js) that uses whatever it is told to. Shared by the shop tests.
import * as THREE from 'three';
const fields={},ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true});
globalThis.document={querySelector:s=>fields[s]??=({textContent:'',innerHTML:'',className:'',classList:{add(){}},scrollIntoView(){}}),querySelectorAll:()=>[],createElement:()=>({width:0,height:0,getContext:()=>ctx})};globalThis.window=globalThis;
const {createOwner}=await import('../assets/owner.js'),{createCafeCounter}=await import('../assets/cafe-counter.js'),{createBakeryCounter}=await import('../assets/bakery-counter.js'),{createBakeryKitchen}=await import('../assets/bakery-hands.js'),{createMarket}=await import('../assets/market-hands.js'),{createGoods}=await import('../assets/market-goods.js'),{createCleaning}=await import('../assets/shop-cleaning.js');
const {restoreGreenhouse}=await import('../assets/greenhouse-rules.js'),{restoreBusiness}=await import('../assets/shop-business.js'),{restoreCityLife,freshCityLife}=await import('../assets/city-rules.js'),{freshLearning,levelFor}=await import('../assets/learning/mastery.js'),{formatMoney}=await import('../assets/economy.js');
export {levelFor};
export function play(tier,{cash=1000000,day=1}={}){
 const actor=(x=0,z=0)=>{const a=new THREE.Group();a.position.set(x,.21,z);a.userData.character={last:new THREE.Vector2()};return a;},log={panels:[],notes:[],said:[],nights:[]},made=[];
 let wallet=cash,city=freshCityLife(),learning={...freshLearning('t'),tier},session=null,held=null,tools=[],now=day;const where={x:0,z:0};
 const hands={begin(s){session=s;where.x=s.start.at[0];where.z=s.start.at[1];},end(){const s=session;session=null;held=null;tools=[];s?.end();},active:()=>!!session,hold(o){const was=held;held=o;was?.removeFromParent?.();return was;},get held(){return held;},hand:()=>[0,1,0],
  fly(m,a,b,done){done?.();},view(){},face(){},say(t,kind){log.said.push(t);if(kind==='no')log.no=(log.no||0)+1;},ticket(h){log.ticket=h;},tools(l){tools=l;},gauge(){},cue(){},camera:()=>({}),eye:new THREE.Vector3(),where,get session(){return session;}};
 const player=actor(),base={show:h=>{for(const k in fields)delete fields[k];log.panels.push(h);},close(){},notify:t=>log.notes.push(t),money:formatMoney,city:()=>city,wallet:()=>wallet,tier:()=>tier,day:()=>now,cue(){},learning:()=>learning,learn:f=>{learning=f(learning);},
  save(){const c=JSON.parse(JSON.stringify(city));city={...restoreCityLife(c),business:restoreBusiness(c.business),...(c.greenhouse?{greenhouse:restoreGreenhouse(c.greenhouse)}:{})};if(wallet<0||!Number.isSafeInteger(wallet))throw Error('wallet '+wallet);},
  pay(c){wallet-=c;base.save();},gain(c){wallet+=c;base.save();},note(){base.save();},inside:()=>true,guide(){},busy:()=>!!session,sync(){},enter:id=>({cafe:w.cafe,bakery:w.bakery,market:w.store})[id].enter(),endDay(change,reports){wallet+=change;now++;log.nights.push(reports);base.save();return '';}};
 base.clean=id=>w.cleaning.enter(id);const owner=globalThis.shopOwner=createOwner(base),root=new THREE.Group(),characters={create:o=>{const a=actor(o.x,o.z);made.push(a);return a;},setAppearance(){},setActivity(a,type){a.userData.character.activity=type;}};
 const game={...base,hands,player,characters,shop:id=>owner.counter(id),desk:(id,m)=>owner.desk(id,m),modal:{classList:{add(){}}},name:()=>'Ana',cafeActivity:{cashier:actor(),root,queue:[],customers:[]},civicWorld:{cafeInside:()=>true,bakeryInside:()=>true,marketInside:()=>true},planNote:()=>'',review:()=>false,spend(c){wallet-=c;}};
 const w={game:base,owner,log,made,hands,player,counter:id=>owner.counter(id),shop:id=>owner.shop(id),city:()=>city,wallet:()=>wallet,set(change){city.business.shops={...city.business.shops,...change(city.business.shops)};},earn:c=>{wallet+=c;},learning:()=>learning,day:()=>now,last:()=>log.panels.at(-1)||'',
  cafe:createCafeCounter(game),
  run(s=.1){for(let t=0;t<s-1e-9&&session;t+=.05)session.update(.05);},until(f,why='waiting'){for(let i=0;i<4000&&!f();i++){if(!session)break;session.update(.05);}if(!f())throw Error(why+' | '+log.said.slice(-3).join(' / '));},
  ids:()=>session.targets().filter(t=>!t.when||t.when()).map(t=>t.id),use(id){const t=session.targets().find(t=>t.id===id&&(!t.when||t.when()));if(!t)throw Error('no '+id+' among '+w.ids());if(t.stand){where.x=t.stand[0];where.z=t.stand[1];}t.use();if(session)session.update(.01);},tool(label){const t=tools.find(t=>t.label===label);if(!t)throw Error('no tool '+label);t.use();},tools:()=>tools.map(t=>t.label),
  // Counts change out of the drawer, biggest first.
  change(till,cents){for(const d of [...till.kinds].sort((a,b)=>b.value-a.value))while(cents>=d.value){const i=till.targets().findIndex(t=>t.name===d.name);till.add(i);cents-=d.value;}return cents;},
  // Answers the question on screen: the right choice, or the value typed in.
  answer(handler,label,typed){const m=[...w.last().matchAll(/class="choice"[^>]*>([^<]+)<\/button>/g)].map(x=>x[1]),i=m.indexOf(label);handler(m.length?i:typed);}};
 globalThis.mapleBakery={root,people:{away:false},kitchen:createBakeryKitchen(root),baker:()=>null};w.bakery=createBakeryCounter({...game,guest:w.cafe.guest,looks:w.cafe.looks,panel:h=>base.show(h)});
 globalThis.mapleMarket={root,goods:createGoods(root,{lite:true}),away:false};w.cleaning=createCleaning({...game,scene:new THREE.Scene()});w.store=createMarket({...game,guest:w.cafe.guest,looks:w.cafe.looks,panel:h=>base.show(h)});return w;
}
