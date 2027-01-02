// The morning rush at the player's own Maple Cafe, worked by hand: customers walk up and order, the player makes every
// drink and dish at the real stations, brings it to the counter and counts change out of the drawer. Everything made
// takes supplies out of the storeroom, and every sale goes into the wallet. The rules are in cafe-shift.js (who comes),
// cafe-kitchen.js (how things are made) and shop-business.js (stock and money). `game` is the bridge cafe-counter.js uses.
import * as THREE from 'three';
import {CAFE_MENU} from './city-rules.js';
import {RECIPE_USES,SUPPLIES,TIP} from './shop-business.js';
import {orderModel} from './cafe-food.js';
import {KITCHEN,BASES,POURS,LINE,STEP_WORDS,GRILL,take,ready,nextStep,useStation,freshGrill,heat,isGolden,flip} from './cafe-kitchen.js';
import {vessel,fruitIn,sandwich,stove,juicer,brewer,tin,jug,strawberries,blueberries,oranges,loafCut,cheeseBoard,plates,stackOf,bin} from './shop-props.js';
import {createTill} from './shop-till.js';
import {shiftCustomer,shiftMoney,shiftSteps,SAID} from './cafe-shift.js';
import {numberQuestion} from './learning/question.js';
import {startQuestion,answerQuestion,questionHtml} from './learning/session.js';
import {skillState,recordAttempt} from './learning/mastery.js';
const TOP=1.352,BACK=1.2,STRIP=-39.2,WALL=-40.42,TILL=-22,GUEST=-21.5,FRONT=-37.5,PARK=[-32.6,-32.2];
// Where the worker may stand: behind the counter, and in front of the kitchen along the back wall.
export const CAFE_FLOOR=Object.freeze([{minX:-27.8,maxX:-21.05,minZ:-40.3,maxZ:-39.62},{minX:-31.6,maxX:-27.45,minZ:-39.72,maxZ:-38.4}]);
const AT={mug:[-24.62,TOP,STRIP],small:[-24.4,TOP,STRIP],big:[-24.16,TOP,STRIP],red:[-23.9,TOP,STRIP],brew:[-23.55,TOP,STRIP],choc:[-23.22,TOP,STRIP],cream:[-22.98,TOP,STRIP],shot:[-25.8,TOP+.05,-39.11],milk:[-25.15,TOP+.05,-39.11],
 bowl:[-31.36,BACK,WALL],berry:[-31.08,BACK,WALL],blue:[-30.84,BACK,WALL],orange:[-30.6,BACK,WALL],squeeze:[-30.24,BACK,WALL],glass:[-29.96,BACK,WALL],bread:[-29.58,BACK,WALL],cheese:[-29.24,BACK,WALL],grill:[-28.74,BACK,WALL],plates:[-28.3,BACK,WALL],bin:[-27.28,.21,-39.1]};
const NAMES={mug:'Mugs',small:'Small cups',big:'Big cups',red:'Red mugs',bowl:'Bowls',glass:'Glasses',bread:'Bread',brew:'Coffee maker',shot:'Espresso machine',milk:'Warm milk',choc:'Cocoa',cream:'Cream',berry:'Strawberries',blue:'Blueberries',orange:'Orange slices',squeeze:'Juicer',cheese:'Cheese',grill:'Grill',bin:'Bin'};
// Where a cup stands while it fills, and how high the liquid falls from.
const SPOUT={brew:[-23.55,TOP+.045,STRIP-.05,1.64],shot:[-25.8,TOP+.055,-39.11,1.6],milk:[-25.15,TOP+.055,-39.11,1.6]};
const COLOUR={brew:0x3a2014,shot:0x6b4526,milk:0xfaf0dd,squeeze:0xf08a1d};
// The working kitchen stands in the cafe all the time, in every graphics mode.
export function createCafeKitchen(root){
 const g=new THREE.Group();g.name='Maple Cafe kitchen';root.add(g);const put=(o,[x,y,z],turn=0)=>{o.position.set(x,y,z);o.rotation.y=turn;g.add(o);return o;};
 for(const k of ['mug','small','big','red'])put(stackOf(k),AT[k],Math.PI*.8);put(brewer(),AT.brew);put(tin(0x5b3322,0xc9a86a),AT.choc);put(jug(),AT.cream,Math.PI);
 for(const k of ['bowl','glass'])put(stackOf(k),AT[k]);put(strawberries(),AT.berry);put(blueberries(),AT.blue);put(oranges(),AT.orange);put(juicer(),AT.squeeze);put(loafCut(),AT.bread);put(cheeseBoard(),AT.cheese);put(stove(),AT.grill);put(plates(),AT.plates);put(bin(),AT.bin,Math.PI/2);
 return g;
}
const TILL_VIEW={from:[-21.84,2.14,-40.04],to:[-21.76,1.28,-38.98],fov:52,tall:74};
export function createCafeHands({game,hands,guest,looks,picture,root,panel}){
 const {characters,cafeActivity}=game,cashier=cafeActivity.cashier,tier=()=>game.tier(),shop=game.shop('cafe'),active=()=>{const r=shop.rush();return r&&!r.done?r:null;};
 let held=null,grill=null,pour=null,served=[],props=[],walkers=[],now=null,phase='idle',till=null,wrong=0,question=null,hidden=[],after=[],home=null;
 const first=()=>!!shop.first?.(),easy=()=>first()&&active()?.index===0;
 const customer=()=>{const a=active();return shiftCustomer({easy:easy(),day:game.day(),index:a.index,tier:tier(),level:a.level,price:shop.price,skip:a.skip});},item=id=>CAFE_MENU.find(m=>m.id===id),price=id=>shop.price(id),data=a=>a.userData.character;
 const steps=()=>shiftSteps(null,tier()),step=()=>{const a=active();return a?steps()[Math.min(a.step,steps().length-1)]:null;},advance=()=>shop.step(active().step+1),later=(t,f)=>after.push({t,f});
 const say=(text,kind)=>hands.say(text,kind),miss=text=>{shop.miss();say(text,'no');};
 function attempt(skill,missed,misses){game.learn(l=>recordAttempt(l,skill,{correct:true,firstTry:!misses,hints:Math.min(3,misses),seconds:0,missed:misses?missed:undefined},game.day()));}

 // What is in the hands, as rules (`held`) and as something to look at.
 function show(mesh){hands.hold(mesh,mesh?.name==='Sandwich'?{x:.16,y:-.24,z:.5,turn:.3}:{x:.19,y:-.25,z:.5});}
 function grab(h,mesh){held=h;if(h&&ready(h)){const o=orderModel(h.id);show(o);}else show(mesh);refresh();}
 function drop(){held=null;show(null);refresh();}
 const baseUse=base=>()=>{
  if(base==='bread'&&held?.id==='sandwich'&&nextStep(held)==='bread'){held=useStation(held,'bread').held;hands.held.userData.layers(3);game.cue('tap');say('Now onto the grill.');refresh();return;}
  if(held){const r=KITCHEN[held.id];if(r.base===base&&held.left.length===r.left.length&&!held.burnt){drop();return;}say(ready(held)?'Your hands are full. Bring that to the customer first.':'Your hands are full.');return;}
  if(!shop.can(BASES[base])){const out=RECIPE_USES[BASES[base]].filter(k=>!shop.has([k])).map(k=>SUPPLIES.cafe[k].name.toLowerCase());say('No '+out.join(' or ')+' left. Say sorry to the customer, and order more later.','no');return;}
  game.cue('pickup');grab(take(base),base==='bread'?sandwich(1):vessel(base));if(tier()!=='planner')say(STEP_WORDS[nextStep(held)]+'.');
 };
 // The first thing that goes in takes the supplies out of the storeroom, so what ends up in the bin is money lost.
 function begun(){if(held.left.length===KITCHEN[held.id].left.length)shop.use(RECIPE_USES[held.id]);}
 function add(station){
  const r=useStation(held,station);if(r.no){say(r.no);return;}const mesh=hands.held;begun();held=r.held;game.cue('tap');
  if(station==='cheese')mesh.userData.layers(2);else if(station==='squeeze'){const n=3-held.left.length;mesh.userData.fill(n/3*.92,COLOUR.squeeze);say(['One orange.','Two oranges.','Full to the top!'][n-1]);}
  else if(station==='choc')mesh.userData.fill(.9,0x5b3322);else if(KITCHEN[held.id].any)mesh.add(fruitIn(station));
  if(ready(held)){grab(held);game.cue('save');say(cap(SAID[held.id])+', ready to serve!','yes');}else refresh();
 }
 const cap=t=>t[0].toUpperCase()+t.slice(1);
 function pouring(station){
  if(pour){if(pour.station!==station)return;if(pour.on)stop();else pour.on=true;return;}
  const r=useStation(held,station);if(r.no){say(r.no);return;}
  begun();const two=KITCHEN[held.id].left.filter(s=>POURS[s]).length>1,second=two&&held.left.filter(s=>POURS[s]).length<2,mesh=hands.hold(null),[x,y,z,top]=SPOUT[station];mesh.position.set(x,y,z);mesh.rotation.set(0,0,0);root.add(mesh);
  const stream=new THREE.Mesh(new THREE.CylinderGeometry(.005,.004,1,8),new THREE.MeshStandardMaterial({name:'Shop stream',color:COLOUR[station],roughness:.3}));root.add(stream);
  pour={station,mesh,stream,level:0,on:true,low:second?.46:0,high:two&&!second?.46:.92,top};game.cue('pour');say(tier()==='sprout'?'Watch it fill up.':'Stop when it reaches the line.');
 }
 function stop(){
  if(pour.level<LINE.from){pour.on=false;say('A little more.');return;}
  const p=pour;pour=null;p.stream.removeFromParent();p.mesh.removeFromParent();hands.gauge(null);held=useStation(held,p.station).held;game.cue('tap');
  if(ready(held)){grab(held);game.cue('save');say(cap(SAID[held.id])+', ready to serve!','yes');}else{show(p.mesh);say(STEP_WORDS[nextStep(held)]+'.');refresh();}
 }
 function spill(){pour.level=0;pour.on=false;if(easy()){say('Oops, it ran over! No harm done while you learn. Pour again, and press when the bar is in the green part.');return;}shop.miss();shop.use([pour.station==='milk'?'milk':'beans']);say('Oops, it ran over! That was a bit of stock down the drain. Pour again.','no');}
 function grillUse(){
  if(grill){
   if(held){say('Your hands are full. Put that down first.');return;}
   if(grill.burnt){held={id:'sandwich',left:[],burnt:true};lift();say('Too long on the grill. Put it in the bin and make a new one.','no');return;}
   if(!isGolden(grill)){say(grill.side?'The second side is still pale.':'Wait until this side is golden.');return;}
   if(!grill.side){grill=flip(grill);grill.turning=.35;game.cue('tap');say('Flipped! Now the other side.');refresh();return;}
   held={id:'sandwich',left:[]};lift();game.cue('save');say('Golden on both sides. Serve it while it is warm!','yes');return;
  }
  const r=useStation(held,'grill');if(r.no){say(r.no);return;}
  const mesh=hands.hold(null);held=null;mesh.position.set(AT.grill[0],BACK+.12,AT.grill[2]);mesh.rotation.set(0,0,0);root.add(mesh);grill=Object.assign(freshGrill(),{mesh});grillMesh=mesh;game.cue('pour');say('Listen to it sizzle. You can make something else while it grills.');refresh();
 }
 let grillMesh=null;
 function lift(){const mesh=grillMesh,burnt=held.burnt;mesh.removeFromParent();grill=null;grillMesh=null;if(burnt)show(mesh);else show(orderModel('sandwich'));refresh();}
 function binUse(){if(!held){say('Anything you do not need goes in here.');return;}if(held.left.length<KITCHEN[held.id].left.length)say('In the bin. Those supplies are gone.');hands.fly(hands.hold(null),hands.hand(),[AT.bin[0],.75,AT.bin[2]]);held=null;game.cue('tap');refresh();}

 // The customer.
 const WAY=[[-30,-27.9],[-30,-30.5],[-24.05,-31.2],[-24.05,-36.2]];
 function walk(actor,points,done){walkers.push({actor,points:points.map(p=>[...p]),done});}
 function arrive(){
  const c=customer(),g=guest(c.look);now=g;g.visible=true;data(g).lively=true;const first=!home.met;home.met=true;
  if(first||step()!=='order'){place(g,GUEST,FRONT);phase=step()==='order'?'order':phase;greet();}
  else{place(g,...WAY[0]);phase='coming';say(c.name+' is coming in.');walk(g,[...WAY.slice(1),[GUEST,FRONT]],()=>{phase='order';greet();});}
 }
 function place(actor,x,z,turn=Math.PI){actor.position.set(x,.21,z);actor.rotation.y=turn;data(actor).last?.set?.(x,z);}
 function greet(){now.rotation.y=Math.PI;if(phase==='order')say(customer().name+' is ready to order.');refresh();}
 function talk(){
  const c=customer();if(phase==='order'){advance();start(true);return;}
  if(phase==='total'){total(c,active());return;}
  if(phase!=='make'){if(phase==='coming')say('Here they come.');return;}
  if(!held){say('“'+c.line+'”');return;}if(held.burnt){say('That one is burnt. It goes in the bin.');return;}if(!ready(held)){say('Not finished yet. '+STEP_WORDS[nextStep(held)]+'.');return;}
  const id=held.id;if(!c.items.includes(id)||served.includes(id)){wrong++;miss(served.includes(id)?c.name+' has '+SAID[id]+' already.':'“That is '+SAID[id]+'. I did not ask for that.” Read the order once more.');return;}
  const i=served.length,o=orderModel(id),spot=[GUEST+.2-i*.24,TOP+o.userData.foot,-38.42];hands.fly(orderModel(id),hands.hand(),spot,()=>{o.position.set(...spot);root.add(o);props.push(o);},.35);hands.hold(null);held=null;served.push(id);game.cue('pickup');
  if(served.length<c.items.length){say('“Lovely! And '+(c.items.length-served.length===1?'one more thing':'two more things')+'.”','yes');refresh();return;}
  attempt('read.detail','“'+c.line+'”',wrong);phase='paying';say('“That looks delicious. What do I owe you?”','yes');advance();refresh();later(1.5,()=>start());
 }
 // What is on the order, still missing, and cannot be made any more.
 const soldOut=()=>phase==='make'&&!pour?customer().items.filter(id=>!served.includes(id)&&!shop.can(id)&&held?.id!==id&&!(id==='sandwich'&&grill)):[];
 function sorry(){
  const out=soldOut();if(!out.length)return;const c=customer(),left=c.items.filter(id=>!out.includes(id));shop.lost();shop.note({skip:[...active().skip,...out]});hands.tools(pauseTool);game.cue('tap');
  if(!left.length){say('“No '+out.map(id=>item(id).name.toLowerCase()).join(' or ')+'? That is a pity. Maybe another day.”','no');phase='thanks';hands.ticket('');goodbye(null);const done=shop.next();later(done?2.6:1.8,done?end:()=>start());return;}
  if(left.every(id=>served.includes(id))){say('“No '+out.map(id=>item(id).name.toLowerCase()).join(' or ')+'? Then just this, please.”');phase='paying';advance();refresh();later(1.5,()=>start());return;}
  say('“Oh, no '+out.map(id=>item(id).name.toLowerCase()).join(' or ')+'? Then just the rest, please.”');refresh();
 }
 // Goes on with whatever step the saved shift is at.
 function start(fresh=false){
  const a=active();if(!a||!hands.active())return;const c=customer();wrong=0;const s=step();
  if(s==='order'){served=[];arrive();return;}
  if(!now){arrive();}
  if(s==='make'){phase='make';served=[];say('“'+c.line+'”');refresh();if(fresh)game.cue('tap');return;}
  for(const id of served.length?[]:c.items){const o=orderModel(id),i=props.length;o.position.set(GUEST+.2-i*.24,TOP+o.userData.foot,-38.42);root.add(o);props.push(o);}served=c.items.slice();
  if(s==='total'){phase='total';refresh();total(c,a);return;}
  phase='change';openTill(c,a);
 }
 const list=c=>'<div class="receipt">'+c.items.map(id=>'<div><span>'+item(id).name+'</span><b>'+game.money(price(id))+'</b></div>').join('');
 function total(c,a){
  const s=skillState(game.learning(),'prices.add');
  question=startQuestion(numberQuestion({skill:'prices.add',level:s.level,prompt:'What is the total?',answer:c.total,format:'money',distractors:[c.total+100,c.total-100,c.total+75],hints:['Start with the biggest price and count on.',c.items.map(id=>game.money(price(id))).join(' + ')+'.']}),{tier:tier(),seed:'cafe:'+game.day()+':'+a.index,now:performance.now(),workedExample:s.workedExample});
  panel('<div class="label">Your cafe · Customer '+(a.index+1)+' of '+shop.length()+'</div><h2>Ring it up</h2>'+list(c)+'</div>'+questionHtml(question,'cafeCounter.answer')+'<div class="actions"><button onclick="cafeCounter.pause()">Take a break</button></div>');
 }
 function answer(response){
  if(phase!=='total'||!question||question.done)return;const r=answerQuestion(question,response,performance.now()),f=document.querySelector('#learnFeedback');question=r.session;
  if(r.status!=='correct'){shop.miss();if(f){f.textContent=r.message;f.className='learnFeedback '+r.status;f.scrollIntoView?.({block:'nearest'});}return;}
  game.learn(l=>recordAttempt(l,'prices.add',r.attempt,game.day()));advance();game.close();start();
 }
 function openTill(c,a){
  wrong=0;till.open(shiftMoney(tier(),a.level),sum=>{hands.ticket('<div class="label">'+c.name+' pays with '+game.money(c.paid)+'</div>'+list(c)+'<div><span>Total</span><b>'+game.money(c.total)+'</b></div></div><div class="handsSum">Change so far <strong>'+game.money(sum)+'</strong></div><small>'+(sum?game.money(c.total)+' and '+game.money(sum)+' makes <b>'+game.money(c.total+sum)+'</b>':'Count up from '+game.money(c.total)+' to '+game.money(c.paid))+'</small>');});
  hands.tools([{label:'Undo',use:()=>till.undo()},{label:'Start over',use:()=>till.clear()},{label:'Give change',primary:true,use:give}]);
  say(skillState(game.learning(),'change.make').workedExample?'Start at '+game.money(c.total)+' and add money until you reach '+game.money(c.paid)+'.':'Tap the money to count out the change.');
 }
 function give(){
  if(phase!=='change')return;const c=customer(),left=c.change-till.total();
  if(left){wrong++;miss(left>0?(wrong>1?'You need '+game.money(left)+' more to reach '+game.money(c.paid)+'.':'Not enough yet. Keep counting up to '+game.money(c.paid)+'.'):'That is too much. '+game.money(c.total)+' and your change should make '+game.money(c.paid)+'.');return;}
  attempt('change.make','Give change from '+game.money(c.paid)+' for '+game.money(c.total)+'.',wrong);phase='thanks';till.close();hands.tools(pauseTool);
  // The sale is saved together with the step to the next customer, so closing the game here can neither lose it nor repeat it.
  const r=shop.sale(c.total,{tip:TIP}),done=!active();game.cue('save');say((r.careful?'“Just right! Thank you so much.” ':'“Thank you for taking your time with it.” ')+'+'+game.money(c.total)+(r.tip?' and a '+game.money(r.tip)+' tip':'')+r.remark,'yes');hands.ticket('');
  goodbye(props.shift());
  // The next one is already on the way in when this one leaves.
  if(done)later(2.6,end);else later(1.4,()=>start());
 }
 // The customer leaves, carrying the first thing they bought.
 function goodbye(o){
  const g=now;for(const p of props)p.removeFromParent();props=[];served=[];now=null;if(!g)return;if(o){o.removeFromParent();o.position.set(0,0,0);g.add(o);characters.setActivity(g,'carry',o);}
  walk(g,[[-24.05,-36.2],[-24.05,-31.2],[-30,-30.5],[-30,-27.9]],()=>{o?.removeFromParent();g.visible=false;data(g).lively=false;characters.setActivity(g,'idle');});
 }
 function end(){if(!hands.active())return;leave();shop.done();}

 // What the screen shows: the order, and how to make what is in the hands.
 function refresh(){
  if(!hands.active()||phase==='change'||phase==='thanks')return;const a=active();if(!a)return;const c=customer();
  if(!['make','paying','total'].includes(phase)){hands.ticket('<div class="label">Customer '+(a.index+1)+' of '+shop.length()+'</div><b>'+(phase==='order'?c.name+' is waiting to order':'Get ready')+'</b>');return;}
  const out=soldOut();hands.tools(out.length?[{label:'Sorry, sold out',primary:true,use:sorry},...pauseTool]:pauseTool);
  const young=tier()==='sprout'||easy(),items=c.items.map(id=>served.includes(id)?'<li class="done">'+picture(id)+'<span>'+item(id).name+'</span></li>':young?'<li>'+picture(id)+'<span>'+item(id).name+(out.includes(id)?' · sold out':'')+'</span></li>':out.includes(id)?'<li><span>'+item(id).name+' · sold out</span></li>':'<li class="open"><i>?</i><span>One more thing</span></li>').join('');
  let recipe='';const making=held&&!held.burnt?held:null;if(making&&!easy()&&tier()!=='planner'){const all=KITCHEN[making.id].left,left=[...making.left],seen={};recipe='<ol class="handsSteps">'+all.map(s=>{const n=seen[s]=(seen[s]||0)+1,done=n<=all.filter(q=>q===s).length-left.filter(q=>q===s).length;return '<li class="'+(done?'done':'')+'">'+STEP_WORDS[s]+'</li>';}).join('')+'</ol>';}
  hands.ticket('<div class="label">'+c.name+' · Customer '+(a.index+1)+' of '+shop.length()+'</div><p>“'+c.line+'”</p><ul class="handsItems">'+items+'</ul>'+(recipe?'<div class="label">'+item(making.id).name+'</div>'+recipe:''));
 }
 function guide(){
  // In the first rush the arrow is always there, except while reading an order is the task.
  const after=tier()==='sprout'||easy()||first()&&held?0:tier()==='builder'?7:16,to=id=>id?{id,after,always:!after}:null;if(phase==='order'||phase==='total')return {id:'customer',always:true};if(phase!=='make')return null;
  if(pour)return {id:pour.station,always:!pour.on||pour.level>LINE.from};if(grill&&!held&&(isGolden(grill)||grill.burnt))return {id:'grill',always:true};
  const c=customer(),gone=soldOut(),open=c.items.filter(id=>!served.includes(id)&&!gone.includes(id));
  if(held){if(held.burnt||!open.includes(held.id))return to('bin');return to(ready(held)?'customer':nextStep(held));}
  return to(KITCHEN[open.find(id=>!(id==='sandwich'&&grill))]?.base);
 }
 // In words what the arrow points at, all through the first rush.
 function coach(){
  if(!first())return '';const c=active()&&customer(),who=c?.name;if(phase==='coming')return who+' is coming in';if(phase==='order')return 'Take the order from '+who;if(phase==='total')return 'Ring it up';if(phase==='change')return 'Count out the change';if(phase!=='make')return '';
  if(pour)return pour.on?tier()==='sprout'?'Watch it fill up':'Press again when the bar is in the green part':'Pour a little more';if(grill&&!held&&grill.burnt)return 'Take the burnt sandwich off the grill';if(grill&&!held&&isGolden(grill))return grill.side?'Take the sandwich off the grill':'Flip the sandwich';
  const gone=soldOut(),open=c.items.filter(id=>!served.includes(id)&&!gone.includes(id));if(gone.length&&!open.length)return 'Press Sorry, sold out';if(held){if(held.burnt||!open.includes(held.id))return 'Put it in the bin';return ready(held)?'Bring it to '+who:STEP_WORDS[nextStep(held)];}
  const id=open.find(id=>!(id==='sandwich'&&grill));if(!id)return grill?'Wait until the sandwich is golden':'';return tier()==='sprout'||easy()?STEP_WORDS[KITCHEN[id].base]+' for '+SAID[id].replace(/^an? /,'the '):'Read what '+who+' wants, then take the right cup, bowl or bread';
 }
 const R={mug:.085,small:.085,big:.1,red:.085,brew:.17,choc:.09,cream:.09,shot:.16,milk:.16,bowl:.11,berry:.11,blue:.11,orange:.11,squeeze:.15,glass:.085,bread:.17,cheese:.13,grill:.24,bin:.28},MID={brew:.22,shot:.2,milk:.2,squeeze:.16,bin:.4,grill:.12};
 const stations=Object.keys(R).map(id=>({id,at:[AT[id][0],AT[id][1]+(MID[id]??.06),AT[id][2]],r:R[id],tall:id==='brew'?.3:id==='bin'?.35:undefined,
  name:()=>id==='grill'&&grill?(grill.burnt?'Take it off, it is burnt':grill.side?'Take the sandwich':'Flip the sandwich'):POURS[id]&&pour?.station===id?(pour.on?'Stop pouring':'Pour a little more'):NAMES[id],label:BASES[id]?'Take':id==='bin'?'Throw away':'Use',
  when:()=>['make','order','coming'].includes(phase)&&(!pour||pour.station===id),use:BASES[id]?baseUse(id):POURS[id]?()=>pouring(id):id==='grill'?grillUse:id==='bin'?binUse:()=>add(id)}));
 const person={id:'customer',at:[GUEST,1.5,FRONT],r:.38,tall:.42,plain:true,reach:3.3,stand:[GUEST,-39.9],name:()=>phase==='order'?'Take the order':phase==='total'?'Ring it up':held&&ready(held)?'Serve '+customer().name:'Talk to '+customer().name,label:'Serve',when:()=>!!now&&['order','make','total'].includes(phase)&&!pour,use:talk};
 const pauseTool=[{label:'Take a break',use:()=>pause()}];
 const session={id:'cafe',pause:()=>pause(),undo:()=>till?.undo(),floor:CAFE_FLOOR,start:{at:[GUEST-.1,-39.95],yaw:0,pitch:-.12},
  targets:()=>phase==='change'?till.targets():[person,...stations],guide,coach,
  update(dt){
   for(const q of after.slice())if((q.t-=dt)<=0){after.splice(after.indexOf(q),1);q.f();if(!hands.active())return;}
   for(const w of walkers.slice()){const p=w.points[0],a=w.actor.position,dx=p[0]-a.x,dz=p[1]-a.z,d=Math.hypot(dx,dz),k=Math.min(d,dt*2);if(d>.001){a.x+=dx/d*k;a.z+=dz/d*k;w.actor.rotation.y=Math.atan2(dx,dz);}if(d-k<.02)w.points.shift();if(!w.points.length){walkers.splice(walkers.indexOf(w),1);w.done?.();}}
   if(now){data(now).lookAt=hands.eye.clone();if(!data(now).activity)characters.setActivity(now,'idle');}
   if(pour){const p=pour;if(p.on){p.level+=dt/POURS[p.station].time;if(tier()==='sprout'&&p.level>=.86){p.level=.86;stop();return;}if(p.level>=1.04)spill();}
    if(pour){const at=p.mesh.position,l=p.low+(p.high-p.low)*Math.min(1,p.level);p.mesh.userData.fill(l,p.low?0xcfa679:COLOUR[p.station]);p.stream.visible=p.on;const low=at.y+.02;p.stream.scale.y=p.top-low;p.stream.position.set(at.x,(p.top+low)/2,at.z);hands.gauge({label:POURS[p.station].label,value:p.level,...LINE});}}
   if(grill){const was=isGolden(grill),burnt=grill.burnt,turn=grill.turning;Object.assign(grill,heat(grill,turn>0?0:dt,tier()));const t=grill.t/GRILL.gold,m=grillMesh;if(turn>0){grill.turning=turn-dt;const k=1-Math.max(0,grill.turning)/.35;m.rotation.z=Math.PI*k;m.position.y=BACK+.12+Math.sin(k*Math.PI)*.1+k*.039;}
    if(grill.side)m.userData.toast(1,t);else m.userData.toast(t,.0);if(!was&&isGolden(grill)){game.cue('tap');say(grill.side?'Both sides are golden. Take it off!':'This side is golden. Flip it!','yes');}if(!burnt&&grill.burnt)say('Oh no, it is burning!','no');
    if(!pour)hands.gauge({label:grill.side?'Second side':'First side',value:grill.t/(tier()==='sprout'?7:GRILL.burn[tier()]),from:GRILL.gold/(tier()==='sprout'?7:GRILL.burn[tier()]),to:1});}
   else if(!pour)hands.gauge(null);
  },
  end(){
   till.close();for(const p of props)p.removeFromParent();props=[];if(pour){pour.mesh.removeFromParent();pour.stream.removeFromParent();pour=null;}grillMesh?.removeFromParent();grillMesh=grill=null;held=null;walkers=[];after=[];served=[];now=null;phase='idle';
   for(let i=0;i<looks;i++){const g=guest(i,false);if(g){g.visible=false;data(g).lively=false;data(g).lookAt=null;for(const o of g.children.filter(o=>o.name?.startsWith('Order')||o.children?.[0]?.name?.startsWith('Order')))o.removeFromParent();characters.setActivity(g,'idle');}}
   for(const o of hidden)o.visible=true;hidden=[];if(home){const p=game.player;p.position.set(...home.at);p.rotation.y=home.turn;p.userData.character.last?.set?.(home.at[0],home.at[2]);home=null;}
  }};
 // Steps behind the counter. The player's own body waits out of the way.
 function enter(){
  if(hands.active())return;
  const p=game.player;game.close();till??=createTill({hands,root,at:[TILL+.06,TOP+.004,-39.16],turn:0,dish:[TILL-.68,TOP+.006,-39.12],view:TILL_VIEW});
  home={at:p.position.toArray(),turn:p.rotation.y};const spot=[...PARK];hands.begin(session);p.position.set(spot[0],p.position.y,spot[1]);p.userData.character.last?.set?.(...spot);
  for(const o of [cashier,...cafeActivity.customers.filter(c=>c.phase!=='dining').map(c=>c.actor)])if(o.visible){o.visible=false;hidden.push(o);}
  hands.tools(pauseTool);for(let i=0;i<looks;i++)guest(i);start();
 }
 function leave(){hands.end();}
 function pause(){if(!hands.active())return;leave();game.close();game.notify('Your customers will wait. Go back to your desk to carry on.');}
 return {enter,answer,give,pause,leave,end,get phase(){return phase;},get held(){return held;},get grill(){return grill;},get pour(){return pour;},get till(){return till;}};
}
