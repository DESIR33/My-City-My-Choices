// Working in the greenhouse: carry a tool to a bed and use it, read the soil meter, pull a blind, keep a notebook, run
// fair tests and bring in the harvest. Rules are in greenhouse-rules.js, the building in greenhouse-world.js. `game` is
// the same bridge the shops use; `shops` puts a harvest into a store the player owns.
import {CROPS,BEDS,TWINS,SEEDS,PRIZE,TEST_NIGHTS,ABOUT,ALL,cropOf,freshGreenhouse,ready,dead,height,feels,plant,clearBed,pour,feed,blind,night,morning,standPrice,packsOf,harvest,startTest,testResult,concludeTest,fact,discoveries} from './greenhouse-rules.js';
import {BED_AT,GREENHOUSE_FLOOR,TABLE,SITE,tools} from './greenhouse-world.js';
import {choiceQuestion} from './learning/question.js';
import {startQuestion,answerQuestion,questionHtml} from './learning/session.js';
import {recordAttempt,skillState} from './learning/mastery.js';
const TOOLS={can:{name:'Watering can',say:'Tap a bed to water it. One tap is one pour.'},food:{name:'Compost',say:'Tap a bed to give it one spoon of compost.'},seeds:{name:'Seeds',say:'Tap an empty bed to plant it.'},meter:{name:'Soil meter',say:'Tap a bed to measure how wet the soil is.'}};
// For each question of a test: what "more" and "less" mean in words.
const WORDS={water:['More water helped it grow','Less water helped it grow'],light:['More sun helped it grow','More shade helped it grow'],food:['More compost helped it grow','Less compost helped it grow']};
export function createGreenhouse(game){
 const {show,money,world,player,hands,shops}=game,g=()=>game.city().greenhouse||(game.city().greenhouse=freshGreenhouse()),keep=s=>{game.city().greenhouse=s;world.show(s);game.save();},say=(t,k)=>hands.say(t,k),name=id=>cropOf(id).name;
 let carry=null,home=null,question=null;
 const row=(a,b,cls='')=>'<div'+(cls?' class="'+cls+'"':'')+'><span>'+a+'</span><b>'+b+'</b></div>',note=m=>m?'<div class="carNote" role="status">'+m+'</div>':'',bedName=i=>'Bed '+(i+1)+(g().test&&TWINS.includes(i)?' · twin '+'AB'[i]:''),notebookButton='<button onclick="greenhouse.notebook()">Notebook</button>',done='<button class="primary" onclick="closeGamePanel()">Back to work</button>',plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
 const state=b=>dead(b)?'It has died.':ready(b)?'Ready to harvest!':b.health<.6?'It does not look well.':b.grown<.3?'Still small.':'Growing.';

 // The session.
 function ticket(){const q=g();hands.ticket('<b>'+(carry?'In your hand: '+TOOLS[carry].name:'Empty hands')+'</b>'+q.beds.map((b,i)=>b?'<div class="plot"><span>'+(i+1)+' · '+name(b.crop)+'</span><b>'+(dead(b)?'✕':ready(b)?'ready':Math.round(b.grown*100)+'%')+'</b></div>':'').join('')+(q.test?'<small>Fair test: '+name(q.test.crop)+', '+ABOUT[q.test.about].toLowerCase()+'</small>':''));}
 function take(id){if(carry===id){drop();return;}carry=id;world.table(id);hands.hold(tools[id](),{x:.26,y:-.36,z:.62,turn:.2});say(TOOLS[id].say);ticket();}
 function drop(){carry=null;world.table(null);hands.hold(null);say('');ticket();}
 function useBed(i){
  const q=g(),b=q.beds[i];
  if(carry==='seeds'){if(b)say('Something grows here already.','no');else if(q.test&&TWINS.includes(i))say('This bed belongs to your test.','no');else choose(i);return;}
  if(!b){if(carry)say('This bed is empty. Plant something first.','no');else choose(i);return;}
  if(carry==='can'){const n=pour(q,i);if(!n){say(dead(b)?'Water does not help it any more.':'The soil cannot take any more water.','no');return;}keep(n);game.cue('pour');say('The soil is '+feels(n.beds[i].water)+' now.','yes');ticket();return;}
  if(carry==='food'){const n=feed(q,i);if(!n){say(dead(b)?'Compost does not help it any more.':'Three spoons are the most you can give.','no');return;}keep(n);game.cue('save');say(plural(n.beds[i].food,'spoon')+' of compost in '+bedName(i).toLowerCase()+'.','yes');ticket();return;}
  if(carry==='meter'){say('The meter says '+b.water+' out of 10. The soil is '+feels(b.water)+'.','yes');return;}
  bed(i);
 }
 function pull(i){const n=blind(g(),i);if(!n){say('Nothing grows here yet.','no');return;}keep(n);say(n.beds[i].shade?'The blind is closed. This bed is in the shade.':'The blind is open. This bed gets full sun.','yes');}
 const targets=()=>[...BED_AT.map(([x,z],i)=>({id:'bed'+i,at:world.bedTarget(i),r:.5,tall:.5,plain:true,stand:[x,z<-38?-37.85:-35.1],label:carry?'Use':'Look',name:()=>{const b=g().beds[i];return bedName(i)+(b?' · '+name(b.crop)+(ready(b)&&!dead(b)?' · ready':''):' · empty');},use:()=>useBed(i)})),
  ...BED_AT.map(([x,z],i)=>({id:'cord'+i,at:world.cordTarget(i),r:.13,stand:[Math.min(37.3,x+.9),z<-38?-37.85:-35.1],label:'Pull',name:()=>(g().beds[i]?.shade?'Open':'Close')+' the blind of bed '+(i+1),use:()=>pull(i)})),
  ...Object.keys(TOOLS).map(id=>({id,at:[TABLE[id],TABLE.top+.1,TABLE.z],r:.17,tall:.25,stand:[TABLE[id],-33.3],label:carry===id?'Put back':'Take',name:()=>(carry===id?'Put back: ':'')+TOOLS[id].name,use:()=>take(id)}))];
 function guide(){const q=g();if(q.beds.every(b=>!b))return {id:carry==='seeds'?'bed3':'seeds',always:true};const i=q.beds.findIndex(b=>b&&(dead(b)||ready(b)));if(i>=0&&!carry)return {id:'bed'+i,after:3};const dry=q.beds.findIndex(b=>b&&!dead(b)&&!ready(b)&&b.water<2);if(dry>=0)return {id:carry==='can'?'bed'+dry:'can',after:4};return null;}
 function enter(){
  if(hands.active())return;game.close();home={at:player.position.toArray(),turn:player.rotation.y};carry=null;world.table(null);
  hands.begin({id:'greenhouse',pause:leave,undo:()=>carry&&drop(),floor:GREENHOUSE_FLOOR,start:{at:[SITE.inside.x,SITE.inside.z],yaw:Math.PI,pitch:-.3},targets,guide,update(){},end(){player.position.set(...home.at);player.rotation.y=home.turn;player.userData.character?.last?.set?.(home.at[0],home.at[2]);carry=null;world.table(null);home=null;}});
  hands.tools([{label:'Notebook',use:()=>notebook()},{label:'Leave',use:leave}]);ticket();const news=morning(g());say(g().beds.every(b=>!b)?'Six empty beds. Take the seeds from the table.':news.length?'Look: '+news[0]+'.':'Take a tool from the table, or look at a bed.');
 }
 function leave(){if(!hands.active())return;hands.end();game.close();}

 // A bed, and what the notebook has written down about it.
 const history=b=>b.log.length?'<table class="booksTable growTable"><thead><tr><th>Night</th><th>Water</th><th>Light</th><th>Compost</th><th>Height</th></tr></thead><tbody>'+b.log.map((e,i)=>'<tr><td>'+(i+1)+'</td><td>'+e.water+'</td><td>'+(e.shade?'shade':'sun')+'</td><td>'+e.food+'</td><td>'+e.cm+' cm</td></tr>').reverse().join('')+'</tbody></table>':'<p>The notebook is still empty. Plants grow at night, so come back tomorrow.</p>';
 const knows=id=>'<div class="receipt">'+Object.entries(ABOUT).map(([k,label])=>row(label,g().known[id]?.[k]?fact(id,k):'? Find out with a fair test')).join('')+'</div>';
 function bed(i,message=''){
  const q=g(),b=q.beds[i];if(!b)return;const c=cropOf(b.crop),sell=ready(b)&&!dead(b),own=sell&&c.shop&&shops.owns(c.shop);
  show('<div class="label">'+bedName(i)+'</div><h2>'+c.name+' · '+height(b)+' cm</h2>'+note(message)+'<p>'+state(b)+' The soil is '+feels(b.water)+', the plant is in the '+(b.shade?'shade':'sun')+' and has had '+plural(b.food,'spoon')+' of compost.</p>'+(sell?'<div class="choices">'+(own?'<button class="choice" onclick="greenhouse.gather('+i+',true)"><strong>Take them to '+shops.name(c.shop)+'</strong><small>'+plural(packsOf(b),'pack')+' you do not have to buy.</small></button>':'')+'<button class="choice" onclick="greenhouse.gather('+i+',false)"><strong>Sell them at the garden gate</strong><small>You get '+money(standPrice(b))+'.</small></button></div>':'')+'<h3>What you know about '+c.name.toLowerCase()+'</h3>'+knows(b.crop)+'<h3>Night by night</h3>'+history(b)+'<div class="actions">'+(sell?'':'<button onclick="greenhouse.clear('+i+')">'+(dead(b)?'Clear the bed':'Pull it out')+'</button>')+notebookButton+done+'</div>');
 }
 function choose(i){
  const poor=game.wallet()<SEEDS;show('<div class="label">'+bedName(i)+'</div><h2>What would you like to grow?</h2><p>A packet of seeds costs '+money(SEEDS)+'. Plants that get what they like are ready in five or six days.</p><div class="choices">'+CROPS.map(c=>'<button class="choice" '+(poor?'disabled':'')+' onclick="greenhouse.sow('+i+',\''+c.id+'\')"><strong>'+c.name+'</strong><small>'+(c.shop?'Good for '+shops.name(c.shop)+', or sell up to ':'Sell up to ')+money(c.worth)+'.</small></button>').join('')+'</div>'+(poor?'<p>You need '+money(SEEDS)+' for seeds.</p>':'')+'<div class="actions">'+done+'</div>');
 }
 function sow(i,id){const n=plant(g(),i,id);if(!n||game.wallet()<SEEDS)return;keep(n);game.pay(SEEDS,'Seeds for the greenhouse',name(id));game.cue('purchase');game.close();say(name(id)+' planted. Now find out what they like.','yes');if(hands.active())ticket();}
 function clear(i){const n=clearBed(g(),i);if(!n)return;keep(n);game.close();if(hands.active()){ticket();say('The bed is empty again.');}}
 function gather(i,shop){
  const r=harvest(g(),i);if(!r)return;const c=cropOf(r.bed.crop),own=shop&&c.shop&&shops.owns(c.shop);if(shop&&!own)return;keep(r.state);
  if(own){shops.stock(c.shop,c.supply,packsOf(r.bed));game.note('Greenhouse harvest',c.name,plural(packsOf(r.bed),'pack')+' went to '+shops.name(c.shop)+'.');}else game.gain(standPrice(r.bed),'Sold a harvest',c.name+' from the greenhouse');
  game.cue('purchase');game.close();say(own?c.name+' are on their way to '+shops.name(c.shop)+'.':'Sold for '+money(standPrice(r.bed))+'.','yes');if(hands.active())ticket();
 }

 // The notebook and fair tests.
 function notebook(message=''){
  const q=g(),free=TWINS.every(i=>!q.beds[i]);
  show('<div class="label">Your notebook · '+discoveries(q)+' of '+ALL+' discoveries</div><h2>What do plants like?</h2>'+note(message)+(q.test?'<button class="choice goalLine" onclick="greenhouse.test()"><strong>Your fair test: '+name(q.test.crop)+' and '+ABOUT[q.test.about].toLowerCase()+'</strong><small>Look at the results</small></button>':'<p>A <b>fair test</b> compares two plants. They are the same in everything but one thing. Then you know that this one thing made the difference.</p><button class="choice goalLine" '+(free&&game.wallet()>=SEEDS*2?'':'disabled')+' onclick="greenhouse.plan()"><strong>Start a fair test</strong><small>'+(!free?'Beds 1 and 2 have to be empty.':game.wallet()<SEEDS*2?'You need '+money(SEEDS*2)+' for seeds.':'Uses beds 1 and 2. Each new discovery wins '+money(PRIZE)+'.')+'</small></button>')+CROPS.map(c=>'<h3>'+c.name+'</h3>'+knows(c.id)).join('')+'<div class="actions">'+done+'</div>');
 }
 let wanted=null;
 function plan(id=null){
  if(id&&!cropOf(id))return;wanted=id;const q=g();show('<div class="label">A fair test</div><h2>'+(id?'What do you want to find out about '+name(id).toLowerCase()+'?':'Which plant do you want to test?')+'</h2><div class="choices">'+(id?Object.keys(ABOUT).map(k=>'<button class="choice" onclick="greenhouse.begin(\''+k+'\')"><strong>'+{water:'How much water?',light:'Sun or shade?',food:'How much compost?'}[k]+'</strong><small>'+(q.known[id]?.[k]?'You know this already. Test it again?':'Not discovered yet')+'</small></button>').join(''):CROPS.map(c=>'<button class="choice" onclick="greenhouse.plan(\''+c.id+'\')"><strong>'+c.name+'</strong><small>'+Object.keys(q.known[c.id]||{}).length+' of 3 discovered</small></button>').join(''))+'</div><div class="actions">'+notebookButton+'</div>');
 }
 const HOW={water:'Give one twin much more water than the other, every day.',light:'Close the blind of one twin and leave the other in the sun.',food:'Give one twin two or three spoons of compost and the other none.'};
 function begin(about){
  const n=wanted&&game.wallet()>=SEEDS*2&&startTest(g(),wanted,about);if(!n)return;keep(n);game.pay(SEEDS*2,'Seeds for a fair test',name(wanted));game.cue('purchase');
  show('<div class="label">A fair test · '+name(wanted)+'</div><h2>Two twins, one difference</h2><p>Beds 1 and 2 now have the same plants, the same soil and the same start.</p><ol><li><b>'+HOW[about]+'</b></li><li><b>Keep everything else the same</b> in both beds.</li><li><b>Wait '+TEST_NIGHTS+' nights,</b> then compare them in your notebook.</li></ol><div class="actions">'+done+'</div>');if(hands.active())ticket();
 }
 const TELL={water:i=>mean(i,e=>e.water)+' of 10',light:i=>mean(i,e=>e.shade?0:1)>=.5?'sun':'shade',food:i=>plural(mean(i,e=>e.food),'spoon')},mean=(i,f)=>{const l=g().beds[i].log;return Math.round(l.reduce((n,e)=>n+f(e),0)/Math.max(1,l.length)*10)/10;};
 function bars(cm){const top=Math.max(...cm,1);return '<div class="twins" role="img" aria-label="Twin A is '+cm[0]+' centimeters tall, twin B is '+cm[1]+' centimeters tall">'+cm.map((v,i)=>'<div><i style="height:'+Math.max(4,Math.round(v/top*90))+'px"></i><b>'+v+' cm</b><span>Twin '+'AB'[i]+'</span></div>').join('')+'</div>';}
 function test(message=''){
  const q=g(),t=q.test,r=testResult(q);if(!t||!r){notebook();return;}const about=ABOUT[t.about].toLowerCase(),given='<table class="booksTable growTable"><thead><tr><th>Every night</th><th>Twin A</th><th>Twin B</th></tr></thead><tbody>'+Object.keys(ABOUT).map(k=>'<tr><td>'+ABOUT[k]+'</td>'+TWINS.map(i=>'<td>'+TELL[k](i)+'</td>').join('')+'</tr>').join('')+'</tbody></table>',again='<button onclick="greenhouse.stop()">Stop this test</button>';
  const head='<div class="label">Fair test · '+name(t.crop)+' and '+about+'</div>';
  if(r.state==='wait'){show(head+'<h2>'+(r.nights?plural(TEST_NIGHTS-r.nights,'more night'):'Give them time')+'</h2>'+note(message)+'<p>'+HOW[t.about]+' Keep everything else the same. After '+TEST_NIGHTS+' nights you can compare them.</p><div class="actions">'+again+done+'</div>');return;}
  const text={unfair:['Was this test fair?','You wanted to test '+about+', but '+(r.others||[]).map(k=>ABOUT[k].toLowerCase()).join(' and ')+' was different too. Nobody can tell which of them made the difference. Make both beds equal again and wait, or start a new test.'],same:['No difference yet','Both twins got almost the same '+about+'. To find something out, you have to change it. '+HOW[t.about]],close:['Almost the same height','Both twins grew about the same, even though the '+about+' was different. Try a bigger difference.']}[r.state];
  if(text){show(head+'<h2>'+text[0]+'</h2>'+note(message)+bars(r.cm)+given+'<div class="dialogue">'+text[1]+'</div><div class="actions">'+again+done+'</div>');return;}
  const tier=game.tier(),s=skillState(game.learning(),'science.test'),w=WORDS[t.about];question=startQuestion(choiceQuestion({skill:'science.test',level:s.level,prompt:'Only the '+about+' was different. What does your test show?',correct:w[r.more?0:1],choices:[...w,'It made no difference'],hints:['Look for the taller twin first.','Twin '+(r.gap>0?'A':'B')+' is taller. Did it have more or less '+(t.about==='light'?'sun':about)+' than the other one?']}),{tier,seed:'test:'+q.tests+game.day(),now:performance.now()});
  show(head+'<h2>Your results are in</h2>'+note(message)+bars(r.cm)+given+questionHtml(question,'greenhouse.answer')+'<div class="actions">'+done+'</div>');
 }
 function answer(v){
  if(!question||question.done)return;const a=answerQuestion(question,v,performance.now()),f=document.querySelector('#learnFeedback');question=a.session;if(a.status!=='correct'){if(f){f.textContent=a.message;f.className='learnFeedback '+a.status;}return;}
  const t=g().test,r=testResult(g()),c=t&&concludeTest(g(),r.more);if(!c)return;question=null;game.learn(l=>recordAttempt(l,'science.test',a.attempt,game.day()));keep(c.state);if(c.first)game.gain(PRIZE,'Science prize',name(t.crop)+' and '+ABOUT[t.about].toLowerCase());else game.note('Repeated a test',name(t.crop),'The result was the same.');game.cue('save');
  show('<div class="label">'+(c.first?'A new discovery':'Tested again')+'</div><h2>'+(c.first?'You found it out yourself!':'The same result. That makes it even surer.')+'</h2><div class="dialogue">'+cropOf(t.crop).why[t.about]+'</div><div class="receipt">'+row('The gardener’s book says',fact(t.crop,t.about))+(c.first?row('Science prize',money(PRIZE),'gain'):'')+row('Discoveries',discoveries(c.state)+' of '+ALL)+'</div><p>The twins stay in their beds. Give them what they like and harvest them.</p><div class="actions">'+notebookButton+done+'</div>');if(hands.active())ticket();
 }
 function stop(){const q=g();if(!q.test)return;keep({...q,test:null});notebook('The test is over. The plants stay, and you can use them as usual.');if(hands.active())ticket();}
 // Every night, with or without a visit.
 function pass(){const q=game.city().greenhouse;if(!q||q.beds.every(b=>!b))return '';const n=night(q);game.city().greenhouse=n;world.show(n);const list=morning(n);return list.length?'In the greenhouse '+list.slice(0,3).join(', ')+'.':'';}
 world.show(g());
 return {enter,leave,bed:i=>bed(i),sow,clear,gather,notebook:()=>notebook(),plan,begin,test:()=>test(),answer,stop,night:pass,sync:()=>world.show(g()),used:()=>!!game.city().greenhouse?.beds.some(Boolean),near:p=>world.near(p),state:g};
}
