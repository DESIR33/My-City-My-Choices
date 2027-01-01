import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CLOTHING_STORE,SHOP_TABLES} from '../assets/wardrobe.js';
import {MODELS} from '../assets/character-roster.js';
import {CROWD_LIMITS,ambientMotion} from '../assets/crowd-life.js';
import {createCharacterSystem} from '../assets/characters.js';
import {SHOP_BROWSERS,shopBrowsers,dinerSeats,createTownFigures} from '../assets/town-figures.js';

globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>{}})})};

test('Shoppers stand at a rack and a table, clear of the counter, mirror and doorway',()=>{
 assert.equal(shopBrowsers(false).length,2);assert.equal(shopBrowsers(true).length,1);
 for(const b of SHOP_BROWSERS){
  assert.ok(Math.hypot(b.x-CLOTHING_STORE.counter.x,b.z-CLOTHING_STORE.counter.z)>5);assert.ok(Math.hypot(b.x-48.5,b.z-31.51)>7,'fitting mirror');
  assert.ok(b.x<40.3,'the middle runner from the door to the counter stays open');
  const at={x:b.x+Math.sin(b.heading),z:b.z+Math.cos(b.heading)},goods=[...SHOP_TABLES.map(t=>({x:t.x,z:t.z,w:1.42,d:2.56})),{x:36.88,z:27,w:1.21,d:4},{x:36.88,z:34,w:1.21,d:4}];
  const over=(p,g,m=0)=>Math.abs(p.x-g.x)<g.w/2+m&&Math.abs(p.z-g.z)<g.d/2+m;
  assert.ok(goods.some(g=>over(at,g,.05)),'facing the clothes');assert.ok(!goods.some(g=>over(b,g,.25)),'not standing in them');
 }
 for(const b of shopBrowsers(true))assert.ok(['f02','m03','f04','m04','f12','m08'].includes(b.model),'phones load no extra model');
});

test('Shoppers only look around; they never take out a phone',()=>{
 const seen=new Set();for(let t=0;t<200;t+=1)for(const seed of [1,2])seen.add(ambientMotion('browse',t,{seed}));assert.deepEqual([...seen].sort(),['idle','look']);
});

test('Two or three diner guests sit on existing chairs, facing their table',()=>{
 const table=(x,z,yaw,extra={})=>({item:{model:'table',x,z,yaw},hidden:false,...extra}),tables=[table(22.3,102.5,0),table(13.7,102.5,0),table(22.3,77.5,Math.PI),table(-40,40,0)];
 const seats=dinerSeats(tables);assert.equal(seats.length,3);
 for(const s of seats){const t=tables.map(e=>e.item).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z))[0],d=Math.hypot(t.x-s.x,t.z-s.z);assert.ok(t.z>100,'street side');assert.ok(Math.abs(d-.62)<1e-6);
  assert.ok(Math.abs(s.x+Math.sin(s.heading)*d-t.x)<1e-6&&Math.abs(s.z+Math.cos(s.heading)*d-t.z)<1e-6);}
 assert.equal(dinerSeats([tables[0]]).length,2);assert.equal(dinerSeats([{...tables[0],hidden:true}]).length,0);assert.equal(dinerSeats([]).length,0);
});

test('Diner guests appear with the tables in the daytime and go home at night',()=>{
 const scene=new THREE.Scene(),characters=createCharacterSystem(scene,{onError:()=>{},baseURL:'file:///nowhere/',detailRadius:100,detailConcurrency:1,crowdLimit:CROWD_LIMITS.desktop});
 const life={active:true,group:{},entries:[{item:{model:'table',x:22.3,z:102.5,yaw:0},hidden:false},{item:{model:'table',x:13.7,z:102.5,yaw:0},hidden:false}]};
 const figures=createTownFigures({characters,streetLife:life});assert.equal(figures.shoppers.length,2);
 figures.update(12);assert.equal(figures.diners().length,3);for(const a of figures.diners()){assert.ok(a.userData.character.seated.height>.4);assert.ok(MODELS[a.userData.character.model].crowd);}
 assert.equal(new Set(characters.actors.map(a=>a.userData.character.model)).size,5,'five different people');
 figures.update(23);assert.equal(figures.diners().length,0);figures.update(9);assert.equal(figures.diners().length,3);assert.equal(characters.actors.length,5,'the same people come back');
 life.active=false;figures.update(12);assert.equal(figures.diners().length,0,'no chairs, no guests');
 const phone=createTownFigures({characters,streetLife:null,mobile:true});phone.update(12);assert.equal(phone.shoppers.length,1);assert.equal(phone.diners().length,0);
});

test('Walkers have their own detail budget, so they never push neighbours down to simple figures',()=>{
 const scene=new THREE.Scene(),c=createCharacterSystem(scene,{onError:()=>{},baseURL:'file:///nowhere/',detailRadius:100,detailConcurrency:1,detailDrawRadius:70,detailDrawLimit:2});
 const player=c.create({x:0,z:0,model:'child'}),neighbours=[2,3,4].map(x=>c.create({x,z:0,model:'mom'})),walkers=[.5,.6,.7].map(x=>c.create({x,z:0,model:'f02',walker:true}));
 for(const a of c.actors)a.userData.character.ready=true;
 const shown=c.detailedNear(player);assert.ok(shown.has(player)&&shown.has(neighbours[0])&&!shown.has(neighbours[1])&&!shown.has(neighbours[2]));assert.ok(walkers.every(w=>shown.has(w)));
});

test('On phones, everyone in the room with the player is drawn properly before anyone outside',()=>{
 const make=()=>{const c=createCharacterSystem(new THREE.Scene(),{onError:()=>{},baseURL:'file:///nowhere/',detailRadius:100,detailConcurrency:1,detailDrawRadius:70,detailDrawLimit:4}),player=c.create({x:0,z:0,model:'child'}),street=[1,2,3,4].map(x=>c.create({x,z:0,model:'mom'})),room=[5,6,7,8,9,10,11].map(x=>c.create({x,z:0,model:'mom'}));for(const a of c.actors)a.userData.character.ready=true;return {c,player,street,room};};
 const {c,player,street,room}=make(),lively=on=>{for(const a of [player,...room.slice(0,4)])a.userData.character.lively=on;};
 assert.ok(!c.detailedNear(player).has(room[0]),'by distance alone the street wins');
 lively(true);let shown=c.detailedNear(player);assert.ok([player,...room.slice(0,4)].every(a=>shown.has(a)));assert.ok(street.every(a=>!shown.has(a)));
 for(const a of room)a.userData.character.lively=true;assert.equal(c.detailedNear(player).size,7,'a crowd still has a ceiling');
 player.userData.character.lively=false;shown=c.detailedNear(player);assert.ok(street.slice(0,3).every(a=>shown.has(a))&&shown.size===4,'seen from outside nothing changes');
});

test('Three regulars sit at free cafe tables by day, and every table keeps a seat for the player',async()=>{
 const {createCivicWorld}=await import('../assets/civic-world.js'),scene=new THREE.Scene(),obstacles=[];
 const kit={concrete:new THREE.MeshStandardMaterial(),brick:()=>new THREE.MeshStandardMaterial(),windowMaterial:()=>new THREE.MeshStandardMaterial(),stucco:()=>new THREE.MeshStandardMaterial(),shopSign:()=>new THREE.Group(),roofing:()=>new THREE.MeshStandardMaterial()};
 const world=createCivicWorld({scene,visualKit:kit,obstacles,buildings:[],groundSurfaces:[],characters:{create:()=>new THREE.Group(),setAppearance(){}}}),seats=world.seats;
 for(const mobile of [false,true]){
  for(const s of seats)delete s.occupiedBy;
  const c=createCharacterSystem(new THREE.Scene(),{onError:()=>{},baseURL:'file:///nowhere/',detailRadius:100,detailConcurrency:1}),f=createTownFigures({characters:c,seats,mobile}),far={x:200,z:0},inside={x:-30,z:-31};
  f.update(12,far);assert.equal(f.cafeGuests().length,3);assert.equal(new Set(f.cafeGuests().map(a=>a.userData.character.model)).size,3);assert.equal(new Set(f.cafeGuests().map(a=>a.userData.character.seed)).size,3,'not in step');
  const taken=seats.filter(s=>s.occupiedBy);assert.equal(taken.length,3);assert.ok(taken.every(s=>world.cafeInside(s)&&!s.guest),'service customers keep their own seats');
  for(const s of taken)assert.ok(seats.some(o=>o!==s&&!o.occupiedBy&&!o.guest&&Math.hypot(o.x-s.x,o.z-s.z)<3.2),'the other chair is free');
  if(mobile)assert.ok(f.cafeGuests().every(a=>['f02','m03','f04','m04','f12','m08'].includes(a.userData.character.model)));
  f.update(22,inside);assert.equal(f.cafeGuests().length,3,'nobody vanishes while the player is in the room');
  f.update(22,far);assert.equal(f.cafeGuests().length,0);assert.ok(seats.every(s=>!s.occupiedBy));
  seats.find(s=>s===taken[0]).occupiedBy='player';f.update(9,far);assert.equal(f.cafeGuests().length,2,'never on top of someone');assert.equal(taken[0].occupiedBy,'player');
 }
});
