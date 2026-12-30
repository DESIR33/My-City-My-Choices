import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createPlantedFeet} from '../assets/planted-feet.js';
import {createFloorMirror} from '../assets/party-mirror.js';

test('Feet stay planted while a clip shifts the weight, and the hips move instead',()=>{
 const actor=new THREE.Group(),visual=new THREE.Group(),hips=new THREE.Group(),feet=[new THREE.Group(),new THREE.Group()];actor.position.set(4,0,2);actor.rotation.y=1.1;visual.rotation.y=Math.PI;visual.scale.setScalar(1.05);hips.position.y=.95;actor.add(visual);visual.add(hips,...feet);
 const stance=createPlantedFeet(visual,feet,actor),at=o=>o.getWorldPosition(new THREE.Vector3()),step=(slide,on=true)=>{feet[0].position.set(.1+slide,.08,slide*.4);feet[1].position.set(-.1+slide,.08,slide*.4);stance.release(0,0);actor.updateMatrixWorld(true);stance.pose(on,1/30);actor.updateMatrixWorld(true);};
 for(let i=0;i<60;i++)step(0);const foot=at(feet[0]),hip=at(hips);for(let i=0;i<60;i++)step(.05*Math.sin(i/9));step(.05);
 assert.ok(at(feet[0]).distanceTo(foot)<.002,at(feet[0]).distanceTo(foot));assert.ok(at(hips).distanceTo(hip)>.045&&at(hips).distanceTo(hip)<.06);
 for(let i=0;i<120;i++)step(.05,false);assert.ok(at(hips).distanceTo(hip)<1e-6&&visual.position.length()<1e-6,'back to the clip when it is off');
});

test('Reflections stand upside down under the floor, follow clothes that come and go, and add nothing outside',()=>{
 const scene=new THREE.Scene(),person=new THREE.Group(),skirt=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());person.position.set(3,.1,2);skirt.position.y=.7;person.add(skirt);scene.add(person);
 const bone=new THREE.Bone(),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,1,0,.1,1,0,0,1.1,0],3));geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(new Array(12).fill(0),4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));
 const body=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial());body.add(bone);person.add(body);scene.updateMatrixWorld(true);body.bind(new THREE.Skeleton([bone]));
 const mirror=createFloorMirror(scene,.1);scene.add(mirror.group);mirror.gather([person,null]);assert.equal(mirror.count(),2);mirror.group.visible=true;person.position.x=5;bone.rotation.z=.4;scene.updateMatrixWorld(true);body.skeleton.update();
 const [a,b]=mirror.group.children,twin=a.isSkinnedMesh?a:b,plain=a.isSkinnedMesh?b:a,p=new THREE.Vector3().setFromMatrixPosition(plain.matrixWorld);assert.ok(Math.abs(p.y-(.2-.8))<1e-6&&Math.abs(p.x-5)<1e-6);
 const real=body.getVertexPosition(0,new THREE.Vector3()).applyMatrix4(body.matrixWorld),below=twin.getVertexPosition(0,new THREE.Vector3()).applyMatrix4(twin.matrixWorld);assert.ok(Math.abs(below.x-real.x)<1e-5&&Math.abs(below.y-(.2-real.y))<1e-5&&Math.abs(below.z-real.z)<1e-5,'the same bone moves both');
 assert.ok(twin.matrixWorld.determinant()<0,'so the renderer turns its faces the right way out');assert.equal(twin.material,body.material);assert.equal(twin.castShadow,false);
 skirt.visible=false;scene.updateMatrixWorld(true);assert.equal(plain.visible,false);person.remove(skirt);mirror.gather([person]);assert.equal(mirror.count(),1);mirror.gather([]);assert.equal(mirror.count(),0);assert.equal(mirror.group.children.length,0);
});

test('Eyes stay open for the photo, and a face goes back to rest afterwards',async()=>{
 const {createFace,blinkAmount}=await import('../assets/character-face.js'),source=new THREE.Group(),head=new THREE.Group();source.add(head);for(const s of ['L','R'])for(const [n,x,y] of [['Eye',.03,.08],['EyeBlinkTop',.035,.09],['EyeBlinkBottom',.025,.09]]){const b=new THREE.Bone();b.name='Bip01_'+s+n;b.position.set(x,y,s==='L'?.03:-.03);head.add(b);}
 let t=0;while(blinkAmount(t,2)<.99)t+=.01;const face=createFace(source),lid=face.parts.LEyeBlinkTop,rest=lid.position.clone();face.update(.016,t,{seed:2});assert.ok(lid.position.distanceTo(rest)>.003);
 face.update(.016,t,{seed:2,steady:true});assert.ok(lid.position.distanceTo(rest)<.001);face.reset();assert.ok(lid.position.distanceTo(rest)<1e-9&&face.parts.LEye.position.distanceTo(new THREE.Vector3(.03,.08,.03))<1e-9);
});
