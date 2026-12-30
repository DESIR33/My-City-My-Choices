import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import * as THREE from 'three';
import {CHARACTER_TONES,maskFile,materialPart,eyeColor,hairstyle,avatarUniforms,makeAvatarMaterial,makeCrowdMaterial,lightPeople} from '../assets/character-looks.js';
import {scalpRoots,strandGeometry,curlPaths,bunPaths,sweptHair,ringlets,curlMotion} from '../assets/character-hair.js';
import {blinkAmount,speech,createFace,FACE} from '../assets/character-face.js';
import {MODELS} from '../assets/character-roster.js';
const compile=(material)=>{const shader={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader,vertexShader:''};material.onBeforeCompile(shader);return shader;};

test('every recolourable model has its own maps and every map is small',()=>{
 assert.deepEqual(Object.keys(CHARACTER_TONES).sort(),Object.keys(MODELS).filter(k=>!MODELS[k].crowd).sort());
 let total=0;for(const key of Object.keys(CHARACTER_TONES))for(const part of ['head','body']){const file=new URL('../assets/characters/'+maskFile(key,part),import.meta.url);assert.ok(existsSync(file),key+' '+part);const b=readFileSync(file);assert.equal(b.toString('ascii',8,12),'WEBP');total+=b.length;}
 assert.ok(total<120000,'maps stay under 120 KB together');
});
test('hair cards are hair, not shirts, and each model keeps hair it cannot swap',()=>{
 assert.equal(materialPart('f001_opacity'),'strands');assert.equal(materialPart('f001_head'),'head');assert.equal(materialPart('f001_body'),'body');
 for(const style of ['curls','bun','short'])assert.equal(hairstyle(CHARACTER_TONES.child,style),style);
 assert.equal(hairstyle(CHARACTER_TONES.child,'ponytail'),null);assert.equal(hairstyle(CHARACTER_TONES.maya,'bun'),null);assert.equal(hairstyle(CHARACTER_TONES.mom,undefined),null);
});
test('a chosen skin comes out as chosen and deeper skin gets brown eyes',()=>{
 for(const tone of Object.values(CHARACTER_TONES)){const [r,g,b]=tone.skin;assert.ok(r>g&&g>b);}
 assert.equal(eyeColor(0xf0c8a8),null);assert.notEqual(eyeColor(0x7a4e35),null);
});
test('new-look shading compiles into every part only where it is offered',()=>{
 assert.throws(()=>lightPeople('changed'),/light code changed/);
 const real={value:1},uniforms=avatarUniforms(CHARACTER_TONES.mom);
 for(const part of ['head','body','strands']){
  const on=compile(makeAvatarMaterial(new THREE.MeshStandardMaterial(),part,uniforms,{},real));assert.equal(on.uniforms.personReal,real);assert.ok(on.fragmentShader.includes('personSpecular'));assert.ok(!on.fragmentShader.includes('#include <map_fragment>\n#include <map_fragment>'));
  const phone=compile(makeAvatarMaterial(new THREE.MeshStandardMaterial(),part,uniforms,{}));assert.ok(!phone.fragmentShader.includes('personSpecular'),'phones compile the plain version');
  assert.ok(compile(makeCrowdMaterial(new THREE.MeshStandardMaterial(),part,real)).fragmentShader.includes('personSpecular'));
 }
 assert.equal(makeCrowdMaterial(new THREE.MeshStandardMaterial(),'head').customProgramCacheKey(),new THREE.MeshStandardMaterial().customProgramCacheKey());
});
test('hair grows only from the marked scalp and stays finite and bounded',()=>{
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(.1,24,16)),actor=new THREE.Group();actor.position.set(5,1,9);actor.rotation.y=2;actor.add(mesh);actor.updateMatrixWorld(true);
 const roots=scalpRoots(mesh,actor,new THREE.Vector3(),(u,v)=>v>.5,300);assert.equal(roots.length,300);
 assert.ok(roots.every(r=>r.position.y>-.02&&r.position.length()<.101&&r.normal.dot(r.position)>0),'upper half, facing out, whatever way the actor stands');
 const curls=strandGeometry(curlPaths(roots),3),bun=strandGeometry(bunPaths(new THREE.Vector3(0,.1,-.1)));
 for(const g of [curls,bun]){g.computeBoundingSphere();assert.ok(g.boundingSphere.radius<.3);assert.ok([...g.attributes.position.array].every(Number.isFinite));}
 assert.deepEqual(curlPaths(roots)[7].points[5],curlPaths(roots)[7].points[5],'repeatable');
 assert.deepEqual(scalpRoots(mesh,actor,new THREE.Vector3(),()=>false,50),[]);
});
test('people blink briefly and now and then, lids close downward and faces return to rest',()=>{
 for(const seed of [0,1,5,23]){let shut=0,blinks=0,was=false;for(let t=0;t<60;t+=.02){const c=blinkAmount(t,seed);assert.ok(c>=0&&c<=1);if(c>.5)shut++;if(c>.5&&!was)blinks++;was=c>.5;}assert.ok(blinks>=10&&blinks<=32,'blinks '+blinks);assert.ok(shut/3000<.09);}
 for(let t=0;t<20;t+=.05)assert.ok(speech(t)>=0&&speech(t)<1.2);
 const head=new THREE.Bone(),place=(name,x,y,z)=>{const b=new THREE.Bone();b.name='Bip01_'+name;b.position.set(x,y,z);head.add(b);return b;};
 for(const [side,z] of [['L',.03],['R',-.03]]){place(side+'Eye',.102,.07,z);place(side+'EyeBlinkTop',.110,.078,z);place(side+'EyeBlinkBottom',.096,.081,z);}
 const jaw=place('MJaw',.031,.012,0),source=new THREE.Group();source.add(head);const face=createFace(source,'Bip01'),lid=face.parts.LEyeBlinkTop,open=lid.position.x;
 face.update(.05,1,{asleep:true});assert.ok(lid.position.x<open-.004,'the upper lid comes down');
 for(let i=0;i<40;i++)face.update(.05,4.19,{seed:4,talking:true});assert.ok(jaw.quaternion.z>.02&&jaw.quaternion.z<=Math.sin(FACE.jaw*.6),'the jaw drops');
 head.updateMatrixWorld(true);for(let i=0;i<40;i++)face.update(.05,1,{target:new THREE.Vector3(.1,1,.3)});assert.ok(new THREE.Vector3(0,1,0).applyQuaternion(face.parts.LEye.quaternion).z>.15,'eyes turn toward the target');
 face.reset();assert.equal(lid.position.x,open);assert.ok(jaw.quaternion.equals(new THREE.Quaternion()));
 assert.equal(createFace(new THREE.Group()),null);
});

test('Layered curls have anchored roots, tapered tips and bounded turn lag',()=>{
 const roots=Array.from({length:50},(_,i)=>{
  const a=i*Math.PI/25,normal=new THREE.Vector3(Math.sin(a),.3,Math.cos(a)).normalize();
  return {position:normal.clone().multiplyScalar(.1),normal};
 });
 const locks=ringlets(roots,true),compact=ringlets(roots,false);
 assert.ok(locks.length>compact.length);
 assert.deepEqual(locks[4],ringlets(roots,true)[4]);
 for(const paths of [locks,compact]){
  const g=strandGeometry(paths,3);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.attributes.hairGrain.array.every(Number.isFinite));
  const flow=g.attributes.hairFlow;
  let i=0;
  for(const path of paths){
   assert.equal(flow.getW(i),0);
   i+=path.points.length*3;
   assert.equal(flow.getW(i-1),1);
  }
  assert.equal(i,g.attributes.position.count);
 }
 const offset=new THREE.Vector3(),update=curlMotion(offset);
 update(.016,Math.PI-.01,1,0,true);
 update(.016,-Math.PI+.01,1.02,2,true);
 assert.ok(offset.x<0&&offset.x>-.001&&offset.y<0&&offset.z<0);
 const held=offset.clone();
 update(0,0,1,0,true);
 assert.deepEqual(offset,held);
 for(let i=0;i<60;i++)update(1/60,-Math.PI+.01,1.02,0,true);
 assert.ok(offset.length()<.00001);
 update(.016,0,1,4,true);
 update(.016,0,1,0,false);
 assert.equal(offset.length(),0);
});

test('Swept locks fit the measured crown and gather into the bun',()=>{
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,16)),actor=new THREE.Group();
 mesh.scale.set(.07,.084,.093);mesh.position.set(0,.093,.012);
 actor.add(mesh);actor.updateMatrixWorld(true);
 const roots=scalpRoots(mesh,actor,new THREE.Vector3(),(u,v)=>v>.5,600);
 const join=new THREE.Vector3(0,.13,-.085);
 const locks=sweptHair(roots,join,.177,true);
 assert.ok(locks.length>sweptHair(roots,join,.177,false).length);
 assert.deepEqual(locks[0],sweptHair(roots,join,.177,true)[0]);
 for(const lock of locks){
  assert.ok(lock.points.at(-1).distanceTo(join)<.008);
  assert.ok(lock.points.every(p=>p.y<.207&&p.length()<.24));
 }
 const g=strandGeometry(locks,5);
 assert.ok(g.attributes.normal.array.every(Number.isFinite));
 assert.ok(g.index.count/3<45000);
});

test('Formal drops turn about the stud, return to gravity and leave with the gown',async()=>{
 const {dropEarrings}=await import('../assets/formal-jewels.js');
 const head=new THREE.Group(),jewels=dropEarrings(head,'child',1);
 const [left,right]=head.children,anchor=left.position.clone(),gravity=new THREE.Vector3(0,-1,0);
 jewels.wear('amethyst');
 head.rotation.z=.25;jewels.update(0,0);
 const direction=()=>gravity.clone().applyQuaternion(left.quaternion).applyQuaternion(head.quaternion);
 assert.ok(direction().distanceTo(gravity)<.001);
 jewels.update(.04,.38);
 assert.ok(direction().distanceTo(gravity)>.05);
 assert.ok(left.position.equals(anchor));
 for(let i=0;i<100;i++)jewels.update(.02,.38);
 assert.ok(direction().distanceTo(gravity)<.001);
 jewels.wear('gold');
 assert.equal(head.children.length,2);
 jewels.wear(null);
 assert.ok(!left.visible&&!right.visible);
});
