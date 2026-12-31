// What happens at the counter of Maple Cafe and Maple Bakery: ordering face to face, watching an order being made, and working a shift.
// Rules are in cafe-shift.js. `game` is how this file reaches the player's wallet, learning record and panels.
import {CAFE_MENU,BAKERY_MENU,menuPrice} from './city-rules.js';
import {orderModel} from './cafe-food.js';
import {shiftCustomer,shiftMoney,shiftSteps,startShift,missShift,advanceShift,shiftDone,shiftWage,shiftTip,shiftTips,SHIFT_LENGTH,RECIPES,SAID} from './cafe-shift.js';
import {numberQuestion} from './learning/question.js';
import {startQuestion,answerQuestion,questionHtml} from './learning/session.js';
import {skillState,recordAttempt,levelFor} from './learning/mastery.js';
import {createRng} from './learning/rng.js';
// Behind the counter a child stands on Maya's step stool.
const STOOL=.36,TOP=1.352,TILL=-22,STAFF=-40.02,FRONT=-37.5;
// Shift customers wear models every device already has.
const LOOKS=[{model:'mom',shirt:0xb4576b,skin:0xe0af84,hair:0x5a3a28,style:'bun'},{model:'casual',shirt:0x3f7a68,skin:0x8a5a3c,hair:0x231a16,style:'curls'},{model:'maya',shirt:0xd9a441,skin:0xc08a62,hair:0x2c211d,style:'curls'},{model:'neighbor',shirt:0x4a6485,skin:0xd9a988,hair:0x8b8580,style:'bun'}];
const VIEWS={
 order:{from:[-20.55,1.62,-35.75],to:[-22.15,1.16,-39.1],fov:44,focus:3.6},
 watch:{from:[-27.1,1.85,-36.9],to:[-25.95,1.12,-39.05],fov:44,focus:2.5},
 serve:{from:[-19.62,1.78,-38.6],to:[-22.1,.86,-38.72],fov:58,focus:2.4},
 bakery:{from:[-37.05,1.72,-93.05],to:[-37.95,.88,-97.5],fov:42,focus:4.4},
 make:{from:[-28.2,1.95,-36.75],to:[-26.45,.98,-39.3],fov:44,focus:3},
};
// On a tall phone the panel covers the lower part, so these look down to lift everyone into the upper part.
const TALL={
 order:{from:[-20.85,1.8,-36.2],to:[-21.95,.3,-39.9],fov:66,focus:3.7},
 watch:{from:[-27,1.95,-36.8],to:[-26.05,.85,-39.05],fov:62,focus:2.5},
 serve:{from:[-20.98,2,-40.36],to:[-21.85,.6,-37.6],fov:66,focus:3},
 bakery:{from:[-37,1.95,-92.9],to:[-37.95,.05,-97.2],fov:56,focus:4.5},
 make:{from:[-28.15,2.05,-36.7],to:[-26.55,.4,-39.35],fov:64,focus:3},
};
// The pictures stand side by side in assets/cafe/menu.webp in this order; see tools/render-food-menu.mjs.
export const PICTURED=Object.freeze([...CAFE_MENU,...BAKERY_MENU].map(m=>m.id));
export const foodPicture=id=>'<span class="foodPic" aria-hidden="true" style="--food:'+Math.max(0,PICTURED.indexOf(id))+'"></span>';
export function createCafeCounter(game){
 const {player,characters,cafeActivity,civicWorld,modal}=game,cashier=cafeActivity.cashier,data=a=>a.userData.character;
 const people=[],props=[],aside=[];let picked=[],given=[],made=0,question=null,offer=0,showing=null;
 // Buttons belong to the step on screen, so a double tap cannot act on the next one.
 const on=step=>{const a=active();return !!a&&showing===a.index+':'+step&&shiftSteps(null,tier())[a.step]===step;};
 const shift=()=>game.city().cafeShift,active=()=>shift().active,tier=()=>game.tier(),level=()=>levelFor(game.learning(),'change.make');
 const customer=()=>{const a=active();return shiftCustomer({day:a.day,index:a.index,tier:tier(),level:a.level});};
 const item=id=>CAFE_MENU.find(m=>m.id===id),price=id=>menuPrice(item(id),tier()),reveal=f=>f.scrollIntoView?.({block:'nearest'}),say=t=>{const f=document.querySelector('#cafeSay');if(f){f.textContent=t;if(t)reveal(f);}};
 const keep=state=>{game.city().cafeShift=state;game.save();};

 // Staging. Everyone goes back to their place when the panel closes, whichever way that happens.
 function put(actor,x,z,heading){actor.position.x=x;actor.position.z=z;actor.rotation.y=heading;data(actor).last?.set?.(x,z);}
 function guest(look){
  if(!people[look]){const l=LOOKS[look];people[look]=characters.create({x:TILL,z:FRONT,model:l.model,customizable:true,shirt:l.shirt});characters.setAppearance(people[look],l);people[look].name='Cafe shift customer';people[look].visible=false;}return people[look];
 }
 function set(id,x,y,z){const o=orderModel(id);o.position.set(x,y+o.userData.foot,z);cafeActivity.root.add(o);props.push(o);return o;}
 function stage(kind,{who=null,items=[],holding=null}={}){
  let other=cashier;const was={x:player.position.x,y:player.position.y,z:player.position.z,turn:player.rotation.y,till:cashier.position.x,look:data(player).lookAt,maya:data(cashier).lookAt},eyes=(a,y)=>player.position.clone().set(a.position.x,a.position.y+y,a.position.z);
  if(kind==='order'){put(player,TILL,FRONT,Math.PI);cashier.position.x=TILL;data(player).lookAt=eyes(cashier,1.5);data(cashier).lookAt=eyes(player,1.15);}
  if(kind==='bakery'){const baker=globalThis.mapleBakery.baker();other=baker;put(player,-38,-95.55,Math.PI);data(player).lookAt=eyes(baker,1.5);data(baker).lookAt=eyes(player,1.15);}
  if(kind==='serve'){put(player,TILL,STAFF,0);player.position.y=was.y+STOOL;data(player).stool=STOOL;cashier.position.x=-25.5;const g=guest(who);g.visible=true;for(const {actor:o} of cafeActivity.customers)if(o.visible&&Math.hypot(o.position.x-TILL,o.position.z-FRONT)<1.4){o.visible=false;aside.push(o);}put(g,TILL,FRONT,Math.PI);data(g).lookAt=eyes(player,1.15);data(g).lively=true;data(player).lookAt=eyes(g,1.45);data(g).lookAt.y=was.y+STOOL+1.12;if(holding){const o=orderModel(holding);g.add(o);props.push(o);characters.setActivity(g,'carry',o);}else characters.setActivity(g,'idle');items.forEach((id,i)=>set(id,TILL+.12-i*.25,TOP,-38.36));}
  if(kind==='make'){put(player,-27.02,STAFF+.1,.35);player.position.y=was.y+STOOL;data(player).stool=STOOL;cashier.position.x=TILL;characters.setActivity(player,'brew');if(items[1])set(items[0],-26.5,1.372,-38.45);}
  const live=kind==='watch';let status=live?ticketText():null;
  window.partyTalk={live,view(aspect){
    // The panel changes by itself when the order moves on.
    if(live&&status!==ticketText()){status=ticketText();queueMicrotask(()=>window.partyTalk?.live&&window.showCafeTicket());}
    const w=aspect<.9?TALL[kind]:VIEWS[kind],wide=Math.tan(w.fov*Math.PI/360)*1.5;return {position:w.from,target:w.to,fov:aspect<.9||aspect>=1.5?w.fov:Math.min(78,2*Math.atan(wide/aspect)*180/Math.PI),focus:w.focus};},
   end(){
    while(aside.length)aside.pop().visible=true;while(props.length){const o=props.pop();o.removeFromParent();}for(const g of people)if(g){g.visible=false;data(g).lively=false;}
    if(!live){put(player,was.x,was.z,was.turn);player.position.y=was.y;data(player).stool=0;cashier.position.x=was.till;data(player).lookAt=was.look;data(cashier).lookAt=was.maya;if(other!==cashier)data(other).lookAt=null;characters.setActivity(player,'idle');}
   }};
  modal.classList.add('party-talk','at-counter');
 }
 function ticketText(){const p=game.city().cafeService?.pending;return p?p.status+':'+ahead():'';}
 function ahead(){const p=game.city().cafeService?.pending;return p?.status==='queued'?Math.max(0,cafeActivity.queue.findIndex(q=>q.player&&q.ticket===p.ticket))+1:0;}

 // The shift.
 function intro(){
  const day=game.day(),n=SHIFT_LENGTH[tier()];if(active()){next();return;}
  if(shiftDone(shift(),day)){game.notify('You worked your shift today. Maya needs you again next business day.');return;}
  LOOKS.forEach((_,i)=>guest(i));
  game.show('<div class="label">Maple Cafe · Help wanted</div><h2>Run the counter with Maya</h2><div class="dialogue">“The rush is here, '+game.name()+'! Could you look after '+n+' customers? Take the order, make it and give the right change.”</div><div class="receipt"><div><span>Shift pay</span><b>'+game.money(shiftWage(tier()))+'</b></div><div><span>Tip for each careful order</span><b>'+game.money(shiftTip(true,tier()))+'</b></div></div><div class="actions"><button class="primary" onclick="cafeCounter.start()">Tie on the apron</button><button onclick="closeGamePanel()">Not today</button></div>');stage('order');
 }
 function start(){const r=startShift(shift(),{day:game.day(),level:level()});if(!r.ok){game.notify(r.reason);game.close();return;}keep(r.state);next();}
 function next(){
  const a=active();if(!a||!civicWorld.cafeInside(player.position))return;const c=customer(),step=shiftSteps(c,tier())[a.step]||'order';picked=[];given=[];made=0;question=null;showing=a.index+':'+step;
  ({order,make,total,change})[step](c,a);
 }
 const heading=(a,title)=>'<div class="label">Your shift · Customer '+(a.index+1)+' of '+SHIFT_LENGTH[tier()]+'</div><h2>'+title+'</h2>',pause='<button onclick="cafeCounter.pause()">Take a break</button>';
 function miss(text){keep(missShift(shift()));say(text);}
 function attempt(skill,missed,misses){game.learn(l=>recordAttempt(l,skill,{correct:true,firstTry:!misses,hints:Math.min(3,misses),seconds:0,missed:misses?missed:undefined},game.day()));}
 let wrong=0;
 function forward(){keep(advanceShift(shift(),tier(),level()).state);next();}
 function order(c,a){
  wrong=0;game.show(heading(a,c.name+' is ready to order')+'<div class="dialogue">“'+c.line+'”</div><div class="foodGrid">'+CAFE_MENU.map((m,i)=>'<button class="choice foodPick" aria-pressed="false" data-food="'+m.id+'" onclick="cafeCounter.pick('+i+')">'+foodPicture(m.id)+'<strong>'+m.name+'</strong></button>').join('')+'</div><div id="cafeSay" class="learnFeedback" aria-live="polite">Tap what '+c.name+' asked for.</div><div class="actions"><button class="primary" onclick="cafeCounter.take()">That’s the order</button>'+pause+'</div>');stage('serve',{who:c.look});
 }
 function pick(i){const id=CAFE_MENU[i]?.id;if(!id||!on('order'))return;picked=picked.includes(id)?picked.filter(p=>p!==id):[...picked,id];document.querySelectorAll('.foodPick').forEach(b=>{const on=picked.includes(b.dataset.food);b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});}
 function take(){
  if(!on('order'))return;
  const c=customer(),extra=picked.filter(id=>!c.items.includes(id)),left=c.items.filter(id=>!picked.includes(id));if(!picked.length){say('Read what '+c.name+' said, then tap the pictures.');return;}
  if(extra.length){wrong++;miss('Read it once more. '+c.name+' did not ask for '+SAID[extra[0]]+'.');return;}if(left.length){wrong++;miss('Almost. '+c.name+' asked for '+c.items.length+' things.');return;}
  attempt('read.detail','“'+c.line+'”',wrong);forward();
 }
 function make(c,a){
  const steps=RECIPES[c.make],mixed=createRng('make:'+a.day+':'+a.index).shuffle([0,1,2]),card=tier()==='planner'?'':'<ol class="recipeCard">'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>';
  game.show(heading(a,'Make '+SAID[c.make])+card+'<div class="choices recipeSteps">'+mixed.map(i=>'<button class="choice" data-step="'+i+'" onclick="cafeCounter.cook('+i+')"><strong>'+steps[i]+'</strong></button>').join('')+'</div><div id="cafeSay" class="learnFeedback" aria-live="polite">'+(card?'Follow the card, one step at a time.':'What comes first?')+'</div><div class="actions" id="cafeNext">'+pause+'</div>');stage('make',{items:[c.make]});
 }
 function cook(i){
  if(!on('make')||i<made)return;const c=customer();if(i!==made){miss(made?'Not yet. What comes after “'+RECIPES[c.make][made-1].toLowerCase()+'”?':'Not yet. What has to happen first?');return;}
  made++;const b=document.querySelector('.recipeSteps [data-step="'+i+'"]');if(b){b.disabled=true;b.classList.add('selected');}
  if(made<3){say(['Good start.','Nearly there.'][made-1]);return;}
  // Show it finished, on the tray.
  window.endPartyTalk();stage('make',{items:[c.make,true]});game.cue('pickup');say(c.items.length>1?'Done! Maya made the rest.':'Done! That looks delicious.');const n=document.querySelector('#cafeNext');if(n)n.innerHTML='<button class="primary" onclick="cafeCounter.ready()">Bring it to the till</button>';
 }
 const list=c=>'<div class="receipt">'+c.items.map(id=>'<div><span>'+item(id).name+'</span><b>'+game.money(price(id))+'</b></div>').join('')+(c.off?'<div><span>Cafe card</span><b>'+c.off+'% off</b></div>':'');
 function total(c,a){
  const s=skillState(game.learning(),'prices.add'),tenth=Math.round(c.full/10);
  question=startQuestion(numberQuestion({skill:'prices.add',level:s.level,prompt:c.off?c.name+' has a cafe card: '+c.off+'% off. What is the total?':'What is the total?',answer:c.total,format:'money',distractors:c.off?[c.full,c.full-c.off*10,c.total+tenth]:[c.total+100,c.total-100,c.total+75],hints:c.off?['Add the prices first. Then find '+c.off+'% of that and take it away.','The prices add up to '+game.money(c.full)+'. Ten percent of that is '+game.money(tenth)+'.']:['Start with the biggest price and count on.',c.items.map(id=>game.money(price(id))).join(' + ')+'.']}),{tier:tier(),seed:'cafe:'+a.day+':'+a.index,now:performance.now(),workedExample:s.workedExample});
  game.show(heading(a,'Ring it up')+list(c)+'</div>'+questionHtml(question,'cafeCounter.answer')+'<div class="actions">'+pause+'</div>');stage('serve',{who:c.look,items:c.items});
 }
 function answer(response){
  if(!on('total')||!question||question.done)return;const r=answerQuestion(question,response,performance.now()),f=document.querySelector('#learnFeedback');question=r.session;
  if(r.status!=='correct'){keep(missShift(shift()));if(f){f.textContent=r.message;f.className='learnFeedback '+r.status;reveal(f);}return;}
  game.learn(l=>recordAttempt(l,'prices.add',r.attempt,game.day()));forward();
 }
 function change(c,a){
  wrong=0;const money=shiftMoney(tier(),a.level),worked=skillState(game.learning(),'change.make').workedExample;
  game.show(heading(a,c.name+' pays with '+game.money(c.paid))+list(c)+'<div><span>Total</span><b>'+game.money(c.total)+'</b></div></div>'+(worked?'<div class="dialogue worked"><b>Count up together:</b> start at '+game.money(c.total)+' and add money until you reach '+game.money(c.paid)+'. What you added is the change.</div>':'')+'<div class="changeSummary">Your change so far: <strong id="cafeGiven">'+game.money(0)+'</strong><div id="cafePieces" class="changeStatus">Count up from '+game.money(c.total)+' to '+game.money(c.paid)+'.</div></div><div class="changeChoices">'+money.map((d,i)=>'<button class="choice" onclick="cafeCounter.add('+i+')"><span class="moneyMark '+d.kind+'">'+d.label+'</span>'+d.name+'</button>').join('')+'</div><div id="cafeSay" class="learnFeedback" aria-live="polite"></div><div class="changeControls"><button onclick="cafeCounter.undo()">Undo last</button><button onclick="cafeCounter.clear()">Clear</button><button class="primary" onclick="cafeCounter.give()">Give change</button></div><div class="actions">'+pause+'</div>');stage('serve',{who:c.look,items:c.items});
 }
 const sum=()=>given.reduce((n,d)=>n+d.value,0);
 function tray(){const g=document.querySelector('#cafeGiven'),p=document.querySelector('#cafePieces'),c=customer(),count={};if(g)g.textContent=game.money(sum());given.forEach(d=>count[d.label]=(count[d.label]||0)+1);if(p)p.textContent=given.length?Object.entries(count).map(([l,n])=>n+' × '+l).join('  ·  ')+'  ·  that makes '+game.money(c.total+sum()):'Count up from '+game.money(c.total)+' to '+game.money(c.paid)+'.';}
 function add(i){if(!on('change'))return;const d=shiftMoney(tier(),active()?.level)[i];if(!d||given.length>=40)return;given.push(d);say('');tray();}
 function undo(){if(!on('change'))return;given.pop();say('');tray();}
 function clear(){if(!on('change'))return;given=[];say('');tray();}
 function give(){
  if(!on('change'))return;
  const c=customer(),left=c.change-sum();
  if(left){wrong++;miss(left>0?(wrong>1?'You need '+game.money(left)+' more to reach '+game.money(c.paid)+'.':'Not enough yet. Keep counting up to '+game.money(c.paid)+'.'):'That is too much. '+game.money(c.total)+' and your change should make '+game.money(c.paid)+'.');return;}
  attempt('change.make','Give change from '+game.money(c.paid)+' for '+game.money(c.total)+'.',wrong);
  showing=null;const careful=!active().misses,tip=shiftTip(careful,tier()),r=advanceShift(shift(),tier(),level());
  // Pay is saved together with the last customer, so closing the game here can neither lose it nor repeat it.
  let paid=null;if(r.receipt){const wage=shiftWage(tier()),tips=shiftTips(r.receipt,tier());paid={wage,tips,now:game.earn('Maple Cafe shift',wage,tips),receipt:r.receipt};}
  keep(r.state);game.cue('pickup');offer=paid?paid.tips+paid.now:0;finished=paid;
  game.show('<div class="label">Your shift</div><h2>'+(careful?'Perfect, start to finish':c.name+' is happy')+'</h2><div class="dialogue">“'+(careful?'Just right! Thank you so much.':'Thank you for taking your time with it.')+'”</div><div class="carNote" role="status"><b>+'+game.money(tip)+'</b> in the tip jar'+(careful?'':'. Careful orders earn '+game.money(shiftTip(true,tier())))+'</div><div class="actions"><button class="primary" onclick="cafeCounter.'+(paid?'end':'next')+'()">'+(paid?'Finish my shift':'Next customer')+'</button></div>');stage('serve',{who:c.look,holding:c.make});
 }
 let finished=null;
 function end(){
  const p=finished;if(!p){game.close();return;}finished=null;const later=p.now<p.wage,half=Math.floor(offer/200)*100||Math.floor(offer/50)*25;
  game.show('<div class="label">Maple Cafe · Shift done</div><h2>You looked after '+p.receipt.served+' customers</h2><div class="receipt"><div><span>Shift pay</span><b>'+game.money(p.wage)+'</b></div><div><span>Tips ('+p.receipt.neat+' careful)</span><b>'+game.money(p.tips)+'</b></div><div><span>In your wallet now</span><b>'+game.money(p.tips+p.now)+'</b></div></div>'+(later?'<p>Your shift pay comes with your next paycheck, on business day '+game.payday()+'. Tips are yours today.</p>':'')+'<div class="dialogue">“You were a real help today. What will you do with what you earned?”</div><div class="actions"><button class="primary" onclick="cafeCounter.save('+offer+')">Save it all for my goal</button>'+(half&&half<offer?'<button onclick="cafeCounter.save('+half+')">Save '+game.money(half)+'</button>':'')+'<button onclick="closeGamePanel()">Keep it in my wallet</button></div>');stage('order');
 }
 return {picture:foodPicture,shift:intro,start,next,pick,take,cook,ready(){if(on('make')&&made===3)forward();},answer,add,undo,clear,give,end,
  save(cents){const amount=Math.min(offer,cents);offer=0;if(amount>0)game.saveForGoal(amount);else game.close();},
  pause(){game.close();game.notify('Maya will watch the counter. Come back to finish your shift.');},
  // Views for the ordinary menu and ticket panels.
  face(kind){const here=kind==='bakery'?civicWorld.bakeryInside(player.position)&&globalThis.mapleBakery?.baker():civicWorld.cafeInside(player.position);if(here&&!data(player).seated)stage(kind);},ahead,
  shiftButton(){const a=active();return a?'<button class="primary" onclick="cafeCounter.next()">Back to my shift · customer '+(a.index+1)+'</button>':shiftDone(shift(),game.day())?'':'<button onclick="cafeCounter.shift()">Work a shift</button>';}};
}
