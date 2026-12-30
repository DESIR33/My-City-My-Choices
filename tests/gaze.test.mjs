import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createGaze} from '../assets/gaze.js';
const rig=()=>{const actor=new THREE.Group(),neck=new THREE.Group(),head=new THREE.Group();actor.position.set(5,0,3);actor.rotation.y=.8;neck.position.y=1.4;neck.rotation.set(.3,0,1.2);head.position.y=.1;head.rotation.set(-.2,.4,-1);actor.add(neck);neck.add(head);actor.updateMatrixWorld(true);return {actor,head};};
const facing=(head,local)=>local.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
test('A head turns to a nearby face, not past what a neck allows, and never winds up while the clip is paused',()=>{
 const {actor,head}=rig(),local=new THREE.Vector3(Math.sin(.8),0,Math.cos(.8)).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert()),clip=head.quaternion.clone(),gaze=createGaze(head,actor),eyes=head.getWorldPosition(new THREE.Vector3());
 const near=eyes.clone().add(new THREE.Vector3(Math.sin(1.2),-.1,Math.cos(1.2)).multiplyScalar(2)),want=near.clone().sub(eyes).normalize(),before=facing(head,local).angleTo(want);
 let last;for(let i=0;i<120;i++){gaze.release();assert.ok(head.quaternion.angleTo(clip)<1e-6);gaze.look(near,1/30);last=facing(head,local).angleTo(want);}
 assert.ok(before>.35&&last<.06,before+' '+last);
 const behind=eyes.clone().add(new THREE.Vector3(Math.sin(.8+3),0,Math.cos(.8+3)));for(let i=0;i<60;i++){gaze.release();gaze.look(behind,1/30);}assert.ok(facing(head,local).angleTo(new THREE.Vector3(Math.sin(.8),0,Math.cos(.8)))<.95);
 for(let i=0;i<120;i++){gaze.release();gaze.look(null,1/30);}assert.ok(head.quaternion.angleTo(clip)<1e-6,'back to the clip');
});
