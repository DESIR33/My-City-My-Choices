import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {makeGown} from '../assets/gowns.js';
import {CLOTHES} from '../assets/wardrobe.js';
import {createClothingWorld} from '../assets/clothing-world.js';
import {rack,mannequin,shopJoinery,shopFloor,homeCloset,fittingRoom} from '../assets/boutique.js';
import {fitShop,shopFront} from '../assets/shop-gallery.js';
import {avatarUniforms,makeAvatarMaterial,CHARACTER_TONES} from '../assets/character-looks.js';

test('Displays stay on their plinths, leave the aisle open and share one draw per fixture',()=>{
 const rail=rack(),model=mannequin(3),joinery=shopJoinery(),closet=homeCloset();
 let count=0;
 for(const mesh of [rail,model,joinery,closet]){
  assert.ok(mesh.isMesh&&!Array.isArray(mesh.material));
  const {position,normal,color}=mesh.geometry.attributes;
  assert.equal(position.count,color.count);assert.equal(normal.count,position.count);
  for(const a of [position,normal,color])assert.ok(a.array.every(Number.isFinite));
  count+=position.count/3;
 }
 assert.ok(count<30000);
 rail.rotation.y=.12;
 const bounds=new THREE.Box3().setFromObject(rail);
 assert.ok(bounds.min.x>-.75&&bounds.max.x<.75&&bounds.min.z>-2&&bounds.max.z<2);
 assert.ok(new THREE.Box3().setFromObject(model).min.y>=.33);
 const cabinet=new THREE.Box3().setFromObject(closet);
 assert.ok(cabinet.max.y<3&&cabinet.max.z<.4);
 const position=joinery.geometry.attributes.position;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i),y=position.getY(i);
  if(z>=23&&x>40&&x<44)assert.ok(y<.24||y>3,'Nothing blocks the central aisle');
 }
 const floor=shopFloor();assert.ok(floor.map.generateMipmaps);
 assert.equal(floor.map.colorSpace,THREE.SRGBColorSpace);
});

test('The fitting room uses a local light rig that turns with the view',()=>{
 const scene=new THREE.Scene(),room=fittingRoom(scene);
 room.position.set(-276,3.45,-202);room.rotation.y=Math.PI*.5;room.updateMatrixWorld(true);
 const lights=room.children.filter(m=>m.isDirectionalLight);
 assert.equal(lights.length,2);
 const shadow=room.children.find(m=>m.material?.transparent);
 const original=shadow.material.map;
 room.fitHem('emerald',0);
 assert.ok(shadow.scale.x>1&&shadow.position.z<0);
 const offset=shadow.position.z;
 room.fitHem('emerald',Math.PI);
 assert.ok(Math.abs(shadow.position.z+offset)<1e-6);
 room.fitHem(null,Math.PI);
 assert.equal(shadow.material.map,original);
 assert.equal(shadow.scale.x,1);
 assert.equal(shadow.position.z,0);
 for(const l of lights)assert.ok(l.target.getWorldPosition(new THREE.Vector3()).distanceTo(room.position)<.0001);
});

test('Only the fitted child body gets cloth displacement before skeletal skinning',()=>{
 for(const [tone,part] of [[CHARACTER_TONES.child,'body'],[CHARACTER_TONES.child,'head'],[CHARACTER_TONES.mom,'body']]){
  const uniforms=avatarUniforms(tone);
  const m=makeAvatarMaterial(new THREE.MeshStandardMaterial(),part,uniforms,{});
  const shader={...THREE.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(shader);
  const motion=shader.vertexShader.indexOf('transformed.y+=loose');
  if(tone===CHARACTER_TONES.child&&part==='body'){
   assert.ok(motion>0&&motion<shader.vertexShader.indexOf('#include <skinning_vertex>'));
   assert.equal(shader.uniforms.clothMotion,uniforms.clothMotion);
   assert.match(shader.fragmentShader,/fwidth\(grain\)/);
  }else assert.equal(motion,-1);
 }
});


test('Gallery stock stays batched, inside the shop and clear of the doorway',()=>{
 const gallery=new THREE.Group();
 fitShop(gallery,[]);
 let draws=0,triangles=0;
 gallery.traverse(mesh=>{
  assert.ok(!mesh.isLight);
  if(!mesh.isMesh)return;
  assert.ok(!Array.isArray(mesh.material));
  draws++;
  const {attributes,index}=mesh.geometry;
  for(const attr of Object.values(attributes))assert.ok(attr.array.every(Number.isFinite));
  triangles+=(index?.count??attributes.position.count)/3;
 });
 assert.ok(draws<=12&&triangles<85000,`${draws} draws, ${triangles} triangles`);
 const bounds=new THREE.Box3().setFromObject(gallery);
 assert.ok(bounds.min.x>=35&&bounds.max.x<=49&&bounds.min.z>=20&&bounds.max.z<=40);
 assert.ok(bounds.max.y<4.4);
 const p=shopFront().geometry.attributes.position;
 for(let i=0;i<p.count;i++)if(p.getY(i)<2.5)assert.ok(Math.abs(p.getX(i)-42)>1.35);
});

test('The full store builds without a DOM, preserves the fitting approach and tracks daylight',()=>{
 const atmosphere={sample:{night:0},rain:0},obstacles=[];
 const store=createClothingWorld({
  scene:new THREE.Scene(),mobile:true,visualKit:{atmosphere},obstacles,buildings:[],groundSurfaces:[],
  characters:{create:()=>new THREE.Group(),setAppearance(){}}
 });
 const mirror=store.root.getObjectByName('Thread & Sole · fitting mirror');
 assert.equal(mirror.getRenderTarget().width,512);
 let triangles=0,meshes=0;
 store.root.traverse(m=>{
  if(!m.isMesh)return;
  meshes++;
  if(m.material.map)assert.ok(m.material.map.isDataTexture,m.name+' has an external or canvas map');
  const {index,attributes}=m.geometry;
  triangles+=(index?.count??attributes.position.count)/3;
  for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite),m.name);
 });
 assert.ok(meshes<=55&&triangles<=165000,`${meshes} meshes, ${triangles} triangles`);
 const sign=store.root.getObjectByName('Thread & Sole · cast brass lettering');
 const bounds=new THREE.Box3().setFromObject(sign);
 assert.ok(bounds.max.z-bounds.min.z>.05&&bounds.min.y>3.4);
 const blocked=(x,z)=>obstacles.some(o=>x>o.minX-.5&&x<o.maxX+.5&&z>o.minZ-.5&&z<o.maxZ+.5);
 for(let x=42;x<46.4;x+=.05)assert.equal(blocked(x,31.9),false);
 assert.ok(blocked(47.32,30.61)&&blocked(47.27,29.44));
 const curtain=store.root.getObjectByName('Pleated velvet');
 const shader={...THREE.ShaderLib.physical,uniforms:{}};
 curtain.material.onBeforeCompile(shader);
 const sun=shader.uniforms.shopDay;
 store.update({x:46.29,z:31.9});
 assert.equal(sun.value,1);
 atmosphere.rain=1;
 store.update({x:46.29,z:31.9});
 assert.ok(sun.value<.1&&sun.value>0);
 atmosphere.sample.night=1;
 store.update({x:46.29,z:31.9});
 assert.equal(sun.value,0);
});

test('Raised embellishments follow the cloth, with bounded geometry and light across folds',()=>{
 const gowns=CLOTHES.filter(item=>item.gown);
 assert.equal(gowns.length,6);
 for(const item of gowns){
  const {root,panels}=makeGown(item);
  const trim=root.getObjectByName('Hand-set trim');
  assert.ok(trim.material.vertexColors);
  assert.equal(trim.geometry.attributes.color.count,trim.geometry.attributes.position.count);
  assert.ok(panels.some(({p})=>p===trim.geometry.attributes.position));
  let faces=0;
  for(const mesh of root.children){
   const g=mesh.geometry;
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),item.name+' '+mesh.name);
   assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
   faces+=g.index.count/3;
   if(!mesh.material.userData.woven)continue;
   const {position,crevice}=g.attributes;
   assert.equal(position.count,crevice.count);
   assert.ok(crevice.array.every(v=>v>0&&v<=1));
   if(mesh.name==='Skirt and train')assert.ok(crevice.array.some(v=>v<.9),item.name);
  }
  assert.ok(faces<60000&&root.children.length<=8,item.name);
 }
});

test('Contact shadow tracks a displaced hem, ignores high fabric and resets for a short outfit',()=>{
 const room=fittingRoom(new THREE.Scene()),detailRoot=new THREE.Group();
 const actor={userData:{character:{detailRoot}}};
 const shadow=room.children.find(m=>m.material?.transparent),shoe=shadow.material.map;
 const gown=new THREE.Group(),train=new THREE.Mesh(new THREE.PlaneGeometry(.12,.12));
 detailRoot.add(gown);gown.add(train);train.name='Skirt and train';
 train.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
 train.geometry.translate(-.64,-.76,0);
 gown.position.y=.82;
 room.fitHem('ice',0,actor);
 const tex=shadow.material.map;
 const sides=()=>{
  const {width,data}=tex.image,amount=[0,0];
  for(let k=0;k<data.length;k+=4)amount[Number((k/4)%width>=width/2)]+=data[k+3];
  return amount[0]-amount[1];
 };
 assert.ok(sides()>100);
 gown.position.x=1.28;
 room.fitHem('ice',.7,actor);
 assert.equal(shadow.material.map,tex);
 assert.equal(shadow.rotation.y,-.7);
 assert.ok(sides()<-100);
 gown.position.y+=.25;
 room.fitHem('ice',0,actor);
 assert.equal(sides(),0);
 room.fitHem(null,0,actor);
 assert.equal(shadow.material.map,shoe);
});

test('A flower stays on its chosen fold as the overskirt turns and lifts',()=>{
 const dress=makeGown(CLOTHES.find(i=>i.gown==='amethyst'),'child');
 const drape=dress.panels.find(p=>p.sheet==='drape');
 const hearts=dress.root.getObjectByName('Orchid centres').geometry.attributes.position;
 const petals=dress.root.getObjectByName('Orchid petals').geometry.attributes.position;
 const sample=(attr,i)=>new THREE.Vector3().fromBufferAttribute(attr,i);
 const indices=[hearts.count-1,petals.count-1];
 const corsage=sample(hearts,0),bud=sample(hearts,indices[0]),tip=sample(petals,indices[1]);
 const pose=new THREE.Matrix4().makeRotationY(.62).setPosition(.06,.01,-.04);
 drape.p.applyMatrix4(pose);
 dress.followOrchids();
 assert.ok(sample(hearts,0).equals(corsage),'Shoulder stays on the bodice');
 assert.ok(sample(hearts,indices[0]).distanceTo(bud.applyMatrix4(pose))<1e-5);
 assert.ok(sample(petals,indices[1]).distanceTo(tip.applyMatrix4(pose))<1e-5);
 drape.p.array.fill(0);
 dress.followOrchids();
 assert.ok(petals.array.every(Number.isFinite),'A collapsed fold cannot corrupt the flower');
});
