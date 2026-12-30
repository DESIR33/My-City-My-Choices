// The recorded standing clips are played with the hips held in place, which turns every shift of weight into sliding
// feet. This keeps the feet where they stood and gives the movement back to the hips.
import * as THREE from 'three';
export function createPlantedFeet(visual,feet,actor){
 const at=new THREE.Vector3(),sum=new THREE.Vector3();let home=null,weight=0;
 const middle=()=>{sum.set(0,0,0);for(const foot of feet)sum.add(actor.worldToLocal(foot.getWorldPosition(at)));return sum.divideScalar(feet.length);};
 return {
  // Call after the clip has posed the body and world matrices are current, with `visual` back at its own place.
  pose(on,dt){
   if(!on&&weight<.01){home=null;weight=0;return;}const now=middle();home??=now.clone();weight=THREE.MathUtils.damp(weight,on?1:0,6,dt);
   visual.position.x+=(home.x-now.x)*weight;visual.position.z+=(home.z-now.z)*weight;visual.updateMatrixWorld(true);
  },
  release(x,z){visual.position.x=x;visual.position.z=z;}
 };
}
