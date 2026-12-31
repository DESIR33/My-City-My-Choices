// Every body covers its own distance with the walking and running clips, by leg length and by clip. This reads that
// speed once from the clip itself, so the foot on the ground can stay where it was put down.
import * as THREE from 'three';
const at=new THREE.Vector3(),hip=new THREE.Vector3(),side=new THREE.Vector3(),turn=new THREE.Quaternion(),world=new THREE.Quaternion(),SAMPLES=30,TOUCH=.025;
// Metres per second at which the support foot of `action` stands still, or null if nothing steps.
// Leaves the mixer stopped and the skeleton in the clip's last pose.
export function measureStride({actor,mixer,action,feet}){
 const seconds=action.getClip().duration,ahead=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(world)),frames=[],speeds=[];
 mixer.stopAllAction();action.reset().play();action.setEffectiveWeight(1);
 for(let i=0;i<=SAMPLES;i++){action.time=seconds*i/SAMPLES*.9999;mixer.update(0);actor.updateMatrixWorld(true);frames.push(feet.map(f=>{f.getWorldPosition(at);return {y:at.y,s:at.dot(ahead)};}));}
 mixer.stopAllAction();
 const floor=Math.min(...frames.flat().map(f=>f.y))+TOUCH;
 for(let i=0;i<SAMPLES;i++){const f=frames[i][0].y<frames[i][1].y?0:1,a=frames[i][f],b=frames[i+1][f];if(a.y<=floor&&b.y<=floor)speeds.push((a.s-b.s)*SAMPLES/seconds);}
 const v=speeds.sort((a,b)=>a-b)[speeds.length>>1];return v>.2?v:null;
}
// People speed up with quicker steps first, then also with longer ones. `rate` × `reach` always gives the asked speed.
const EASY=1.15,QUICKER=.55,SLOWEST=.6;
export function paceOf(speed,natural){
 if(!natural)return {rate:null,reach:1};const pace=speed/natural,rate=pace<=EASY?Math.max(SLOWEST,pace):EASY*(pace/EASY)**QUICKER;return {rate,reach:pace/rate};
}
// Lengthens the step by swinging each leg further from the hip. `feet[i]` hangs from `thighs[i]`.
export function createStride({actor,visual,thighs,feet,ankles=feet}){
 const kept=[...thighs,...ankles].map(bone=>({bone,q:new THREE.Quaternion()}));let changed=false;
 const swing=(bone,angle)=>{bone.parent.getWorldQuaternion(world);turn.setFromAxisAngle(side,angle);bone.quaternion.premultiply(world.clone().invert().multiply(turn).multiply(world));};
 const lowest=()=>Math.min(...feet.map(f=>f.getWorldPosition(at).y));
 return {
  // Call before the clip poses the body: an unchanged track is not written again.
  release(){if(!changed)return;for(const {bone,q} of kept)bone.quaternion.copy(q);changed=false;},
  // Call after it, with world matrices current.
  pose(reach){
   if(Math.abs(reach-1)<.01)return;for(const k of kept)k.q.copy(k.bone.quaternion);changed=true;
   actor.getWorldQuaternion(world);const ahead=new THREE.Vector3(0,0,1).applyQuaternion(world);side.set(1,0,0).applyQuaternion(world);const low=lowest();
   thighs.forEach((thigh,i)=>{
    thigh.getWorldPosition(hip);feet[i].getWorldPosition(at).sub(hip);const s=at.dot(ahead),leg=Math.hypot(s,at.y),wide=Math.asin(THREE.MathUtils.clamp(s/leg*reach,-.85,.85)),angle=Math.asin(THREE.MathUtils.clamp(s/leg,-1,1))-wide;
    swing(thigh,angle);thigh.updateWorldMatrix(false,true);swing(ankles[i],-angle);ankles[i].updateWorldMatrix(false,true);
   });
   // Wider steps bring the hips down a little instead of leaving the feet in the air.
   visual.position.y+=(low-lowest())/actor.scale.y;visual.updateMatrixWorld(true);
  }
 };
}
