import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FORMAL,tintZone,longSkirt,lapSkirt,dressGuest} from '../assets/party-dress.js';
import {partyGuests} from '../assets/party-hall.js';

const sheet=(size,fill)=>{const d=new Uint8ClampedArray(size*size*4);for(let i=0;i<size*size;i++)d.set([...fill(i%size,Math.floor(i/size)),255],i*4);return d;};
const at=(d,size,x,y)=>[...d.slice((y*size+x)*4,(y*size+x)*4+3)];

test('Every guest has evening clothes, and the women in long skirts have nothing left to show through',()=>{
 for(const g of partyGuests(false)){const look=FORMAL[g.model];assert.ok(look,g.model);assert.ok(look.zones.length);if(look.skirt)assert.ok(look.under.length>=2,g.model);}
 for(const id of ['theo','seated-2','chat-2'])assert.ok(FORMAL[partyGuests(false).find(g=>g.id===id).model].front,id+' wears a bow tie');
});

test('A repaint changes the cloth, keeps its folds, and leaves skin, gaps and the rest of the sheet alone',()=>{
 const size=64,cloth=[120,125,130],fold=[60,62,65],skin=[215,160,125],d=sheet(size,(x,y)=>y<8?skin:x<4?[0,0,0]:x%8===0?fold:cloth),before=d.slice();
 tintZone(d,size,[0,0,256,512,0x621529,{skin:true}]);
 assert.deepEqual(at(d,size,20,3),skin);assert.deepEqual(at(d,size,2,30),[0,0,0]);assert.deepEqual(at(d,size,50,30),at(before,size,50,30),'outside the zone');
 const flat=at(d,size,20,30),deep=at(d,size,16,30);assert.ok(flat[0]>flat[1]*2,'wine red');assert.ok(deep[0]<flat[0]*.85,'the fold is still darker');
 const e=sheet(size,x=>x<32?[150,30,40]:cloth);tintZone(e,size,[0,0,512,512,0xf1ece2,{only:'red'}]);assert.ok(at(e,size,10,10)[2]>150,'only the red shirt turns white');assert.deepEqual(at(e,size,40,10),cloth);
});

test('Skirts reach the floor, clear the hips and go over the knees when seated',()=>{
 const profile=Array.from({length:9},(_,i)=>({y:1.05-i*.05,x:0,z:0,w:.13+Math.min(i,3)*.02,d:.1+Math.min(i,3)*.02}));
 for(const [name,g] of [['long',longSkirt(profile,FORMAL.fp02.skirt)],['lap',lapSkirt({x:0,y:.8,z:-.03,w:.15,d:.12},FORMAL.f15.skirt)]]){
  g.computeBoundingBox();const {min,max}=g.boundingBox;assert.ok(min.y>-.06&&min.y<.06,name+' '+min.y);assert.ok(max.x<.6);for(const v of g.attributes.position.array)assert.ok(Number.isFinite(v));
  if(name==='long'){const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>.85&&Math.abs(p.getZ(i))<.02)assert.ok(Math.abs(p.getX(i))>.13);}else assert.ok(max.z>.55,'past the knees');
 }
});

test('Only a loaded guest is dressed, once, and others are left as they are',()=>{
 const actor=new THREE.Group();actor.userData.character={model:'fp02',ready:false};assert.equal(dressGuest(actor),false);assert.ok(!actor.userData.character.formalDance);
 const other=new THREE.Group();other.userData.character={model:'m17',ready:true,source:new THREE.Group()};assert.equal(dressGuest(other),true);assert.equal(dressGuest(other),true);
});
