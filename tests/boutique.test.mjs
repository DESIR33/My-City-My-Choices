import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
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
