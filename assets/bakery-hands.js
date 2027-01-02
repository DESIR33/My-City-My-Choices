// A morning at the player's own Maple Bakery, worked by hand: choose what to bake, measure real scoops into the bowl,
// mix, shape, bake, fill the shelf and sell from it. A batch takes ingredients out of the storeroom, and every sale goes
// into the wallet. Rules are in bake-shift.js and shop-business.js. `game` is the bridge that cafe-counter.js uses.
import * as THREE from 'three';
import {BAKE_STEPS,CARD_FOR,JUG,BAKED,ONE,bakeBatch,bakeSale,cupFor,bagHint,measureHint} from './bake-shift.js';
import {BATCH_USES,BATCH,BURNT,SUPPLIES,TIP} from './shop-business.js';
import {shiftMoney} from './cafe-shift.js';
import {mixingBowl,measuringCup,ingredient,INGREDIENTS,bakingTray,serveTray,paperBag,bagStack,bin} from './shop-props.js';
import {createTill} from './shop-till.js';
import {cupText} from './learning/generators/kitchen.js';
import {numberQuestion} from './learning/question.js';
import {formatValue} from './learning/format.js';
import {startQuestion,answerQuestion,questionHtml} from './learning/session.js';
import {skillState,recordAttempt,levelFor} from './learning/mastery.js';
const SKILL='fractions.measure',BENCH=1.15,FRONT=1.36,SHELF=1.03,PARK=[-41.9,-90],GUEST=[-38,-95.55],BAKE={gold:5.5,burn:{sprout:Infinity,builder:17,planner:13}};
// Where the baker may stand: round the bench, and behind the counter.
export const BAKERY_FLOOR=Object.freeze([{minX:-47.3,maxX:-41.2,minZ:-98.3,maxZ:-97.45},{minX:-47.3,maxX:-46,minZ:-98.3,maxZ:-95.9},{minX:-42.8,maxX:-41.3,minZ:-98.3,maxZ:-96},{minX:-41.6,maxX:-36.3,minZ:-98.75,maxZ:-97.95}]);
const AT={bowl:[-44.36,BENCH,-96.95],tray:[-45.1,BENCH,-96.85],flour:[-43.48,BENCH,-96.56],milk:[-43.76,BENCH,-96.56],butter:[-44.04,BENCH,-96.53],blueberries:[-44.36,BENCH,-96.5],mixer:[-47.88,.55,-96.55],oven:[-46.9,1.17,-98.66],bags:[-36.38,FRONT,-97.25],bin:[-41.15,.21,-96.25],'shelf-roll':[-39.5,SHELF,-99.35],'shelf-croissant':[-38.65,SHELF,-99.35],'shelf-muffin':[-37.8,SHELF,-99.35]};
const CUP_AT=i=>[-43.36-i*.17,BENCH,-96.98],NAMES={flour:'Flour',milk:'Milk',butter:'Butter',blueberries:'Blueberries'};
const TILL_VIEW={from:[-37.86,2.14,-98.42],to:[-37.8,1.3,-97.1],fov:52,tall:74};
// What always stands in the bakery kitchen, in every graphics mode.
export function createBakeryKitchen(root){
 const g=new THREE.Group();g.name='Maple Bakery kitchen';root.add(g);const put=(o,[x,y,z],turn=0)=>{o.position.set(x,y,z);o.rotation.y=turn;g.add(o);return o;};
 for(const id of ['flour','milk','butter','blueberries'])put(ingredient(id),AT[id]);put(bagStack(),AT.bags);put(bin(),AT.bin);
 const trays={};for(const id of Object.keys(BAKED))trays[id]=put(serveTray(id,9),AT['shelf-'+id]);return {group:g,trays};
}
export function createBakeryHands({game,hands,guest,looks,picture,root,kitchen,people,panel}){
 const {characters}=game,$=s=>document.querySelector(s),tier=()=>game.tier(),shop=game.shop('bakery'),active=()=>{const r=shop.rush();return r&&!r.done?r:null;},data=a=>a.userData.character;
 const shelf_=()=>shop.shop().shelf,first=()=>!!shop.first?.(),easy=()=>first()&&active()?.index===0,at=()=>{const a=active();return {easy:easy(),day:game.day(),index:a.index,tier:tier(),level:levelFor(game.learning(),SKILL),make:a.make&&a.make!=='none'?a.make:undefined};},batch=()=>bakeBatch(at()),step=()=>BAKE_STEPS[active()?.step];
 // Who buys: they ask for what was just baked first, or for what there is most of.
 const sale=()=>{const a=at();return bakeSale({...a,make:a.make||Object.keys(BAKED).sort((x,y)=>(shelf_()[y]||0)-(shelf_()[x]||0))[0],price:shop.price,shelf:shelf_()});};
 // phase: choose, scoop, mix, mixing, shape, load, set, baking, shelve, coming, order, bag, change, thanks
 let phase='idle',held=null,given=[],cups=[],bowl=null,tray=null,mix=0,heat=0,burnt=false,bag=null,wrong=0,missed=0,question=null,till=null,now=null,walkers=[],after=[],home=null,loose=[],dark=false;
 const say=(t,k)=>hands.say(t,k),miss=t=>{shop.miss();say(t,'no');},advance=()=>shop.step(active().step+1),later=(t,f)=>after.push({t,f});
 const put=(o,[x,y,z],turn=0)=>{o.position.set(x,y,z);o.rotation.set(0,turn,0);root.add(o);loose.push(o);return o;},gone=o=>{o?.removeFromParent();loose=loose.filter(q=>q!==o);};
 const inBowl=id=>given.filter(g=>g.id===id).reduce((n,g)=>n+g.value,0);
 function hold(kind,mesh,pose){held=kind;hands.hold(mesh,pose);}

 // What to bake is the owner's decision: what sells, what is left, and what the ingredients allow.
 function decide(){
  phase='choose';hands.ticket('');const s=shelf_(),a=active(),ok=id=>shop.has(BATCH_USES[id]);
  panel('<div class="label">Your bakery · Batch '+(a.index+1)+' of '+shop.length()+'</div><h2>What will you bake?</h2><p>A batch makes '+BATCH+'. Whatever is not sold by tonight goes stale.</p><div class="choices">'+Object.keys(BAKED).map(id=>{const out=BATCH_USES[id].filter(k=>!shop.has([k])).map(k=>SUPPLIES.bakery[k].name.toLowerCase());return '<button class="choice" '+(ok(id)?'':'disabled')+' onclick="bakeryCounter.choose(\''+id+'\')"><strong>'+cap(BAKED[id])+' · '+game.money(shop.price(id))+' each</strong><small>'+(s[id]||0)+' on the shelf. '+(out.length?'No '+out.join(' or ')+' left.':'Takes '+BATCH_USES[id].map(k=>SUPPLIES.bakery[k].name.toLowerCase()).join(', ')+'.')+'</small></button>';}).join('')+'<button class="choice" onclick="bakeryCounter.choose(\'none\')"><strong>Bake nothing now</strong><small>Serve the next customer from the shelf.</small></button></div><div class="actions"><button onclick="bakeryCounter.pause()">Take a break</button></div>');
 }
 function choose(id){if(phase!=='choose'||!active()||active().make||id!=='none'&&(!BATCH_USES[id]||!shop.has(BATCH_USES[id])))return;game.close();shop.note(id==='none'?{make:'none',step:BAKE_STEPS.indexOf('sell')}:{make:id});resume();}

 // Measuring.
 function measure(){
  const b=batch();phase='scoop';given=[];wrong=0;missed=0;hold(null,null);bowl=put(mixingBowl(),AT.bowl);tray=put(bakingTray(b.make),AT.tray);cups=b.tools.map((c,i)=>put(measuringCup(c.value),CUP_AT(i),Math.PI));
  const worked=b.times!==1&&skillState(game.learning(),SKILL).workedExample;say(worked?'For 1 cup on the card, '+b.count+' needs '+cupText(12*b.times)+'. Do the same with each amount.':'Take a measuring cup and scoop what the card says.');refresh();
 }
 function cup(i){
  const c=batch().tools[i];if(held?.cup===i){cups[i].visible=true;hold(null,null);return;}if(held?.cup!==undefined)cups[held.cup].visible=true;cups[i].visible=false;game.cue('tap');hold({cup:i,value:c.value},measuringCup(c.value),{x:.17,y:-.2,z:.46,turn:.5});say(c.name+'.');refresh();
 }
 function scoop(id){
  const b=batch();if(!b.parts.some(p=>p.id===id)){say('There is no '+id+' on this card.');return;}if(held?.cup===undefined){say('Take a measuring cup first.');return;}
  if(inBowl(id)+held.value>JUG){say('That is a lot of '+id+'. Check the card.');return;}
  const value=held.value,m=measuringCup(value);m.userData.load(INGREDIENTS[id]);hands.fly(m,[AT[id][0],BENCH+.24,AT[id][2]],[AT.bowl[0],BENCH+.2,AT.bowl[2]],null,.34);given.push({id,value});game.cue('pour');fill();refresh();
 }
 function fill(){bowl.userData.fill(given.reduce((n,g)=>n+g.value,0)/60,given.some(g=>g.id==='blueberries')&&given.at(-1)?.id==='blueberries'?0xcfc3cf:0xf3e6c8);}
 function undo(){if(phase==='change'){till.undo();return;}if(phase==='bag'&&bag){const id=bag.list.pop();if(id){bag[id]--;trays();refresh();}return;}if(phase!=='scoop'||!given.length)return;const g=given.pop();fill();say('Took '+cupText(g.value)+' of '+g.id+' out again.');refresh();}
 function bowlUse(){
  if(phase!=='scoop')return;const b=batch();if(!given.length){say('The bowl is empty. Scoop what the card says.');return;}
  const off=b.parts.find(p=>inBowl(p.id)!==p.need);if(off){wrong++;missed++;const v=inBowl(off.id);miss(cap(off.id)+': '+(v?measureHint(b,off,v,wrong):'none in the bowl yet.'));return;}
  const first=b.parts[0];game.learn(l=>recordAttempt(l,SKILL,{correct:true,firstTry:!missed,hints:Math.min(3,missed),seconds:0,missed:missed?'The card for '+CARD_FOR+' says '+cupText(first.card)+' of '+first.id+'. Make '+b.count+'.':undefined},game.day()));
  if(held?.cup!==undefined)cups[held.cup].visible=true;gone(bowl);phase='mix';hold('bowl',bowl,{x:.06,y:-.3,z:.5});game.cue('save');say('Measured just right! Carry it to the mixer.','yes');refresh();
 }
 const cap=t=>t[0].toUpperCase()+t.slice(1);
 function mixerUse(){
  if(phase==='mix'){hands.hold(null);held=null;put(bowl,AT.mixer);phase='mixing';mix=0;game.cue('pour');say('Round and round it goes.');refresh();return;}
  if(phase==='mixing'&&mix>=1){gone(bowl);phase='shape';hold('dough',bowl,{x:.06,y:-.3,z:.5});game.cue('pickup');say('Smooth and stretchy. Shape it on the tray.');refresh();return;}
  say(phase==='mixing'?'Nearly mixed.':'The mixer is for a full bowl.');
 }
 function trayUse(){
  if(phase==='shape'){const n=tray.userData.add();game.cue('tap');bowl.userData.fill(1-n/7);if(n>=6){hold(null,null);phase='load';say('Six on the tray. Into the oven!','yes');}else say(String(n));refresh();return;}
  if(phase==='load'&&!held){gone(tray);hold('tray',tray,{x:0,y:-.3,z:.52});game.cue('pickup');refresh();return;}
  say('The tray is for the dough.');
 }
 // Baking.
 function ovenUse(){
  if(phase==='load'&&held==='tray'){hold(null,null);put(tray,[AT.oven[0]-.1,1.03,-98.82]);tray.visible=false;phase='set';game.cue('tap');advance();later(.5,clockQuestion);refresh();return;}
  if(phase==='set'){clockQuestion();return;}
  if(phase==='baking'){
   if(burnt){burnt=false;heat=0;dark=true;game.cue('tap');miss('Too dark. That tray is lost. Put in the next one and watch it.');return;}
   if(heat<BAKE.gold){say('Still pale. Wait until they are golden.');return;}
   gone(tray);tray.visible=true;tray.userData.bake();phase='shelve';hands.gauge(null);hold('baked',tray,{x:0,y:-.3,z:.52});game.cue('save');say('Golden all over! Put them out on the counter behind the till.','yes');refresh();return;
  }
  say('The oven is hot and ready.');
 }
 function clockQuestion(){
  if(phase!=='set')return;const a=active(),b=batch(),{start,bake,trays,out}=b.oven,s=skillState(game.learning(),'time.order'),t=formatValue(start,'time');
  question=startQuestion(numberQuestion({skill:'time.order',level:s.level,prompt:trays>1?'The oven holds one tray and you have '+trays+'. The first goes in at '+t+'. Each tray bakes for '+bake+' minutes, one right after the other. When is the last one done?':'The '+b.name+' go in at '+t+' and bake for '+bake+' minutes. When do they come out?',answer:out,format:'time',distractors:trays>1?[start+bake,out+bake,out-5]:[start+60,out+10,out-10],hints:[trays>1?'Find the time for both trays first.':'Count on from '+t+'.',trays>1?trays+' × '+bake+' minutes is '+trays*bake+' minutes. Count on from '+t+'.':start%60+bake>60?(60-start%60)+' minutes take you to '+formatValue(start+60-start%60,'time')+'. Then '+(start%60+bake-60)+' more.':'Count on in fives: '+bake/5+' of them.']}),{tier:tier(),seed:'bake:'+game.day()+':'+a.index,now:performance.now(),workedExample:s.workedExample});
  panel('<div class="label">Your bakery · Batch '+(a.index+1)+' of '+shop.length()+'</div><h2>Set the oven timer</h2>'+questionHtml(question,'bakeryCounter.answer')+'<div class="actions"><button onclick="bakeryCounter.pause()">Take a break</button></div>');
 }
 function answer(response){
  if(phase!=='set'||!question||question.done)return;const r=answerQuestion(question,response,performance.now()),f=$('#learnFeedback');question=r.session;
  if(r.status!=='correct'){shop.miss();if(f){f.textContent=r.message;f.className='learnFeedback '+r.status;f.scrollIntoView?.({block:'nearest'});}return;}
  game.learn(l=>recordAttempt(l,'time.order',r.attempt,game.day()));game.close();phase='baking';heat=0;burnt=false;game.cue('save');say('Timer set. Take them out when they are golden.','yes');refresh();
 }
 function shelf(id){
  if(phase==='shelve'){if(id!==batch().make){say('Those are the '+BAKED[id]+'.');return;}hold(null,null);tray=null;game.cue('pickup');const n=shop.bake(id,dark);advance();trays();say(n?(dark?'Only '+BURNT:'The rest of the batch is out too: '+n)+' fresh '+BAKED[id]+' on the shelf.':'The ingredients ran out.',n&&!dark?'yes':'no');dark=false;visitor();return;}
  if(phase!=='bag'){say(cap(BAKED[id])+', fresh today.');return;}if(!bag){say('Take a paper bag first.');return;}
  if(bag.list.length>=18){say('The bag is full.');return;}if((shelf_()[id]||0)<=(bag[id]||0)){say('No more '+BAKED[id]+' on the shelf.','no');return;}bag[id]=(bag[id]||0)+1;bag.list.push(id);game.cue('tap');trays();say(bag[id]+' '+(bag[id]===1?ONE[id]:BAKED[id]));refresh();
 }

 // Selling.
 function place(actor,x,z,turn=Math.PI){actor.position.set(x,.21,z);actor.rotation.y=turn;data(actor).last?.set?.(x,z);}
 function visitor(){const s=sale(),g=guest(s.look);now=g;g.visible=true;data(g).lively=true;characters.setActivity(g,'idle');place(g,-42,-81.5);phase='coming';refresh();walkers.push({actor:g,points:[[-41.4,-86],[-40.9,-94.6],[...GUEST]],done(){g.rotation.y=Math.PI;phase='order';say(s.name+' would like to buy something.');refresh();}});}
 // The trays show what there is to sell.
 function trays(){for(const id of Object.keys(BAKED))kitchen.trays[id].userData.show(Math.min(12,Math.max(0,(shelf_()[id]||0)-(bag?.[id]||0))));}
 function talk(){
  const s=sale(),out=s.short.map(id=>BAKED[id]).join(' or ');
  if(phase==='order'){
   if(!s.items.length){say('“No '+(out||'bread')+' today? Then I will try somewhere else.”','no');phase='thanks';hands.ticket('');shop.lost();const done=shop.next();goodbye(null);later(done?2.6:2,done?end:resume);return;}
   phase='bag';if(out)shop.lost();say((out?'“No '+out+'? Then ':'“')+(out?s.line.replace('It smells so good in here! May I have ','may I have '):s.line)+'”',out?'no':undefined);refresh();return;
  }if(phase!=='bag')return;if(!bag){say('“'+s.line+'”');return;}
  const hint=bagHint(s,bag);if(hint){wrong++;miss(hint);return;}
  const m=paperBag();hands.hold(null);put(m,[-38.2,FRONT+.012,-96.5]);bag.mesh=m;held=null;phase='change';wrong=0;game.cue('pickup');
  const list='<div class="receipt">'+s.items.map(i=>'<div><span>'+i.n+' × '+game.money(s.prices[i.id])+'</span><b>'+game.money(i.n*s.prices[i.id])+'</b></div>').join('')+'<div><span>Total</span><b>'+game.money(s.total)+'</b></div></div>';
  till.open(shiftMoney(tier(),active().level),sum=>hands.ticket('<div class="label">'+s.name+' pays with '+game.money(s.paid)+'</div>'+list+'<div class="handsSum">Change so far <strong>'+game.money(sum)+'</strong></div><small>'+(sum?game.money(s.total)+' and '+game.money(sum)+' makes <b>'+game.money(s.total+sum)+'</b>':'Count up from '+game.money(s.total)+' to '+game.money(s.paid))+'</small>'));
  hands.tools([{label:'Undo',use:()=>till.undo()},{label:'Start over',use:()=>till.clear()},{label:'Give change',primary:true,use:give}]);say('Tap the money to count out the change.');
 }
 function give(){
  if(phase!=='change')return;const s=sale(),left=s.change-till.total();if(left){wrong++;miss(left>0?(wrong>1?'You need '+game.money(left)+' more to reach '+game.money(s.paid)+'.':'Not enough yet. Keep counting up to '+game.money(s.paid)+'.'):'That is too much. '+game.money(s.total)+' and your change should make '+game.money(s.paid)+'.');return;}
  game.learn(l=>recordAttempt(l,'change.make',{correct:true,firstTry:!wrong,hints:Math.min(3,wrong),seconds:0,missed:wrong?'Give change from '+game.money(s.paid)+' for '+game.money(s.total)+'.':undefined},game.day()));
  // The sale is saved together with the step to the next batch, so closing the game here can neither lose it nor repeat it.
  phase='thanks';till.close();hands.tools(tools);hands.ticket('');const r=shop.sale(s.total,{tip:TIP,goods:Object.fromEntries(s.items.map(i=>[i.id,i.n]))}),done=!active();game.cue('save');say((r.careful?'“Perfect, thank you!” ':'“Thank you, they look wonderful.” ')+'+'+game.money(s.total)+(r.tip?' and a '+game.money(r.tip)+' tip':'')+r.remark,'yes');
  const m=bag.mesh;bag=null;gone(m);goodbye(m);trays();later(done?2.6:2,done?end:resume);
 }
 function goodbye(m){const g=now;now=null;if(!g)return;if(m){m.position.set(0,0,0);g.add(m);characters.setActivity(g,'carry',m);}walkers.push({actor:g,points:[[-40.9,-94.6],[-41.4,-86],[-42,-81.5]],done(){m?.removeFromParent();g.visible=false;data(g).lively=false;characters.setActivity(g,'idle');}});}
 function end(){if(!hands.active())return;leave();shop.done();}

 function refresh(){
  if(!hands.active()||!active()||['change','thanks','choose'].includes(phase))return;const a=active(),label='<div class="label">Batch '+(a.index+1)+' of '+shop.length();
  if(['coming','order','bag'].includes(phase)){const s=sale();hands.ticket(label+' · '+s.name+'</div>'+(phase==='bag'?'<p>“'+s.line+'”</p>'+(bag?'<div class="label">In the bag</div><ul class="handsItems">'+(Object.keys(BAKED).filter(id=>bag[id]).map(id=>'<li>'+picture(id)+'<span>'+bag[id]+' '+(bag[id]===1?ONE[id]:BAKED[id])+'</span></li>').join('')||'<li>Nothing yet</li>')+'</ul>':''):'<b>'+(phase==='order'?s.name+' is at the counter':s.name+' is coming in')+'</b>'));return;}
  const b=batch(),steps=[['scoop','Measure into the bowl'],['mix','Mix the dough'],['shape','Shape six on the tray'],['load','Bake until golden'],['shelve','Put them on the counter']],order={scoop:0,mix:1,mixing:1,shape:2,load:3,set:3,baking:3,shelve:4}[phase]??0;
  hands.ticket(label+'</div><b>Make '+b.count+' '+b.name+'</b>'+(phase==='scoop'?'<table class="handsCard"><thead><tr><th></th><th>Card for '+CARD_FOR+'</th><th>In the bowl</th></tr></thead><tbody>'+b.parts.map(p=>{const v=inBowl(p.id);return '<tr><th scope="row">'+NAMES[p.id]+'</th><td>'+cupText(p.card)+'</td><td>'+(v?cupText(v):'–')+'</td></tr>';}).join('')+'</tbody></table>'+(b.times===1?'':'<small>The card is for '+CARD_FOR+'. We need '+b.count+'.</small>'):'')+(first()?'':'<ol class="handsSteps">'+steps.map(([,t],i)=>'<li class="'+(i<order?'done':'')+'">'+t+'</li>').join('')+'</ol>'));
 }
 function guide(){
  const wait=tier()==='sprout'||easy()||first()&&phase!=='scoop'?0:tier()==='builder'?8:16,to=id=>id?{id,after:wait,always:!wait}:null;
  if(phase==='scoop'){const b=batch(),p=b.parts.find(q=>inBowl(q.id)!==q.need);if(!p)return tier()==='planner'&&!easy()?to('bowl'):{id:'bowl',always:true};const left=p.need-inBowl(p.id);if(left<0)return null;if(tier()==='planner'&&!easy())return null;const i=cupFor(left,b.tools);return i<0?null:to(held?.cup===i?p.id:'cup-'+i);}
  if(phase==='mix'||phase==='mixing'&&mix>=1)return {id:'mixer',always:true};if(phase==='shape'||phase==='load'&&!held)return {id:'tray',always:true};if(phase==='load'||phase==='set'||phase==='baking'&&(heat>=BAKE.gold||burnt))return {id:'oven',always:true};
  if(phase==='shelve')return {id:'shelf-'+batch().make,always:true};if(phase==='order')return {id:'customer',always:true};
  if(phase==='bag'){if(!bag)return to('bags');const s=sale(),i=s.items.find(q=>(bag[q.id]||0)<q.n);return to(i?'shelf-'+i.id:'customer');}return null;
 }
 // In words what to do now, all through the first morning.
 function coach(){
  if(!first()||!active())return '';if(phase==='scoop'){const b=batch(),p=b.parts.find(q=>inBowl(q.id)!==q.need);if(!p)return 'Take the bowl to the mixer';if(!easy()&&tier()!=='sprout')return 'Measure what the recipe needs. The bowl shows what is in it';const left=p.need-inBowl(p.id);const i=cupFor(left,b.tools);if(i<0)return left<0?'That is too much '+p.id+'. Press Undo':'No cup fits the rest of the '+p.id+'. Press Undo';return held?.cup===i?'Scoop '+p.id+' into the bowl':'Take the '+b.tools[i].name.toLowerCase()+' scoop for the '+p.id;}
  const s=['coming','order','bag'].includes(phase)?sale():null;if(phase==='bag'){if(!bag)return 'Take a paper bag';const i=s.items.find(q=>(bag[q.id]||0)!==q.n);return !i?'Hand the bag to '+s.name:(bag[i.id]||0)>i.n?'That is too many. Press Undo':'Put '+i.n+' '+(i.n===1?ONE[i.id]:BAKED[i.id])+' in the bag';}
  return {mix:'Put the bowl in the mixer',mixing:mix>=1?'Take the dough out of the mixer':'Wait for the mixer',shape:'Shape six on the tray',load:held==='tray'?'Put the tray in the oven':'Pick up the tray',set:'Set the oven timer',baking:burnt?'Take the burnt tray out':heat>=BAKE.gold?'Take the tray out of the oven':'Wait until they are golden',shelve:'Put them on the shelf behind the till',coming:s?.name+' is coming in',order:'Take the order from '+s?.name,change:'Count out the change'}[phase]||'';
 }
 const on=(...list)=>()=>list.includes(phase),T=(id,r,name,use,when,extra={})=>({id,at:[AT[id][0],AT[id][1]+(extra.up??.08),AT[id][2]],r,name,label:extra.label||'Use',use,when,...(extra.stand?{stand:extra.stand}:{}),...(extra.reach?{reach:extra.reach}:{}),...(extra.tall?{tall:extra.tall}:{}),...(extra.plain?{plain:true}:{})});
 const fixed=[
  ...Object.keys(NAMES).map(id=>T(id,.13,NAMES[id],()=>scoop(id),on('scoop'),{label:'Scoop',stand:[AT[id][0]-.15,-97.6],reach:1.5})),
  T('bowl',.16,()=>'Take the bowl to the mixer',bowlUse,on('scoop'),{label:'Take',stand:[-44.36,-97.6]}),
  T('tray',.24,()=>phase==='shape'?'Shape one':'Pick up the tray',trayUse,on('shape','load'),{stand:[-44.9,-97.6],reach:1.15}),
  T('mixer',.3,()=>phase==='mixing'?(mix>=1?'Take the dough':'Mixing'):'Put the bowl in the mixer',mixerUse,on('mix','mixing'),{up:.3,stand:[-46.75,-96.6],reach:1.3}),
  T('oven',.42,()=>phase==='baking'?'Take the tray out':'Put the tray in the oven',ovenUse,on('load','set','baking'),{stand:[-46.8,-97.5],reach:1.5,tall:.45,plain:true}),
  ...Object.keys(BAKED).map(id=>T('shelf-'+id,.3,()=>cap(BAKED[id]),()=>shelf(id),on('shelve','bag','order'),{label:'Take',stand:[AT['shelf-'+id][0],-98.4],reach:1.5,tall:.16})),
  T('bags',.13,'Paper bags',()=>{if(bag){say('You have a bag already.');return;}bag={list:[]};hold('bag',paperBag(),{x:.2,y:-.42,z:.5,turn:.3});game.cue('pickup');say('Now count out the order.');refresh();},on('bag','order'),{label:'Take'}),
  T('bin',.26,'Bin',()=>{if(phase==='bag'&&bag){for(const id of Object.keys(BAKED))bag[id]=0;bag=null;trays();hands.hold(null);held=null;say('Everything goes back. Start again with a fresh bag.');refresh();}else say('Nothing to throw away.');},on('bag','scoop'),{up:.4,tall:.35}),
  {id:'customer',at:[GUEST[0],1.5,GUEST[1]],r:.38,tall:.42,plain:true,reach:3.2,stand:[GUEST[0],-98.1],label:'Serve',name:()=>phase==='order'?'Take the order':bag?'Hand over the bag':'Talk to '+sale().name,when:()=>!!now&&['order','bag'].includes(phase),use:talk}];
 const tools=[{label:'Undo',use:undo},{label:'Take a break',use:()=>pause()}];
 // Goes on with whatever step the saved shift is at.
 function resume(){
  if(!active()||!hands.active())return;const s=step();clear();trays();if(s==='measure'&&!active().make){decide();return;}
  if(s==='measure'){measure();return;}if(s==='oven'){tray=bakingTray(batch().make);for(let i=0;i<6;i++)tray.userData.add();phase='set';refresh();later(.6,clockQuestion);return;}visitor();
 }
 function clear(){hold(null,null);for(const o of loose)o.removeFromParent();loose=[];cups=[];bowl=tray=bag=null;given=[];hands.gauge(null);}
 const session={id:'bakery',pause:()=>pause(),undo,floor:BAKERY_FLOOR,start:{at:[-44.15,-97.8],yaw:-.3,pitch:-.42},guide,coach,
  targets:()=>phase==='change'?till.targets():[...fixed,...(phase==='scoop'?batch().tools.map((c,i)=>({id:'cup-'+i,at:[CUP_AT(i)[0],BENCH+.03,CUP_AT(i)[2]],r:.07,name:c.name,label:'Take',stand:[-43.7,-97.6],use:()=>cup(i)})):[])],
  update(dt){
   for(const q of after.slice())if((q.t-=dt)<=0){after.splice(after.indexOf(q),1);q.f();if(!hands.active())return;}
   for(const w of walkers.slice()){const p=w.points[0],a=w.actor.position,dx=p[0]-a.x,dz=p[1]-a.z,d=Math.hypot(dx,dz),k=Math.min(d,dt*2);if(d>.001){a.x+=dx/d*k;a.z+=dz/d*k;w.actor.rotation.y=Math.atan2(dx,dz);}if(d-k<.02)w.points.shift();if(!w.points.length){walkers.splice(walkers.indexOf(w),1);w.done?.();}}
   if(now)data(now).lookAt=hands.eye.clone();
   if(phase==='mixing'&&mix<1){mix+=dt/2.6;bowl.rotation.y+=dt*9;bowl.userData.fill(1,0xf0dfb4);hands.gauge({label:'Mixing',value:mix,from:.97,to:1});if(mix>=1){hands.gauge(null);game.cue('save');say('Mixed! Take the dough to the tray.','yes');refresh();}}
   if(phase==='baking'){const was=heat>=BAKE.gold,limit=BAKE.burn[tier()],full=tier()==='sprout'?8:limit;if(!burnt)heat+=dt;hands.gauge({label:burnt?'Too dark':'In the oven',value:heat/full,from:BAKE.gold/full,to:1});if(!was&&heat>=BAKE.gold){game.cue('beep');say('Ding! They are golden. Take them out.','yes');}if(!burnt&&heat>limit){burnt=true;say('Oh no, they are getting too dark!','no');}}
  },
  end(){
   till.close();clear();walkers=[];after=[];now=null;phase='idle';if(people)people.away=false;
   for(let i=0;i<looks;i++){const g=guest(i,false);if(g){g.visible=false;data(g).lively=false;data(g).lookAt=null;for(const o of g.children.filter(o=>o.name?.startsWith('Prop')))o.removeFromParent();characters.setActivity(g,'idle');}}
   if(home){const p=game.player;p.position.set(...home.at);p.rotation.y=home.turn;p.userData.character.last?.set?.(home.at[0],home.at[2]);home=null;}
  }};
 // Whoever works here steps aside, and the player's own body waits out of the way.
 function enter(){
  if(hands.active())return;
  const p=game.player;game.close();till??=createTill({hands,root,at:[-38,FRONT+.004,-97.2],turn:0,dish:[-37.95,FRONT+.006,-96.82],view:TILL_VIEW});home={at:p.position.toArray(),turn:p.rotation.y};hands.begin(session);p.position.set(PARK[0],p.position.y,PARK[1]);p.userData.character.last?.set?.(...PARK);if(people)people.away=true;
  for(let i=0;i<looks;i++)guest(i);hands.tools(tools);resume();
 }
 function leave(){hands.end();}
 function pause(){if(!hands.active())return;leave();game.close();game.notify('Everything stays as it is. Go back to your desk to carry on.');}
 return {enter,choose,answer,trays:()=>trays(),give,pause,leave,end,undo,get phase(){return phase;},get till(){return till;},get heat(){return heat;},get mix(){return mix;},get bag(){return bag;}};
}
