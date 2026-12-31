import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
const {measureStride,paceOf,createStride}=await import('../assets/stride.js');
// Two straight .8 m legs that swing evenly: a triangle wave gives a steady support foot at a speed we can work out.
function walker(swing=.32,seconds=1.2){
 const actor=new THREE.Group(),visual=new THREE.Group(),hips=new THREE.Bone(),thighs=[],feet=[];actor.add(visual);visual.add(hips);hips.position.y=.88;
 for(const side of [-1,1]){const thigh=new THREE.Bone(),foot=new THREE.Bone();thigh.name=side<0?'Bip01 L Thigh':'Bip01 R Thigh';thigh.position.x=side*.1;foot.position.y=-.8;hips.add(thigh);thigh.add(foot);thighs.push(thigh);feet.push(foot);}
 const q=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),a).toArray(),times=[0,seconds/2,seconds];
 const clip=new THREE.AnimationClip('walk',seconds,thighs.map((t,i)=>{const s=i?1:-1;return new THREE.QuaternionKeyframeTrack(t.uuid+'.quaternion',times,[...q(-s*swing),...q(s*swing),...q(-s*swing)]);}));
 // The foot coming forward is lifted, so there is always one support foot.
 clip.tracks.push(...feet.map((f,i)=>new THREE.VectorKeyframeTrack(f.uuid+'.position',[0,seconds/4,seconds/2,seconds*3/4,seconds],i?[0,-.8,0,0,-.8,0,0,-.8,0,0,-.62,0,0,-.8,0]:[0,-.8,0,0,-.62,0,0,-.8,0,0,-.8,0,0,-.8,0])));
 const mixer=new THREE.AnimationMixer(actor),action=mixer.clipAction(clip);return {actor,visual,thighs,feet,mixer,action,speed:4*swing*.8/seconds};
}

test('A body\'s own walking speed is read from its animation, whatever way it faces',()=>{
 for(const [turn,scale] of [[0,1],[1.1,1],[2.6,.75]]){const w=walker();w.actor.rotation.y=turn;w.actor.position.set(40,2,-9);w.actor.scale.setScalar(scale);const v=measureStride(w);assert.ok(Math.abs(v-w.speed*scale)<w.speed*.08,`${v} against ${w.speed*scale}`);}
 const still=walker(0);assert.equal(measureStride(still),null,'a clip without steps has no stride');
});

test('A quicker pace is shared between faster and longer steps, and always adds up',()=>{
 let last={rate:0,reach:0};for(let v=.7;v<5;v+=.1){const p=paceOf(v,1);assert.ok(Math.abs(p.rate*p.reach-v)<1e-9);assert.ok(p.rate>=last.rate&&p.reach>=last.reach-1e-9);last=p;}
 assert.deepEqual(paceOf(1.1,1),{rate:1.1,reach:1});const walk=paceOf(2.1,.99),run=paceOf(4.8,2.4);assert.ok(walk.rate<1.7&&run.rate<1.7,'no scurrying');assert.ok(walk.reach<1.4&&run.reach<1.4);
 assert.ok(paceOf(.2,1).rate>=.6);assert.deepEqual(paceOf(1,null),{rate:null,reach:1});
});

test('Longer steps keep the support foot still, keep the foot level and leave the pose as it was',()=>{
 for(const speed of [.9,1.1,1.6]){
  const w=walker(),natural=measureStride(w),pace=paceOf(speed,natural),stride=createStride(w),floor=[];w.action.reset().play();let slide=0,plain=0,n=0,before=null;
  for(let i=0;i<240;i++){
   w.actor.position.z+=speed/60;stride.release();w.visual.position.y=0;w.action.setEffectiveTimeScale(pace.rate);w.mixer.update(1/60);w.actor.updateMatrixWorld(true);
   const raw=w.thighs.map(t=>t.quaternion.clone());stride.pose(pace.reach);w.actor.updateMatrixWorld(true);
   const at=w.feet.map(f=>f.getWorldPosition(new THREE.Vector3())),low=at[0].y<at[1].y?0:1;floor.push(at[low].y);
   for(const f of w.feet){const up=new THREE.Vector3(0,1,0).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion()));assert.ok(up.y>.9);}
   if(before?.low===low){slide+=Math.abs(at[low].z-before.at[low].z)*60;n++;}before={low,at};
   stride.release();w.thighs.forEach((t,k)=>assert.ok(t.quaternion.equals(raw[k])));
  }
  assert.ok(slide/n<speed*.12,`${(slide/n).toFixed(3)} m/s at ${speed}`);assert.ok(Math.max(...floor)-Math.min(...floor)<.07);
 }
});
