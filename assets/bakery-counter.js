// A baking shift behind the counter of Maple Bakery: scale the card, measure into the jug, time the oven, get paid.
// Rules in bake-shift.js. `game` is the same bridge to the wallet, learning record and panels that cafe-counter.js uses.
import {BATCHES,BAKE_STEPS,CARD_FOR,JUG,bakeBatch,measureHint,startBake,advanceBake,missBake,bakeDone} from './bake-shift.js';
import {shiftWage,shiftTip,shiftTips} from './cafe-shift.js';
import {foodPicture} from './cafe-counter.js';
import {orderModel} from './cafe-food.js';
import {cupText} from './learning/generators/kitchen.js';
import {numberQuestion} from './learning/question.js';
import {formatValue} from './learning/format.js';
import {startQuestion,answerQuestion,questionHtml} from './learning/session.js';
import {skillState,recordAttempt,levelFor} from './learning/mastery.js';
const SKILL='fractions.measure',STOOL=.28,BOARD={x:-38,y:1.372,z:-96.45},SPOT={x:-38,z:-98.12},HELPER={x:-39.05,z:-98.3};
const WIDE={from:[-37.35,1.95,-93.75],to:[-38.25,.7,-97.4],fov:44,focus:3.9},TALL={from:[-37.35,2.1,-93.5],to:[-38.2,-.12,-97.3],fov:56,focus:4};
export function createBakeryCounter(game){
 const {player,characters,civicWorld,modal}=game,data=a=>a.userData.character,props=[],$=s=>document.querySelector(s);
 let given=[],part=0,wrong=0,missed=0,question=null,offer=0,finished=null,showing=null;
 const tier=()=>game.tier(),shift=()=>game.city().bakeryShift,active=()=>shift()?.active,level=()=>levelFor(game.learning(),SKILL),batch=()=>{const a=active();return bakeBatch({day:a.day,index:a.index,tier:tier(),level:a.level});};
 const keep=state=>{game.city().bakeryShift=state;game.save();},on=step=>{const a=active();return !!a&&showing===a.index+':'+step&&BAKE_STEPS[a.step]===step;};
 const reveal=f=>f.scrollIntoView?.({block:'nearest'}),say=t=>{const f=$('#cafeSay');if(f){f.textContent=t;if(t)reveal(f);}},sum=()=>given.reduce((n,c)=>n+c.value,0);

 // The player works on the step stool with the baker beside them. Everyone goes back when the panel closes.
 function put(actor,x,z,heading){actor.position.x=x;actor.position.z=z;actor.rotation.y=heading;data(actor).last?.set?.(x,z);}
 function stage(what=null,count=6){
  const baker=globalThis.mapleBakery?.baker();if(!baker)return;const was={x:player.position.x,y:player.position.y,z:player.position.z,turn:player.rotation.y,look:data(player).lookAt,bx:baker.position.x,bz:baker.position.z,bt:baker.rotation.y,bl:data(baker).lookAt},eyes=(a,y)=>player.position.clone().set(a.position.x,a.position.y+y,a.position.z);
  put(player,SPOT.x,SPOT.z,0);player.position.y=was.y+STOOL;data(player).stool=STOOL;put(baker,HELPER.x,HELPER.z,.35);data(baker).lookAt=eyes(player,1.12);data(player).lookAt=player.position.clone().set(BOARD.x,BOARD.y+.15,BOARD.z+.6);characters.setActivity(player,what==='bowl'?'brew':'idle');
  const add=(id,x,z)=>{const o=orderModel(id);o.position.set(x,BOARD.y+o.userData.foot,z);game.root.add(o);props.push(o);};
  if(what==='bowl')add('bowl',BOARD.x,BOARD.z);else if(what)for(let i=0;i<Math.min(6,count);i++)add(what,BOARD.x+(i%3-1)*.2,BOARD.z+(i<3?-.09:.1));
  window.partyTalk={live:false,view(aspect){const v=aspect<.9?TALL:WIDE;return {position:v.from,target:v.to,fov:v.fov,focus:v.focus};},
   end(){while(props.length)props.pop().removeFromParent();put(player,was.x,was.z,was.turn);player.position.y=was.y;data(player).stool=0;data(player).lookAt=was.look;characters.setActivity(player,'idle');put(baker,was.bx,was.bz,was.bt);data(baker).lookAt=was.bl;}};
  modal.classList.add('party-talk','at-counter');
 }
 const pause='<button onclick="bakeryCounter.pause()">Take a break</button>',heading=title=>'<div class="label">Your baking shift · Batch '+(active().index+1)+' of '+BATCHES+'</div><h2>'+title+'</h2>';
 function intro(){
  const day=game.day();if(active()){next();return;}if(bakeDone(shift(),day)){game.notify('You baked your batches today. The oven is yours again next business day.');return;}
  game.show('<div class="label">Maple Bakery · Help wanted</div><h2>Bake the morning batches</h2><div class="dialogue">“Good to see you, '+game.name()+'! I need '+BATCHES+' batches. Measure carefully and watch the clock, and they will be perfect.”</div><div class="receipt"><div><span>Shift pay</span><b>'+game.money(shiftWage(tier()))+'</b></div><div><span>Bonus for each careful batch</span><b>'+game.money(shiftTip(true,tier()))+'</b></div></div><div class="actions"><button class="primary" onclick="bakeryCounter.start()">Tie on the apron</button><button onclick="closeGamePanel()">Not today</button></div>');stage('bowl');
 }
 function start(){const r=startBake(shift(),{day:game.day(),level:level()});if(!r.ok){game.notify(r.reason);game.close();return;}keep(r.state);next();}
 function next(){
  const a=active();if(!a||!civicWorld.bakeryInside(player.position))return;part=0;missed=0;question=null;const step=BAKE_STEPS[a.step]||'measure';showing=a.index+':'+step;step==='oven'?oven():measure();
 }
 function measure(){
  const b=batch(),p=b.parts[part],same=b.times===1,worked=part===0&&!same&&skillState(game.learning(),SKILL).workedExample;given=[];wrong=0;
  game.show(heading('Make '+b.count+' '+b.name)+'<div class="bakeDesk"><div class="bakeCard">'+foodPicture(b.make)+'<table><caption>The card is for <b>'+CARD_FOR+'</b>'+(same?'':'. We need <b>'+b.count+'</b>')+'</caption><tbody>'+b.parts.map((q,i)=>'<tr class="'+(i===part?'now':i<part?'done':'')+'"><th scope="row">'+q.id[0].toUpperCase()+q.id.slice(1)+'</th><td>'+cupText(q.card)+'</td><td>'+(i<part?'✓ '+cupText(q.need):'')+'</td></tr>').join('')+'</tbody></table></div>'+
   '<div class="jugRow"><div class="jug" aria-hidden="true"><i id="jugFill"></i>'+[1,2,3,4].map(n=>'<span style="bottom:'+n*12/JUG*100+'%">'+n+'</span>').join('')+'</div><div><div class="jugText">How much <b>'+p.id+'</b> goes in?</div><div>In the jug: <strong id="jugTotal"></strong></div><div id="jugScoops" class="changeStatus"></div><div class="jugTools"><button onclick="bakeryCounter.undo()">Undo</button><button onclick="bakeryCounter.empty()">Empty</button></div></div></div></div>'+
   (worked?'<div class="dialogue worked"><b>Together:</b> for 1 cup on the card, '+b.count+' needs '+cupText(12*b.times)+'. Do the same with each amount.</div>':'')+
   '<div class="cupChoices">'+b.tools.map((c,i)=>'<button class="choice" onclick="bakeryCounter.scoop('+i+')"><span class="cupPie" style="--part:'+c.value/12*360+'deg"></span>'+c.name+'</button>').join('')+'</div><div id="cafeSay" class="learnFeedback" aria-live="polite"></div><div class="actions">'+pause+'<button class="primary" onclick="bakeryCounter.pour()">Pour it in</button></div>');stage('bowl');jug();
 }
 function jug(){const v=sum(),fill=$('#jugFill'),total=$('#jugTotal'),list=$('#jugScoops'),count={};for(const c of given)count[c.name]=(count[c.name]||0)+1;if(fill?.style)fill.style.height=Math.min(100,v/JUG*100)+'%';if(total)total.textContent=v?cupText(v):'empty';if(list)list.textContent=Object.entries(count).map(([n,k])=>k+' × '+n).join('  ·  ')||'Tap a cup to add a scoop.';}
 function scoop(i){if(!on('measure'))return;const c=batch().tools[i];if(!c)return;if(sum()+c.value>JUG){say('The jug is full. Pour it in or take some out.');return;}given.push(c);say('');jug();}
 function undo(){if(!on('measure'))return;given.pop();say('');jug();}
 function empty(){if(!on('measure'))return;given=[];say('');jug();}
 function pour(){
  if(!on('measure'))return;const b=batch(),p=b.parts[part],v=sum();if(!v){say('Tap a cup to add a scoop first.');return;}
  if(v!==p.need){wrong++;missed++;keep(missBake(shift()));say(measureHint(b,p,v,wrong));return;}
  if(++part<b.parts.length){measure();return;}
  const first=b.parts[0];game.learn(l=>recordAttempt(l,SKILL,{correct:true,firstTry:!missed,hints:Math.min(3,missed),seconds:0,missed:missed?'The card for '+CARD_FOR+' says '+cupText(first.card)+' of '+first.id+'. Make '+b.count+'.':undefined},game.day()));
  keep(advanceBake(shift(),level()).state);next();
 }
 function oven(){
  const a=active(),b=batch(),{start,bake,trays,out}=b.oven,s=skillState(game.learning(),'time.order'),at=formatValue(start,'time');
  question=startQuestion(numberQuestion({skill:'time.order',level:s.level,prompt:trays>1?'The oven holds one tray and you have '+trays+'. The first goes in at '+at+'. Each tray bakes for '+bake+' minutes, one right after the other. When is the last one done?':'The '+b.name+' go in at '+at+' and bake for '+bake+' minutes. When do they come out?',answer:out,format:'time',distractors:trays>1?[start+bake,out+bake,out-5]:[start+60,out+10,out-10],hints:[trays>1?'Find the time for both trays first.':'Count on from '+at+'.',trays>1?trays+' × '+bake+' minutes is '+trays*bake+' minutes. Count on from '+at+'.':start%60+bake>60?(60-start%60)+' minutes take you to '+formatValue(start+60-start%60,'time')+'. Then '+(start%60+bake-60)+' more.':'Count on in fives: '+bake/5+' of them.']}),{tier:tier(),seed:'bake:'+a.day+':'+a.index,now:performance.now(),workedExample:s.workedExample});
  game.show(heading('Into the oven')+questionHtml(question,'bakeryCounter.answer')+'<div class="actions">'+pause+'</div>');stage('bowl');
 }
 function answer(response){
  if(!on('oven')||!question||question.done)return;const r=answerQuestion(question,response,performance.now()),f=$('#learnFeedback');question=r.session;
  if(r.status!=='correct'){keep(missBake(shift()));if(f){f.textContent=r.message;f.className='learnFeedback '+r.status;reveal(f);}return;}
  game.learn(l=>recordAttempt(l,'time.order',r.attempt,game.day()));
  showing=null;const b=batch(),careful=!active().misses,bonus=shiftTip(careful,tier()),done=advanceBake(shift(),level());
  // Pay is saved together with the last batch, so closing the game here can neither lose it nor repeat it.
  let paid=null;if(done.receipt){const wage=shiftWage(tier()),tips=shiftTips(done.receipt,tier());paid={wage,tips,now:game.earn('Maple Bakery shift',wage,tips),receipt:done.receipt};}
  keep(done.state);game.cue('pickup');offer=paid?paid.tips+paid.now:0;finished=paid;
  game.show('<div class="label">Your baking shift</div><h2>'+b.count+' '+b.name+', fresh from the oven</h2><div class="dialogue">“'+(careful?'Golden all over. You measured every one just right!':'They smell wonderful. Checking and fixing is how bakers learn.')+'”</div><div class="carNote" role="status"><b>+'+game.money(bonus)+'</b> batch bonus'+(careful?'':'. Careful batches earn '+game.money(shiftTip(true,tier())))+'</div><div class="actions"><button class="primary" onclick="bakeryCounter.'+(paid?'end':'next')+'()">'+(paid?'Finish my shift':'Next batch')+'</button></div>');stage(b.make,b.count);
 }
 function end(){
  const p=finished;if(!p){game.close();return;}finished=null;const later=p.now<p.wage,half=Math.floor(offer/200)*100||Math.floor(offer/50)*25;
  game.show('<div class="label">Maple Bakery · Shift done</div><h2>The shelves are full</h2><div class="receipt"><div><span>Shift pay</span><b>'+game.money(p.wage)+'</b></div><div><span>Batch bonus ('+p.receipt.neat+' careful)</span><b>'+game.money(p.tips)+'</b></div><div><span>In your wallet now</span><b>'+game.money(p.tips+p.now)+'</b></div></div>'+(later?'<p>Your shift pay comes with your next paycheck, on business day '+game.payday()+'. The bonus is yours today.</p>':'')+'<div class="dialogue">“That was proper baking. What will you do with what you earned?”</div><div class="actions"><button class="primary" onclick="bakeryCounter.save('+offer+')">Save it all for my goal</button>'+(half&&half<offer?'<button onclick="bakeryCounter.save('+half+')">Save '+game.money(half)+'</button>':'')+'<button onclick="closeGamePanel()">Keep it in my wallet</button></div>');stage('muffin');
 }
 return {shift:intro,start,next,scoop,undo,empty,pour,answer,end,
  save(cents){const amount=Math.min(offer,cents);offer=0;if(amount>0)game.saveForGoal(amount);else game.close();},
  pause(){game.close();game.notify('The baker will mind your batch. Come back to finish your shift.');},
  shiftButton(){const a=active();return a?'<button class="primary" onclick="bakeryCounter.next()">Back to my shift · batch '+(a.index+1)+'</button>':bakeDone(shift(),game.day())?'':'<button onclick="bakeryCounter.shift()">Work a baking shift</button>';}};
}
