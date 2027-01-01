import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {freshWardrobe,buyClothes,wardrobeAppearance} from '../assets/wardrobe.js';
import {refinedHead,skinSurface} from '../assets/tailoring.js';
import {createCharacterSystem} from '../assets/characters.js';
// Load the shipped skeletons/clips locally. Only bitmap decoding is mocked;
// geometry, bone transforms, retargeting and animation mixers are real.
globalThis.self=globalThis;globalThis.ProgressEvent=class {constructor(type,data){Object.assign(this,{type},data)}};
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const context=new Proxy({measureText:()=>({width:10}),createLinearGradient:()=>({addColorStop(){}})},{get:(target,key)=>target[key]||(()=>{})});
globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>context})};
const nativeFetch=globalThis.fetch;globalThis.fetch=async request=>{const url=typeof request==='string'?request:request.url;if(url.startsWith('blob:'))return nativeFetch(request);const bytes=await readFile(new URL('../assets/characters/'+new URL(url).pathname.split('/').at(-1),import.meta.url));return new Response(bytes,{headers:{'Content-Length':String(bytes.length)}})};
const errors=[],scene=new THREE.Scene(),height=(x,z)=>x>1?.21:.06,characters=createCharacterSystem(scene,{groundHeight:height,baseURL:'https://models.invalid/',onError:(message,error)=>errors.push(error)});
const player=characters.create({x:0,z:0,model:'child'}),adult=characters.create({x:0,z:2,model:'neighbor'});await characters.ready();assert.deepEqual(errors,[]);assert(player.userData.character.ready);assert.equal(player.userData.character.contacts.length,2);assert.equal(adult.userData.character.contacts.length,2);
for(let i=0;i<180;i++){player.position.x+=i<90?.02:.07;adult.position.x+=i<90?.025:.07;characters.update(1/60,player);for(const actor of [player,adult])for(const {bone,soleDepth} of actor.userData.character.contacts){const p=bone.getWorldPosition(new THREE.Vector3());assert(p.y-soleDepth>=height(p.x,p.z)-1e-5,'Animated shoe contact stays above the local floor');}}
player.userData.vertical={managed:true,y:1.2,grounded:false};characters.update(1/60,player);assert.equal(player.position.y,1.2,'Character animation preserves airborne position');
player.userData.vertical={managed:true,y:3.45,grounded:true};player.position.set(0,3.45,0);characters.setResting(player,{height:.64});characters.update(1/60,player);const restingBox=new THREE.Box3().setFromObject(player.userData.character.visual,true);assert.ok(restingBox.min.y>=4.09-1e-5,'The resting rig stays above the mattress');assert.ok(restingBox.max.y-restingBox.min.y<1,'Resting lies horizontally rather than standing on the bed');characters.setResting(player,null);characters.update(1/60,player);assert.equal(player.userData.character.visual.rotation.x,0,'Standing restores the upright model');
// Exercise the actual customizable child, including accessories and the
// fitted mesh. Only the mask pixels are stand-ins in this Node fixture.
const oldLoad=THREE.TextureLoader.prototype.loadAsync;
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.DataTexture(new Uint8Array(4),1,1);
const model=characters.create({x:2,z:0,model:'child',customizable:true});
const second=characters.create({x:2,z:0,model:'mom',customizable:true});
await characters.ready();
THREE.TextureLoader.prototype.loadAsync=oldLoad;
assert.deepEqual(errors,[]);
const data=model.userData.character;
// The refined head shares the open neck ring with the upper body.
let head;
data.source.traverse(mesh=>{if(mesh.isMesh&&/head/i.test(mesh.material.name))head=mesh.geometry;});
const originalHead=head.attributes.position.array.slice();
const fine=refinedHead(head);
assert.equal(fine,refinedHead(head));
assert.equal(fine.index.count,4*head.index.count);
assert.deepEqual(head.attributes.position.array,originalHead);
assert.ok(fine.attributes.normal.array.every(Number.isFinite));
const neck=skinSurface(fine).surface.filter(v=>v.boundary&&v.point.z<.74);
assert.equal(neck.length,44);
for(let i=0;i<fine.attributes.skinWeight.count;i++){
 const v=new THREE.Vector4().fromBufferAttribute(fine.attributes.skinWeight,i);
 assert.ok(Math.abs(v.x+v.y+v.z+v.w-1)<.0001);
}
let tailored,original;
for(const [actor,read] of [[model,g=>tailored=g],[player,g=>original=g]])actor.userData.character.source.traverse(m=>{if(m.isMesh&&/body/.test(m.material.name))read(m.geometry);});
assert.equal(tailored.index.count,4*original.index.count);
assert.ok(tailored.index.count/3<16000);
const weights=tailored.attributes.skinWeight;
for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<.0001);
characters.setAppearance(model,{wardrobe:{hat:true,backpack:true}});
assert.ok(data.accessories.backpack.visible&&data.accessories.hat.visible);
model.rotation.y=1.6;
const hand=()=>model.worldToLocal(data.source.getObjectByName('Bip02_L_Hand').getWorldPosition(new THREE.Vector3()));
const before=model.position.clone(),worldTime=adult.userData.character.mixer.time;
for(const slot of ['hat','top','backpack','bottom','shoes']){
 const change={slot,time:0};
 for(let i=0;i<72;i++){
  characters.update(0,model,1/60,change);
  if(i===28){
   const h=hand();assert.ok(Number.isFinite(h.length()));
   if(slot==='hat')assert.ok(h.y>1.2,'Reach the brim');
   if(slot==='backpack')assert.ok(h.y>.95&&h.y<1.12,'Reach shoulder strap');
  }
 }
 assert.ok(hand().y<.82,'Hands return to idle');
}
assert.equal(adult.userData.character.mixer.time,worldTime);
assert.deepEqual(model.position,before);
assert.ok(data.uniforms.clothMotion.value.x>0);
for(let i=0;i<20;i++){model.position.x+=.055;characters.update(1/60,model);}
assert.ok(data.uniforms.clothMotion.value.y>.3);
assert.ok(Math.abs(data.accessories.backpack.rotation.z)<=.046);
// Dress and shoe silhouettes must follow this rig in motion. Removing the
// extra layers restores the original geometry, including its sneakers.
const body=data.source.getObjectByName('cf001_hipoly_81_bones_1');
const originalGeometry=body.geometry;
const skirt=data.detailRoot.getObjectByName('Fitted skirt');
assert.equal(skirt.visible,false);
for(const ids of [['dress-ruby','heels-cherry'],['dress-night','heels-pearl'],['skirt-pleat','heels-onyx']]){
 const look=wardrobeAppearance(buyClothes(freshWardrobe(),200000,ids).state);
 characters.setAppearance(model,look);
 assert.equal(skirt.visible,true);
 assert.ok(body.geometry.index.count<originalGeometry.index.count);
 assert.equal(data.detailRoot.getObjectsByProperty('name',look.heel).length,2);
 const pos=skirt.geometry.attributes.position;
 const start=new THREE.Vector3().fromBufferAttribute(pos,pos.count-1);
 for(let k=0;k<40;k++){
  model.position.z+=.056;
  characters.update(1/60,model);
  assert.ok(pos.array.every(Number.isFinite));
 }
 assert.ok(start.distanceTo(new THREE.Vector3().fromBufferAttribute(pos,pos.count-1))>.001);
 const hip=model.worldToLocal(data.source.getObjectByName('Bip02_Pelvis').getWorldPosition(new THREE.Vector3()));
 assert.ok(hip.distanceTo(new THREE.Vector3().fromBufferAttribute(pos,0))<.21);
}
characters.setAppearance(model,wardrobeAppearance(freshWardrobe()));
assert.equal(skirt.visible,false);
assert.equal(body.geometry,originalGeometry);
assert.equal(data.detailRoot.getObjectByName('boot'),undefined);
// Exercise every formal cut against two distinct shipped rigs, including
// replacing a gown while walking and returning to the unmodified mesh.
const details={emerald:'Fan shoulder',ruby:'Organza edges',ice:'Tulle veil',gold:'Chiffon cape',amethyst:'Orchid petals',black:'Satin bow'};
const little=data.source.getObjectByName('Bip02_L_Finger41');
const priorRotation=little.quaternion.clone();
characters.setAppearance(model,wardrobeAppearance(buyClothes(freshWardrobe(),200000,['gown-ice']).state));
assert.ok(little.quaternion.angleTo(priorRotation)>.01);
characters.setAppearance(model,wardrobeAppearance(freshWardrobe()));
assert.ok(little.quaternion.equals(priorRotation));
for(const wearer of [model,second]){
 const rig=wearer.userData.character;
 let prior,waistIndices;
 for(const [style,detail] of Object.entries(details)){
  const purchase=buyClothes(freshWardrobe(),200000,['gown-'+style,'heels-pearl']);
  assert.equal(purchase.ok,true);
  characters.setAppearance(wearer,wardrobeAppearance(purchase.state));
  assert.equal(skirt.visible,false);
  if(!prior){
   const surfaces=[];
   rig.source.traverse(mesh=>{if(mesh.geometry?.attributes.sleeve)surfaces.push(mesh);});
   assert.equal(surfaces.length,1);
   if(wearer===model){
    const {surface,keys}=skinSurface(surfaces[0].geometry);
    const edges=surface.filter(v=>v.boundary);
    const collar=edges.filter(v=>v.point.z>.48);
    const waist=edges.filter(v=>v.point.z>.23&&v.point.z<.4);
    waistIndices=waist.map(v=>keys.indexOf(v));
    assert.ok(waistIndices.length);
    for(const v of neck)assert.ok(collar.some(q=>q.point.distanceTo(v.point)<.00002),'Neck seam stays together');
   }
   const {position,sleeve,skinWeight}=surfaces[0].geometry.attributes;
   // Check both remodeled wrists, including the blended hand weights.
   for(const side of [-1,1]){
    let wrist=0;
    for(let i=0;i<position.count;i++){
     if(Math.abs(position.getX(i))>.56)assert.ok(sleeve.getX(i)>0,'The hand stays past the elbow on the sleeve map');
     if(side*position.getX(i)<0||Math.abs(sleeve.getX(i)-1)>.065)continue;
     const w=new THREE.Vector4().fromBufferAttribute(skinWeight,i);
     assert.ok(Math.abs(w.x+w.y+w.z+w.w-1)<1e-4);
     if(w.y>.05)wrist++;
    }
    assert.ok(wrist>=6,'Both forearm and hand contribute at the cuff');
   }
  }
  const train=rig.detailRoot.getObjectByName('Skirt and train');
  assert.ok(train.parent.getObjectByName(detail));
  assert.equal(rig.detailRoot.getObjectsByProperty('name','Skirt and train').length,1);
  if(prior)assert.equal(prior.parent,null);
  prior=train.parent;
  const pos=train.geometry.attributes.position;
  const start=pos.array.slice();
  for(let k=0;k<10;k++){
   wearer.position.z+=.042;
   characters.update(1/60,wearer);
  }
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(start.some((v,i)=>Math.abs(v-pos.array[i])>.001),'Skirt responds to walking');
  const hem=new THREE.Vector3().fromBufferAttribute(pos,144*30+30).applyMatrix4(train.parent.matrix);
  assert.ok(hem.y>=-.01&&hem.y<.1,'Hem reaches the floor');
  if(wearer===model){
   if(style==='ice'){
    // Test the animated cut shirt edge in garment coordinates. Every
    // outward ray above the waistband should encounter the bodice.
    const bodice=train.parent.getObjectByName('Bodice');
    const ray=new THREE.Raycaster(),v=new THREE.Vector3(),end=v.clone();
    wearer.updateMatrixWorld(true);
    let checked=0;
    for(const i of waistIndices){
     bodice.worldToLocal(body.localToWorld(body.getVertexPosition(i,v)));
     if(v.y<=0)continue;
     end.set(v.x*2,v.y,v.z*2);
     bodice.localToWorld(end);bodice.localToWorld(v);
     ray.set(v,end.sub(v).normalize());
     assert.ok(ray.intersectObject(bodice).length,'Shirt edge stays inside the bodice');
     checked++;
    }
    assert.ok(checked>0);
   }
   // Exercise both sides of a stride, a sharp turn and the transition
   // into a run. Cast segments through the animated fingers and shoes
   // against every layer, including the bow, cape and raised decoration.
   const at=part=>data.source.getObjectByName('Bip02_'+part).getWorldPosition(new THREE.Vector3());
   const probe=new THREE.Raycaster();
   const tulle=train.parent.getObjectByName('Tulle veil')?.geometry.attributes.position;
   if(tulle)assert.equal(tulle.count,pos.count);
   const clear=(a,b)=>{
    const span=b.clone().sub(a);
    probe.far=span.length();
    probe.set(a,span.normalize());
    const [hit]=probe.intersectObjects(train.parent.children,false);
    assert.ok(!hit,style+' intersects '+hit?.object.name);
   };
   for(let k=0;k<26;k++){
    const yaw=k<9?0:k<18?(k-9)*.18:-.74;
    const step=k<15?.06:.127;
    wearer.rotation.y=yaw;
    wearer.position.x+=Math.sin(yaw)*step;wearer.position.z+=Math.cos(yaw)*step;
    characters.update(1/30,wearer);
    wearer.updateMatrixWorld(true);
    if(tulle)for(let i=0;i<pos.count;i++){
     const x=pos.getX(i),z=pos.getZ(i);
     const outside=x*(tulle.getX(i)-x)+z*(tulle.getZ(i)-z);
     assert.ok(outside>.0019*Math.sqrt(x*x+z*z),style+' tulle stays outside after contact');
    }
    if(style==='emerald'){
     // At the deepest backswing the bottom of the dropped sleeve used
     // to pass the elbow and touch the returning forearm.
     const elbow=train.parent.worldToLocal(at('R_Forearm'));
     const wrap=train.parent.getObjectByName('Fan shoulder').geometry.attributes.position;
     const cuff=28*117+29;
     assert.ok(wrap.getY(cuff)>elbow.y,'The outer fold clears the elbow through the run');
    }
    if(k%3)continue;
    for(const side of ['L_','R_']){
     clear(at(side+'Hand'),at(side+'Finger22'));
     const toe=at(side+'Toe0');
     toe.y+=.035;
     clear(at(side+'Foot'),toe);
    }
   }
   if(style==='emerald'){
    const walk={slot:'walk',time:0,turn:0,playing:true};
    const origin=model.position.clone(),yaw=model.rotation.y,life=rig.life,speed=rig.speed;
    const standing=pos.array.slice();
    const sash=train.parent.getObjectByName('Fan shoulder').geometry.attributes.position;
    const still=sash.array.slice();
    for(let k=0;k<50;k++)characters.update(0,model,.05,walk);
    assert.equal(rig.active,'walk');
    assert.ok(sash.array.some((v,i)=>Math.abs(v-still[i])>.002),'Dropped shoulder follows the arm');
    const normal=train.geometry.attributes.normal;
    for(let j=0;j<=30;j++){
     const row=j*145;
     assert.ok(new THREE.Vector3().fromBufferAttribute(normal,row)
       .equals(new THREE.Vector3().fromBufferAttribute(normal,row+144)),'Both sides of the seam shade together');
    }
    const head=rig.anchors[0].bone;
    const leadAngle=()=>{
     const posed=head.quaternion.clone();
     rig.turnLead.release();
     return posed.angleTo(head.quaternion);
    };
    assert.ok(leadAngle()>.16,'Head turns toward the new heading');
    assert.ok(walk.turn>2&&walk.turn<Math.PI);
    assert.ok(pos.array.some((v,i)=>Math.abs(v-standing[i])>.02));
    const held={...walk};walk.playing=false;
    for(let k=0;k<7;k++)characters.update(0,model,.05,walk);
    assert.equal(rig.active,'idle');
    assert.ok(leadAngle()<.02,'Stopping releases the pivot without leaving the head twisted');
    assert.equal(walk.turn,held.turn);
    assert.equal(walk.time,held.time);
    assert.equal(rig.life,life);
    assert.equal(rig.speed,speed);
    assert.deepEqual(model.position,origin);
    assert.equal(model.rotation.y,yaw);
   }
   // After the wearer stops, a turn should initially leave the train
   // behind, and the cloth should then settle back below its attachment.
   for(let k=0;k<20;k++)characters.update(1/20,wearer);
   const tail=()=>new THREE.Vector3().fromBufferAttribute(pos,pos.count-1).applyMatrix4(train.parent.matrix);
   const base=tail();
   wearer.rotation.y+=.83;
   characters.update(1/30,wearer);
   const displaced=tail();
   assert.ok(displaced.x-base.x>.15,style+' train lags the positive yaw');
   for(let k=0;k<25;k++)characters.update(1/20,wearer);
   assert.ok(tail().distanceTo(base)<.066,style+' settles after turning');
   assert.ok(train.geometry.attributes.normal.array.every(Number.isFinite));
  }
 }
 characters.setAppearance(wearer,wardrobeAppearance(freshWardrobe()));
 assert.equal(prior.parent,null);
 assert.equal(rig.uniforms.gownSleeve.value,0);
}
assert.equal(body.geometry,originalGeometry);
globalThis.fetch=nativeFetch;
console.log('Real child/adult skeletons and shipped walk/run animations stay above pavement and raised curbs; jumping height is preserved');
