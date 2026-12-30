import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCharacterSystem} from '../assets/characters.js';
import {MODELS} from '../assets/character-roster.js';
import {CROWD_LIMITS} from '../assets/crowd-life.js';
import {worldWalkable} from '../assets/world-rules.js';
import {PARTY_TALKS} from '../assets/party-quest.js';
import {PARTY_HALL,partyGuests,createPartyHall} from '../assets/party-hall.js';
import {createTownFigures} from '../assets/town-figures.js';

globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>({width:1})})})};
const make=(mobile=false)=>{const scene=new THREE.Scene(),groundSurfaces=[],characters=createCharacterSystem(scene,{onError:()=>{},baseURL:'file:///nowhere/',detailRadius:100,detailConcurrency:1,crowdLimit:CROWD_LIMITS[mobile?'mobile':'desktop']});return {scene,groundSurfaces,characters,hall:createPartyHall({scene,characters,groundSurfaces,mobile})};};
const phone=['f02','m03','f04','m04','m08','fc02','fp02','f15'];

test('A modest guest list with the party model as host, and nobody a phone cannot show',()=>{
 for(const mobile of [false,true]){
  const list=partyGuests(mobile);assert.equal(list.length,mobile?6:8);assert.equal(new Set(list.map(g=>g.model)).size,list.length,'no twins');
  assert.equal(list.find(g=>g.id==='clara').model,'fp02');assert.ok(list.filter(g=>g.seat).length>=2);
  for(const t of PARTY_TALKS)assert.ok(list.some(g=>g.id===t.id),t.id);for(const g of list){assert.ok(MODELS[g.model]);assert.ok(phone.includes(g.model),g.model);}
 }
});

test('The hall is one closed room away from the city, with a real door in town',()=>{
 const {hall,groundSurfaces}=make(),{x,z}=PARTY_HALL.inside;
 assert.ok(worldWalkable(PARTY_HALL.door.x,PARTY_HALL.door.z));assert.equal(worldWalkable(x,z),false);
 assert.ok(hall.contains({x,z}));assert.equal(hall.contains(PARTY_HALL.door),false);assert.ok(groundSurfaces.some(s=>x>s.minX&&x<s.maxX&&z>s.minZ&&z<s.maxZ));
 const room=hall.interior({x,z});assert.ok(room.ceiling>3);assert.equal(hall.interior(PARTY_HALL.door),null);
 for(const [dx,dz] of [[7.8,0],[-7.8,0],[0,6.3],[0,-6.3]])assert.equal(hall.blocked(PARTY_HALL.x+dx,PARTY_HALL.z+dz),true,'walls');
});

test('She can walk from the door to every guest, the photo spot and back',()=>{
 for(const mobile of [false,true]){
  const {hall}=make(mobile),key=(x,z)=>Math.round(x*5)+','+Math.round(z*5),start=PARTY_HALL.inside,seen=new Set([key(start.x,start.z)]),queue=[{...start}],reached=[];
  assert.equal(hall.blocked(start.x,start.z),false);
  while(queue.length){const p=queue.pop();reached.push(p);for(const [dx,dz] of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){const n={x:p.x+dx,z:p.z+dz},k=key(n.x,n.z);if(!seen.has(k)&&!hall.blocked(n.x,n.z)){seen.add(k);queue.push(n);}}}
  const near=(p,r)=>reached.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<r);
  for(const g of hall.guests)if(g.talk)assert.ok(near(g,1.5),g.id);assert.ok(near(PARTY_HALL.photo,.4));assert.ok(near(PARTY_HALL.exit,.8));
 }
});

test('Guests appear only while she is inside, and nobody stands in the furniture or in another guest',()=>{
 const {hall,characters}=make();hall.update(PARTY_HALL.door);assert.equal(hall.shown().length,0);assert.equal(characters.actors.length,0,'nothing is made before a visit');
 hall.update(PARTY_HALL.inside);assert.equal(hall.shown().length,8);
 for(const a of hall.shown()){assert.ok(hall.contains(a.position));for(const b of hall.shown())if(a!==b)assert.ok(a.position.distanceTo(b.position)>.8,a.name+' '+b.name);for(const f of hall.furniture)if(!a.userData.character.seated)assert.ok(a.position.x<f.minX-.1||a.position.x>f.maxX+.1||a.position.z<f.minZ-.1||a.position.z>f.maxZ+.1,a.name);}
 assert.ok(hall.shown().filter(a=>a.userData.character.seated).length>=2);
 hall.update(PARTY_HALL.door);assert.equal(hall.shown().length,0);hall.update(PARTY_HALL.inside);assert.equal(characters.actors.length,8,'the same people come back');
});

test('For the photo the host and two guests stand beside her, then everyone goes back',()=>{
 const {hall}=make();hall.update(PARTY_HALL.inside);const before=hall.shown().map(a=>[a.position.x,a.position.z,!!a.userData.character.seated]),player=new THREE.Group();player.userData.character={last:new THREE.Vector2(),interactive:false};
 for(const a of hall.shown())a.userData.character.ambientReady=true;const back=hall.pose(player);assert.ok(Math.hypot(player.position.x-PARTY_HALL.photo.x,player.position.z-PARTY_HALL.photo.z)<.01);
 const close=hall.shown().filter(a=>a.position.distanceTo(player.position)<1.7);assert.equal(close.length,3);assert.ok(close.some(a=>a.userData.character.model==='fp02'));
 for(const a of close){assert.equal(a.userData.character.seated,null);assert.ok(a.position.distanceTo(player.position)>.45);}
 // The character system turns people to face their last step, and hosts to face her. Neither may happen in the picture.
 for(const a of [...close,player]){const d=a.userData.character;if(d){assert.equal(d.last.x,a.position.x);assert.equal(d.last.y,a.position.z);assert.equal(d.interactive,false);assert.ok(!d.ambientReady,'nobody looks away');}}
 back();assert.ok(hall.actor('clara').userData.character.interactive);assert.ok(hall.actor('theo').userData.character.ambientReady);assert.deepEqual(hall.shown().map(a=>[a.position.x,a.position.z,!!a.userData.character.seated]),before);
});

test('In a conversation the guest talks and looks at her, the camera stays in the room, and it all ends cleanly',()=>{
 for(const mobile of [false,true]){const {hall}=make(mobile);hall.update(PARTY_HALL.inside);
  for(const g of hall.guests.filter(g=>g.talk))for(const aspect of [1.78,.54]){const player=new THREE.Group();player.position.set(g.x+(PARTY_HALL.x-g.x)*.3,.1,g.z+(PARTY_HALL.z-g.z)*.3+.4);const d=hall.actor(g.id).userData.character,before=[d.ambient,d.lookAt],end=hall.talk(g.id,player);
   assert.ok(d.lookAt.distanceTo(player.position)<1.5);if(!d.seated)assert.equal(d.ambient,'talk');assert.ok(Math.abs(Math.sin(player.rotation.y-Math.atan2(g.x-player.position.x,g.z-player.position.z)))<1e-6);
   const v=hall.talkView(g.id,player,aspect);assert.ok(hall.contains({x:v.position[0],z:v.position[2]}));assert.ok(v.position[1]<3);assert.ok(Math.hypot(v.position[0]-g.x,v.position[2]-g.z)>1);end();assert.deepEqual([d.ambient,d.lookAt],before);}
  for(const a of hall.shown())if(a.userData.character.seated)assert.equal(a.userData.character.seated.poised,true);}
});

test('The room is cheap to draw and adds no lights',()=>{
 const {scene,hall}=make();hall.update(PARTY_HALL.inside);let draws=0,lights=0;hall.root.traverse(o=>{if(o.isMesh)draws++;if(o.isLight)lights++;});assert.ok(draws<=14,draws+' draws');assert.equal(lights,0);let tris=0;hall.root.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});const phone=make(true);phone.hall.update(PARTY_HALL.inside);let few=0,phoneDraws=0;phone.hall.root.traverse(o=>{if(o.isMesh){phoneDraws++;few+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});console.log('hall triangles',Math.round(tris),'phone',Math.round(few));assert.ok(tris<620000);assert.ok(few<280000&&phoneDraws<=14,few+' '+phoneDraws);assert.ok(hall.lampRoom().lamps.length);
 hall.update(PARTY_HALL.door);assert.equal(hall.root.visible,false);assert.ok(scene.children.includes(hall.root));
});

test('The host stays off the streets and out of the diner',()=>{
 const seated=[],characters={create:o=>{const a=new THREE.Group();a.userData.character={model:o.model};seated.push(o.model);return a;},setSeated(){}};
 const table=(x,z)=>({item:{model:'table',x,z,yaw:0},hidden:false});createTownFigures({characters,streetLife:{active:true,group:{},entries:[table(22.3,102.5),table(13.7,102.5)]}}).update(12);
 assert.ok(seated.length>4);assert.ok(!seated.includes('fp02'));
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.ok(html.includes('CROSSING_SEEDS=[8,9,11,3,0,1,6,4]'));
});

test('The hall is built a little per frame on the way to the door, and at once if she is already inside',()=>{
 const near={x:PARTY_HALL.door.x,z:PARTY_HALL.door.z+4},{hall}=make();let frames=0,slowest=0;
 while(!hall.root.children.length&&frames<60){const t=performance.now();hall.update(near,{expected:true});slowest=Math.max(slowest,performance.now()-t);frames++;}
 assert.ok(frames>8&&frames<40,'spread over '+frames);assert.equal(hall.root.visible,false);console.log('slowest build step',Math.round(slowest)+' ms of',frames,'frames');
 const inside=make().hall;inside.update(PARTY_HALL.inside);assert.equal(inside.root.children.length,1);
});
