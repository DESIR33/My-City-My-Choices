// "Dance with Clara" at Maple Hall: she shows a pattern, the player carries it on, and both of them dance it.
// Rules in party-dance.js, the moves in dance-moves.js. No clock, no score, and nothing is saved or paid.
import {MOVES,DANCE_ROUNDS,danceRound,danceHint,moveOf,FINALE} from './party-dance.js';
export function createDanceFloor({hall,player,show,modal,tier,day,name,wait=()=>0,cue=()=>{}}){
 let stage=null,round=0,puzzle=null,given=[],misses=0,played=0,finale=false,lit=-1;
 const $=s=>document.querySelector(s),token=(id,cls='')=>'<span class="danceStep '+cls+'" title="'+moveOf(id).name+'">'+moveOf(id).sign+'</span>';
 // Called every frame while the panel is open. Further back for the last dance, so everyone is in the picture.
 function view(aspect){
  const tall=aspect<.9,left=puzzle&&!puzzle.over&&!given.length&&stage?.dancing||0,now=left?puzzle.shown.length-left:-1;
  if(now!==lit){lit=now;document.querySelectorAll('#danceRow .danceStep').forEach((s,i)=>s.classList.toggle('now',i===now));}
  return {position:[hall.center.x,finale?1.8:1.62,hall.center.z+(finale?5.5:tall?4.55:4.1)],target:[hall.center.x,finale?(tall?.1:.55):tall?.02:.36,hall.center.z+.3],fov:tall?58:46,focus:finale?5.2:tall?4.2:3.8};
 }
 function begin(){
  round=0;show('<div class="label">On the dance floor</div><h2 id="danceTitle"></h2><div class="dialogue" id="danceLine"></div><div class="danceRow" id="danceRow"></div><div class="learnFeedback" id="danceSay" role="status" aria-live="polite"></div><div class="danceMoves" id="danceMoves"></div><div class="actions" id="danceActions"></div>');
  stage=hall.dance(player);window.partyTalk={live:false,view,end(){stage?.end();stage=null;}};modal.classList.add('party-talk','at-counter');next();
 }
 function next(){
  puzzle=danceRound({tier:tier(),round,seed:day()*7+played});given=[];misses=0;finale=false;stage?.clear();
  stage?.host(puzzle.shown,wait());$('#danceTitle').textContent='Dance '+(round+1)+' of '+DANCE_ROUNDS;
  $('#danceLine').textContent=puzzle.count?'“This one goes on and on. Which move is number '+puzzle.count+'?”':round?'“A new one! Watch my steps, then carry on.”':'“Dance with me, '+name()+'! Watch my steps, then carry on.”';
  $('#danceMoves').innerHTML=MOVES.map(m=>'<button class="danceMove" data-move="'+m.id+'" onclick="danceFloor.step(\''+m.id+'\')"><b>'+m.sign+'</b>'+m.name+'</button>').join('');
  $('#danceActions').innerHTML='<button onclick="danceFloor.again()">Show me again</button><button onclick="closeGamePanel()">Stop dancing</button>';say('');row();
 }
 const say=t=>{const f=$('#danceSay');f.textContent=t;f.className='learnFeedback';if(t)f.scrollIntoView?.({block:'nearest'});};
 function row(){const r=puzzle;$('#danceRow').innerHTML=r.shown.map(m=>token(m)).join('')+(r.count?'<span class="danceStep open">…</span><span class="danceStep open'+(given.length?' done':'')+'"><small>'+r.count+'</small>'+(given.length?moveOf(given[0]).sign:'?')+'</span>':r.answer.map((m,i)=>i<given.length?token(m,'done'):'<span class="danceStep open">?</span>').join(''));}
 function step(id){
  if(!puzzle||given.length>=puzzle.answer.length||!moveOf(id))return;
  if(id!==puzzle.answer[given.length]){misses++;say(danceHint(puzzle,misses));return;}
  given.push(id);stage?.both(id,wait());row();if(given.length<puzzle.answer.length){say(misses?'That’s it. What comes next?':'');return;}
  cue();puzzle={...puzzle,over:true};round++;
  if(round<DANCE_ROUNDS){say(misses?'You worked it out!':'Perfect! You found the pattern.');$('#danceMoves').innerHTML='';$('#danceActions').innerHTML='<button onclick="closeGamePanel()">Stop dancing</button><button class="primary" onclick="danceFloor.next()">Next dance</button>';return;}
  played++;finale=true;$('#danceRow').innerHTML='';stage?.everyone(FINALE,wait());$('#danceTitle').textContent='Everybody dance!';$('#danceLine').textContent='“You lead and we’ll follow. What a dancer!”';say('');$('#danceMoves').innerHTML='';
  $('#danceActions').innerHTML='<button onclick="danceFloor.begin()">Dance again</button><button class="primary" onclick="closeGamePanel()">Back to the party</button>';
 }
 return {begin,step,next(){if(puzzle?.over&&round<DANCE_ROUNDS)next();},again(){if(!puzzle||puzzle.over)return;stage?.clear();stage?.host(puzzle.shown,wait());}};
}
