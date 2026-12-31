import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
const {MOVES,DANCE_ROUNDS,danceRound,danceHint,FINALE}=await import('../assets/party-dance.js'),{createDancer,together,MOVE_SECONDS}=await import('../assets/dance-moves.js');

test('Every pattern repeats, has one right answer and gets harder with age',()=>{
 for(const tier of ['sprout','builder','planner']){let counts=0;for(let seed=0;seed<200;seed++)for(let round=0;round<DANCE_ROUNDS;round++){
  const r=danceRound({tier,round,seed}),n=r.unit.length;assert.deepEqual(r.shown,[...r.unit,...r.unit],'seen twice before anything is asked');assert.ok(new Set(r.unit).size>1);
  assert.ok(![...Array(n-1)].some((_,k)=>n%(k+1)===0&&r.unit.every((m,i)=>m===r.unit[i%(k+1)])),'the unit is the shortest one');
  if(r.count){counts++;assert.ok(r.count>r.shown.length);assert.deepEqual(r.answer,[r.unit[(r.count-1)%n]]);}else r.answer.forEach((m,i)=>assert.equal(m,r.unit[i%n]));
  for(const id of [...r.unit,...r.answer])assert.ok(MOVES.some(m=>m.id===id));for(const k of [1,2,3])assert.ok(danceHint(r,k).length>10);
 }assert.equal(counts,{sprout:0,builder:200,planner:400}[tier]);}
 assert.deepEqual(danceRound({tier:'builder',round:1,seed:5}),danceRound({tier:'builder',round:1,seed:5}));assert.ok(new Set(Array.from({length:12},(_,seed)=>danceRound({round:1,seed}).unit.join())).size>4);
 const r=danceRound({tier:'planner',round:2,seed:3});assert.match(danceHint(r,2),new RegExp('Move '+Math.floor((r.count-1)/5)*5+' '));
});

function body(scale=1){
 const actor=new THREE.Group(),visual=new THREE.Group(),bone=(name,parent,x,y,z=0)=>{const b=new THREE.Bone();b.name='Bip01 '+name;b.position.set(x,y,z);parent.add(b);return b;};actor.add(visual);actor.scale.setScalar(scale);
 const pelvis=bone('Pelvis',visual,0,.86),spine=bone('Spine1',pelvis,0,.2);for(const [s,x] of [['L',1],['R',-1]]){const thigh=bone(s+' Thigh',pelvis,x*.09,0),calf=bone(s+' Calf',thigh,0,-.4,.01),foot=bone(s+' Foot',calf,0,-.39,-.01);bone(s+' Toe0',foot,0,-.06,.12);const arm=bone(s+' UpperArm',spine,x*.16,.25),fore=bone(s+' Forearm',arm,0,-.25);bone(s+' Hand',fore,0,-.22);}
 actor.position.set(2600,.1,60);return {actor,visual,dancer:null};
}
const where=(o,name)=>{let f;o.actor.traverse(b=>{if(b.name.endsWith(name))f=b;});return f.getWorldPosition(new THREE.Vector3());};

test('Feet stay down unless they step, legs never stretch and every move ends where it began',()=>{
 for(const scale of [1,.8]){const o=body(scale),d=o.dancer=createDancer(o.actor,{source:o.visual,visual:o.visual}),frame=()=>{d.release();o.visual.position.y=0;o.actor.updateMatrixWorld(true);d.pose(1/60);};
  for(let i=0;i<60;i++)frame();const rest=['L Foot','R Foot','L Calf'].map(n=>where(o,n)),long=rest[0].distanceTo(rest[2]);
  for(const {id} of MOVES){d.add(id);let far=0,last=null,slide=0,top=0;for(let i=0;i<MOVE_SECONDS*60+3;i++){frame();const p=['L Foot','R Foot'].map(n=>where(o,n));
    assert.ok(Math.abs(where(o,'L Foot').distanceTo(where(o,'L Calf'))-long)<1e-6);if(last&&id!=='twirl')p.forEach((q,k)=>{if(q.y<rest[k].y+.004&&last[k].y<rest[k].y+.004)slide=Math.max(slide,Math.hypot(q.x-last[k].x,q.z-last[k].z));});
    p.forEach((q,k)=>{assert.ok(q.y>rest[k].y-.012,'above the floor');top=Math.max(top,q.y-rest[k].y);});far=Math.max(far,Math.hypot(o.actor.position.x-2600,o.actor.position.z-60));last=p;}
   assert.ok(slide<.012,id+' slides '+slide);assert.ok(top>.02,id+' lifts a foot');assert.ok(far<.2);assert.ok(!d.busy);['L Foot','R Foot'].forEach((n,k)=>assert.ok(where(o,n).distanceTo(rest[k])<.02,id));assert.ok(Math.abs(o.actor.position.x-2600)<1e-6);assert.equal(o.actor.rotation.y,0);}
  d.add('right');for(let i=0;i<35;i++)frame();assert.ok(o.actor.position.x>2600.1,'right is the viewer\'s right');}
});

test('Moves queue up, can wait for the beat, and a body without the right bones is left alone',()=>{
 const o=body(),d=createDancer(o.actor,{source:o.visual,visual:o.visual}),go=s=>{for(let i=0;i<Math.round(s*60);i++){d.release();o.visual.position.y=0;d.pose(1/60);}};d.add([...FINALE],.2);go(.1);assert.equal(d.current,null);go(.2);assert.equal(d.current,FINALE[0]);go(MOVE_SECONDS);assert.equal(d.current,FINALE[1]);go(MOVE_SECONDS*FINALE.length);assert.ok(!d.busy);
 assert.equal(createDancer(new THREE.Group(),{source:new THREE.Group(),visual:new THREE.Group()}),null);
});

test('Dancers who join in start together with those still finishing a step',()=>{
 const one=body(),two=body(),make=o=>createDancer(o.actor,{source:o.visual,visual:o.visual}),a=make(one),b=make(two),both=n=>{for(let i=0;i<n;i++)for(const [o,d] of [[one,a],[two,b]]){d.release();o.visual.position.y=0;d.pose(1/60);}};
 a.add('dip');both(20);together([a,b],FINALE,.1);both(40);assert.equal(b.current,null);both(20);for(let i=0;i<8;i++){assert.equal(a.current,b.current);assert.ok(Math.abs(a.remaining-b.remaining)<.02);both(60);}
});

test('The panel: patterns are carried on by tapping, mistakes only bring a hint, and everyone goes back to their place',async()=>{
 const fields={},calls=[];globalThis.window=globalThis;globalThis.document={querySelector:s=>fields[s]??={textContent:'',innerHTML:'',className:''},querySelectorAll:()=>[]};
 const {createDanceFloor}=await import('../assets/dance-floor.js');let stage,ended=0;
 for(const tier of ['sprout','builder','planner']){
  const hall={center:{x:0,z:0},dance:()=>stage={dancing:0,clear(){},host:m=>calls.push(['host',m.length]),both:m=>calls.push(['both',m]),everyone:m=>calls.push(['all',m.length]),end:()=>ended++}};calls.length=0;
  const floor=createDanceFloor({hall,player:{},show(){},modal:{classList:{add(){}}},tier:()=>tier,day:()=>4,name:()=>'Ana'});floor.begin();
  for(let round=0;round<DANCE_ROUNDS;round++){const r=danceRound({tier,round,seed:28}),before=calls.length;assert.deepEqual(calls.at(-1),['host',r.shown.length]);floor.next();floor.step('jump');
   floor.step(MOVES.find(m=>m.id!==r.answer[0]).id);assert.equal(calls.length,before,'a mistake is not danced');assert.equal(fields['#danceSay'].textContent,danceHint(r,1));
   for(const m of r.answer)floor.step(m);assert.equal(calls.filter(c=>c[0]==='both').length>0,true);const n=calls.length;floor.step(r.answer[0]);floor.again();assert.equal(calls.length,n,'nothing more after the pattern is done');floor.next();}
  assert.deepEqual(calls.at(-1),['all',FINALE.length]);for(const aspect of [1.78,.54])assert.ok(globalThis.partyTalk.view(aspect).position.every(Number.isFinite));globalThis.partyTalk.end();globalThis.partyTalk.end();
 }
 assert.equal(ended,3);
});

test('Someone still waiting to talk comes before the dance floor',async()=>{
 const {readFileSync}=await import('node:fs'),html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/add\("partyDance",[^;]*met:true/);assert.match(html,/Number\(!!a\.met\)-Number\(!!b\.met\)/);
});
