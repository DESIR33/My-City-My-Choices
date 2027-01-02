// Maple Market, by hand. Someone else's store is for shopping: walk the aisles with a basket and pay at the checkout. In
// the player's own store there is work to do: unpack deliveries onto the shelves, then scan, bag and give change. Customers
// only find what is really on the shelves. Rules are in market-rules.js and shop-business.js.
// `game` is the same bridge to the wallet, learning record and panels as cafe-counter.js.
import * as THREE from 'three';
import {GOODS,good,goodPrice,spotOf,basketTotal,buyGroceries,PANTRY,MARKET_FLOOR,STAFF_FLOOR,marketCustomer} from './market-rules.js';
import {TIP} from './shop-business.js';
import {shiftMoney} from './cafe-shift.js';
import {goodModel,goodSize,deliveryBox} from './market-goods.js';
import {paperBag,prop} from './shop-props.js';
import {createTill} from './shop-till.js';
import {recordAttempt} from './learning/mastery.js';
const TOP=1.11,BELT=-22.54,SCAN=[-22.54,TOP+.03,-83.14],GUEST=[-21.55,-83],DESK=[-23.72,-83.3],TILL_AT=[-22.72,TOP+.004,-82.43],TILL_VIEW={from:[-23.74,1.98,-82.5],to:[-22.66,1.02,-82.5],fov:54,tall:76},FULL=14,PARK=[-18,-84],TAPS=4,BOXES=3;
const basketMesh=()=>prop('shop-basket',t=>{const B=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);B(0xb4382c,0,0,0,.34,.012,.24);for(const e of [-1,1]){for(let k=0;k<3;k++){B(0xb4382c,e*.17,.012+k*.05,0,.012,.03,.25);B(0xb4382c,0,.012+k*.05,e*.12,.35,.03,.012);}for(const f of [-1,1])B(0xb4382c,e*.17,0,f*.12,.016,.16,.016);}for(const e of [-1,1])B(0x2b2f30,0,.16,e*.02,.3,.014,.014);});
export function createMarket(game){
 const {player,characters,civicWorld,hands}=game,tier=()=>game.tier(),shop=game.shop('market'),active=()=>{const r=shop.rush();return r&&!r.done?r:null;},store=()=>globalThis.mapleMarket;
 const say=(t,k)=>hands.say(t,k),miss=t=>{shop.miss();say(t,'no');},price=id=>(store().price||goodPrice)(id),count=(l,id)=>l.filter(x=>x===id).length;
 let home=null,basket=[],mesh=null;
 // phase of the owner's morning: unpack, walk, coming, scan, paying, change, thanks
 let phase='idle',boxes=[],held=null,belt=[],scanned=[],order=null,till=null,now=null,bag=null,walkers=[],after=[],wrong=0;
 const ready=()=>!!(hands&&store()?.goods),sync=()=>{const s=shop.shop();store()?.goods?.fill(s&&s.stock);};

 // The welcome by the door of a store that belongs to someone else.
 function open(message=''){
  if(!civicWorld.marketInside(player.position)||!ready())return;
  game.show('<div class="label">Maple Market</div><h2>Welcome to the store</h2>'+(message?'<div class="carNote" role="status">'+message+'</div>':'')+'<div class="choices"><button class="choice" onclick="mapleStore.shop()"><strong>Go shopping</strong><small>Your wallet: '+game.money(game.wallet())+'. Apples, yogurt and cheese refill the fridge at 101 Maple Grove.</small></button><button class="choice" onclick="shopOwner.offer(\'market\')"><strong>Buy this store</strong><small>It is for sale. Have a look at the numbers.</small></button></div><div class="actions"><button onclick="closeGamePanel()">Just look around</button></div>');
 }
 function away(id,session){
  game.close();home={at:player.position.toArray(),turn:player.rotation.y};hands.begin({id,...session});player.position.set(PARK[0],player.position.y,PARK[1]);player.userData.character.last?.set?.(...PARK);
 }
 function back(){if(!home)return;player.position.set(...home.at);player.rotation.y=home.turn;player.userData.character.last?.set?.(home.at[0],home.at[2]);home=null;sync();store().looked=null;}

 // Shopping.
 function goShopping(){
  if(!ready()||shop.shop())return;basket=[];
  const shelves=GOODS.map(g=>{const s=spotOf(g.id);return {id:g.id,at:s.at,stand:s.stand,r:.42,plain:true,tall:.5,reach:1.5,label:'Take',name:()=>good(g.id).name+' · '+game.money(price(g.id)),use:()=>pick(g.id)};}),clerk={id:'clerk',at:[-23.55,1.5,-83.2],r:.45,plain:true,tall:.45,reach:2.4,stand:[-21.4,-83.4],label:'Pay',name:'Pay at the checkout',use:pay};
  away('market-shop',{pause:()=>leave(),undo:putBack,floor:MARKET_FLOOR,start:{at:[-18,-81.4],yaw:Math.PI,pitch:-.08},targets:()=>[...shelves,clerk],update(){store().looked=hands.eye.clone();},guide:()=>null,end(){back();basket=[];}});
  mesh=basketMesh();hands.hold(mesh,{x:.24,y:-.46,z:.56,turn:.15});hands.tools([{label:'Put one back',use:putBack},{label:'Leave the store',use:()=>leave()}]);ticket();say('Take what you like. Your wallet has '+game.money(game.wallet())+'.');
 }
 function pick(id){
  if(basket.length>=FULL){say('The basket is full.');return;}const taken=count(basket,id);if(taken>=8){say('That is plenty of '+good(id).name.toLowerCase()+'.');return;}
  store().goods.take(id,taken+1);hands.fly(goodModel(id),store().goods.at(id),hands.hand(),()=>{},.35);basket.push(id);game.cue('pickup');fillBasket();ticket();say(good(id).name+', '+game.money(price(id))+'.');
 }
 function putBack(){const id=basket.pop();if(!id){say('Your basket is empty.');return;}store().goods.take(id,count(basket,id));game.cue('tap');fillBasket();ticket();say('Put back: '+good(id).name+'.');}
 // The things in the basket, smaller than life so that they fit.
 function fillBasket(){for(const o of mesh.children.slice())o.removeFromParent();basket.slice(-10).forEach((id,i)=>{const m=goodModel(id),[w,h]=goodSize(id),k=Math.min(.62,.12/Math.max(w,h*.75));m.scale.setScalar(k);m.position.set((i%5-2)*.058,.014,(i<5?-.05:.05));m.rotation.y=i;mesh.add(m);});}
 const lines=list=>[...new Set(list)].map(id=>'<div><span>'+(count(list,id)>1?count(list,id)+' × ':'')+good(id).name+'</span><b>'+game.money(count(list,id)*price(id))+'</b></div>').join('');
 function ticket(){hands.ticket('<div class="label">Your wallet · '+game.money(game.wallet())+'</div><div class="receipt">'+(lines(basket)||'<div><span>Your basket is empty</span></div>')+'<div><span>So far</span><b>'+game.money(basketTotal(basket,price))+'</b></div></div>');}
 function pay(){
  if(!basket.length){say('“Hello! Find what you need and bring it here.”');return;}const total=basketTotal(basket,price),short=total-game.wallet();
  game.panel('<div class="label">Maple Market · Checkout</div><h2>'+(short>0?game.money(short)+' too much':'Ready to pay')+'</h2><div class="receipt">'+lines(basket)+'<div><span>Total</span><b>'+game.money(total)+'</b></div><div><span>Your wallet</span><b>'+game.money(game.wallet())+'</b></div>'+(short>0?'':'<div><span>Wallet after</span><b>'+game.money(-short)+'</b></div>')+'</div>'+(short>0?'<p>Put something back to make it fit your wallet.</p>':game.planNote(total))+'<div class="actions"><button onclick="closeGamePanel()">'+(short>0?'Look again':'Keep shopping')+'</button>'+(short>0?'':'<button class="primary" onclick="mapleStore.paySelf()">Pay '+game.money(total)+'</button>')+'</div>');
 }
 function paySelf(approved=false){
  if(!hands.active()||hands.session.id!=='market-shop'||!basket.length)return;const r=buyGroceries(game.city(),game.wallet(),basket,game.day());if(!r.ok){say(r.reason,'no');return;}
  // The review panel replaces the store for a moment, so the basket is kept until the choice is made.
  const bought=basket.slice();if(!approved&&game.review('Groceries',r.total,()=>paySelf(true),()=>{game.close();}))return;
  game.city().market=r.state.market;const filled=[...new Set(bought.map(id=>PANTRY[id]).filter(Boolean))].filter(f=>globalThis.landmarkHome?.restock?.(f)>0);hands.end();game.spend(r.total,'Maple Market purchase',bought.length+' '+(bought.length===1?'thing':'things')+' · '+game.money(r.total));game.cue('purchase');
  game.show('<div class="label">Maple Market</div><h2>Thank you for shopping</h2><p>You spent '+game.money(r.total)+' and have '+game.money(game.wallet())+' left.'+(filled.length?' Your groceries are on the way to the fridge at 101 Maple Grove.':'')+'</p><div class="actions"><button class="primary" onclick="closeGamePanel()">Take my bag</button></div>');
 }
 function leave(){if(!hands.active())return;const work=hands.session.id==='market';hands.end();game.close();game.notify(work?'Everything stays as it is. Go back to your desk to carry on.':'You left the basket by the door.');}

 // Working in the player's own store.
 const later=(t,f)=>after.push({t,f});
 const first=()=>!!shop.first?.(),easy=()=>first()&&active()?.index===0;
 const customer=()=>order??=marketCustomer({easy:easy(),day:game.day(),index:active().index,tier:tier(),price:shop.price,stock:shop.shop().stock});
 const pauseTool={label:'Take a break',use:()=>leave()},tools=()=>phase==='unpack'?(active()?[{label:'Open the checkout',use:()=>{if(held)putDown();clearBoxes();openDesk();}},pauseTool]:[{label:'Done for now',use:()=>{hands.end();game.desk('market');}}]):[pauseTool],BOX_AT=i=>[-22.35+i*.78,.38,-99.08];
 // With a rush on, the shop opens after unpacking. Without one, this is only about the boxes.
 function enter(){
  if(hands.active())return;
  if(!shop.shop()||!civicWorld.marketInside(player.position)||!ready())return;const waiting=Object.keys(shop.shop().boxes).length>0,a=active();if(!a&&!waiting)return;const desk=a&&(!waiting||a.step>0||a.index>0);
  away('market',{pause:()=>leave(),undo:()=>till?.undo(),floor:STAFF_FLOOR,start:desk?{at:DESK,yaw:-Math.PI/2,pitch:-.25}:{at:[-21.6,-97],yaw:Math.PI,pitch:-.42},targets,guide,coach,update,end});
  till??=createTill({hands,root:store().root,at:TILL_AT,turn:Math.PI/2,dish:[-22.6,TOP+.03,-83.12],view:TILL_VIEW});store().away=true;sync();for(let i=0;i<game.looks;i++)game.guest(i);
  if(desk){resume();hands.tools(tools());}else{phase='unpack';putBoxes();say('Your delivery is here. Pick up a box and find its shelf.');hands.tools(tools());card();}
 }
 function resume(){
  const a=active();if(!hands.active()||!a)return;order=null;if(a.step>0){arrive(true);scanned=customer().items.slice();phase='change';money();return;}
  if(hands.where.x<-23.3)arrive();else openDesk();
 }
 function openDesk(){phase='walk';hands.tools(tools());say('Customers are waiting. Go to the checkout.');card();}
 // Up to three boxes stand ready. One box holds all there is of one product.
 function putBoxes(){for(const id of Object.keys(shop.shop().boxes)){if(boxes.length>=BOXES)break;if(boxes.some(b=>b.id===id))continue;const slot=[0,1,2].find(i=>!boxes.some(b=>b.slot===i)),o=deliveryBox(id),n=shop.shop().boxes[id];o.position.set(...BOX_AT(slot));store().root.add(o);boxes.push({id,o,slot,part:Math.ceil(n/TAPS)});}}
 function clearBoxes(){for(const b of boxes)b.o.removeFromParent();boxes=[];held=null;}
 function putDown(){hands.hold(null);held=null;}
 function grab(b){if(held){say('One box at a time.');return;}held=b;b.o.removeFromParent();hands.hold(b.o,{x:0,y:-.72,z:.66});game.cue('pickup');say(good(b.id).name+'. Look for the sign above the shelf.');card();}
 function stock(id){
  if(!held){say('This is the '+good(id).name.toLowerCase()+' shelf. '+(shop.shop().stock[id]||0)+' left.');return;}if(held.id!==id){say('This is '+good(id).name.toLowerCase()+'. The box says '+good(held.id).name.toLowerCase()+'.');return;}
  const n=shop.unpack(id,held.part),left=shop.shop().boxes[id]||0,have=shop.shop().stock[id];hands.fly(goodModel(id),hands.hand(),store().goods.at(id),()=>store().goods.stocked(id,have),.28);game.cue('tap');
  if(left){say('+'+n+'. Now '+have+' on the shelf.');card();return;}boxes=boxes.filter(b=>b!==held);putDown();putBoxes();game.cue('save');
  if(boxes.length){say('That shelf is done. On to the next box.','yes');card();return;}
  say('Everything is on the shelves!','yes');if(active())later(1.2,openDesk);else later(1.4,()=>{hands.end();game.desk('market','All unpacked. Your shelves are ready.');});card();
 }
 // The checkout.
 const beltAt=i=>[BELT+(i%2?.08:-.06),TOP,-83.62-i*.27];
 function place(actor,x,z,turn){actor.position.set(x,.21,z);actor.rotation.y=turn;actor.userData.character.last?.set?.(x,z);}
 const wanted=c=>c.short.map(id=>good(id).name.toLowerCase()).slice(0,2).join(' or ');
 function arrive(here=false){
  order=null;const c=customer(),g=game.guest(c.look);now=g;g.visible=true;g.userData.character.lively=true;characters.setActivity(g,'idle');scanned=[];if(here){place(g,...GUEST,-Math.PI/2);return;}
  place(g,-19,-87.6,-Math.PI/2);phase='coming';card();say(c.name+' is looking around.');if(!c.items.length){walkers.push({actor:g,points:[[-20.9,-86],[GUEST[0],-84.6],[...GUEST]],done(){g.rotation.y=-Math.PI/2;say('“I could not find '+wanted(c)+'. I will try another store.”','no');shop.lost();const done=shop.next();phase='thanks';later(1.6,()=>goodbye(null));later(done?4:3,done?finish:resume);}});return;}walkers.push({actor:g,points:[[-20.9,-86],[GUEST[0],-84.6]],done(){g.rotation.y=-Math.PI/2;belt=c.items.map((id,i)=>{const o=goodModel(id);o.position.set(...beltAt(i));o.rotation.y=-Math.PI/2+(i%3-1)*.2;store().root.add(o);return {id,o,i};});walkers.push({actor:g,points:[[...GUEST]],done(){g.rotation.y=-Math.PI/2;}});phase='scan';bag=paperBag();bag.scale.setScalar(1.5);bag.position.set(-22.6,TOP,-82.3);bag.rotation.y=Math.PI/2;store().root.add(bag);if(c.short.length){shop.lost();say('“I looked for '+wanted(c)+', but the shelf was empty. Here is the rest.”','no');}else say('“Hello! Here are my groceries.” Scan each one.');card();}});
 }
 function scan(b){
  if(phase!=='scan'||!belt.includes(b))return;belt=belt.filter(x=>x!==b);b.o.removeFromParent();hands.fly(b.o,b.o.position.toArray(),SCAN,()=>{game.cue('beep');scanned.push(b.id);card();hands.fly(goodModel(b.id),SCAN,[-22.6,TOP+.2,-82.3],null,.26);if(scanned.length===customer().items.length){phase='paying';shop.step(1);say('“That is everything. Here is '+game.money(customer().paid)+'.”');later(1.3,()=>{phase='change';money();});}},.24);
  belt.forEach((q,k)=>q.i=k);
 }
 function money(){
  const c=customer();wrong=0;if(bag)bag.visible=false;const rows=lines(c.items);
  till.open(shiftMoney(tier(),active().level),sum=>hands.ticket('<div class="label">'+c.name+' pays with '+game.money(c.paid)+'</div><div class="receipt">'+rows+'<div><span>Total</span><b>'+game.money(c.total)+'</b></div></div><div class="handsSum">Change so far <strong>'+game.money(sum)+'</strong></div><small>'+(sum?game.money(c.total)+' and '+game.money(sum)+' makes <b>'+game.money(c.total+sum)+'</b>':'Count up from '+game.money(c.total)+' to '+game.money(c.paid))+'</small>'));
  hands.tools([{label:'Undo',use:()=>till.undo()},{label:'Start over',use:()=>till.clear()},{label:'Give change',primary:true,use:give}]);say('Tap the money to count out the change.');
 }
 function give(){
  if(phase!=='change')return;const c=customer(),off=c.change-till.total();if(off){wrong++;miss(off>0?(wrong>1?'You need '+game.money(off)+' more to reach '+game.money(c.paid)+'.':'Not enough yet. Keep counting up to '+game.money(c.paid)+'.'):'That is too much. '+game.money(c.total)+' and your change should make '+game.money(c.paid)+'.');return;}
  game.learn(l=>recordAttempt(l,'change.make',{correct:true,firstTry:!wrong,hints:Math.min(3,wrong),seconds:0,missed:wrong?'Give change from '+game.money(c.paid)+' for '+game.money(c.total)+'.':undefined},game.day()));
  // The sale is saved together with the step to the next customer, so closing the game here can neither lose it nor repeat it.
  phase='thanks';till.close();hands.tools(tools());hands.ticket('');const goods={};for(const id of c.items)goods[id]=(goods[id]||0)+1;const r=shop.sale(c.total,{tip:TIP,goods}),done=!active();sync();game.cue('save');say((r.careful?'“Exactly right. Have a lovely day!” ':'“Thank you for checking it.” ')+'+'+game.money(c.total)+(r.tip?' and a '+game.money(r.tip)+' tip':'')+r.remark,'yes');
  const b=bag||paperBag();bag=null;b.removeFromParent();b.visible=true;b.position.set(0,0,0);b.rotation.set(0,0,0);b.scale.setScalar(1.2);goodbye(b);later(done?2.6:1.6,done?finish:resume);
 }
 function goodbye(b){const g=now;now=null;if(!g)return;if(b){g.add(b);characters.setActivity(g,'carry',b);}walkers.push({actor:g,points:[[-20.6,-82],[-18,-80.9]],done(){b?.removeFromParent();g.visible=false;g.userData.character.lively=false;characters.setActivity(g,'idle');}});}
 function finish(){if(!hands.active())return;hands.end();shop.done();}
 function card(){
  const a=active();if(!hands.active()||['change','thanks'].includes(phase))return;
  if(phase==='unpack'){const all=shop.shop().boxes;hands.ticket('<div class="label">Your store · Delivery</div><ol class="handsSteps">'+(Object.keys(all).map(id=>'<li><b>'+good(id).name+'</b>: '+all[id]+' to unpack</li>').join('')||'<li class="done">Everything is unpacked</li>')+'</ol>');return;}
  if(!a)return;const c=now?customer():null;hands.ticket('<div class="label">Customer '+(a.index+1)+' of '+shop.length()+(c?' · '+c.name:'')+'</div>'+(['scan','paying'].includes(phase)?'<div class="receipt">'+(lines(scanned)||'<div><span>Nothing scanned yet</span></div>')+'<div><span>Total</span><b>'+game.money(basketTotal(scanned,price))+'</b></div></div><small>'+scanned.length+' of '+c.items.length+' scanned</small>':'<b>'+(phase==='walk'?'Go to the checkout':'On the way')+'</b>'));
 }
 const shelfTargets=GOODS.map(g=>{const s=spotOf(g.id);return {id:'shelf-'+g.id,at:s.at,stand:s.stand,r:.42,plain:true,tall:.5,reach:1.6,label:'Place',name:()=>held?.id===g.id?'Fill the shelf':good(g.id).name,use:()=>stock(g.id)};});
 function targets(){
  if(phase==='change')return till.targets();if(phase==='unpack')return [...boxes.flatMap(b=>b===held?[]:[{id:'box-'+b.id,at:[BOX_AT(b.slot)[0],BOX_AT(b.slot)[1]+.18,BOX_AT(b.slot)[2]],r:.3,plain:true,tall:.3,reach:1.6,stand:[BOX_AT(b.slot)[0],-98.05],label:'Pick up',name:'Box of '+good(b.id).name.toLowerCase(),use:()=>grab(b)}]),...shelfTargets];
  if(phase==='walk')return [{id:'desk',at:[-22.7,1.3,-83.1],r:.45,plain:true,tall:.4,reach:1.1,stand:DESK,label:'Open',name:'Open the checkout',use(){hands.face([-22.3,1.1,-83.5]);arrive();}}];
  if(phase==='scan')return belt.map(b=>({id:'item-'+b.i,at:[b.o.position.x,TOP+.08,b.o.position.z],r:.11,reach:2.6,stand:DESK,label:'Scan',name:'Scan the '+good(b.id).name.toLowerCase(),use:()=>scan(b)}));return [];
 }
 function guide(){
  const wait=tier()==='sprout'||first()?0:tier()==='builder'?8:16;if(phase==='unpack')return held?{id:'shelf-'+held.id,after:wait,always:!wait}:boxes[0]?{id:'box-'+boxes[0].id,always:true}:null;if(phase==='walk')return {id:'desk',always:true};if(phase==='scan')return {id:'item-0',after:wait,always:!wait};return null;
 }
 // In words what to do now, all through the first morning.
 function coach(){
  if(!first())return '';if(phase==='unpack')return held?'Put the '+good(held.id).name.toLowerCase()+' on its shelf':boxes.length?'Pick up a box':'';const who=now?customer().name:'';
  return {walk:'Go to the checkout',coming:who+' is looking around',scan:'Scan the '+(belt[0]?good(belt[0].id).name.toLowerCase():'groceries'),change:'Count out the change'}[phase]||'';
 }
 function update(dt){
  for(const q of after.slice())if((q.t-=dt)<=0){after.splice(after.indexOf(q),1);q.f();if(!hands.active())return;}
  for(const w of walkers.slice()){const p=w.points[0],a=w.actor.position,dx=p[0]-a.x,dz=p[1]-a.z,d=Math.hypot(dx,dz),k=Math.min(d,dt*1.9);if(d>.001){a.x+=dx/d*k;a.z+=dz/d*k;w.actor.rotation.y=Math.atan2(dx,dz);}if(d-k<.02)w.points.shift();if(!w.points.length){walkers.splice(walkers.indexOf(w),1);w.done?.();}}
  // The belt carries the next things along.
  for(const b of belt){const z=beltAt(b.i)[2],p=b.o.position;p.z+=Math.sign(z-p.z)*Math.min(Math.abs(z-p.z),dt*.7);}if(now)now.userData.character.lookAt=hands.eye.clone();
 }
 function end(){
  till?.close();clearBoxes();for(const b of belt)b.o.removeFromParent();belt=[];bag?.removeFromParent();bag=null;order=null;walkers=[];after=[];scanned=[];now=null;phase='idle';store().away=false;
  for(let i=0;i<game.looks;i++){const g=game.guest(i,false);if(g){g.visible=false;g.userData.character.lively=false;g.userData.character.lookAt=null;for(const o of g.children.filter(o=>o.name?.startsWith('Prop')))o.removeFromParent();characters.setActivity(g,'idle');}}back();
 }
 return {open,shop:goShopping,pay,paySelf:()=>paySelf(),enter,leave,give,sync,get phase(){return phase;},get basket(){return basket;},get till(){return till;},get belt(){return belt;},get boxes(){return boxes;}};
}
