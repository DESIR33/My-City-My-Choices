// Turns a head towards a point in the world, on top of whatever clip is playing, as far as a neck allows.
import * as THREE from 'three';
export function createGaze(head,actor){
 const q=new THREE.Quaternion(),parent=new THREE.Quaternion(),turn=new THREE.Quaternion(),still=new THREE.Quaternion(),at=new THREE.Vector3(),want=new THREE.Vector3(),ahead=new THREE.Vector3(),clip=new THREE.Quaternion();
 // Which way the face points in the head bone's own axes; people are built facing +z.
 const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(q)).applyQuaternion(head.getWorldQuaternion(parent).invert()).normalize();let weight=0,moved=false;
 return {
  // Puts the clip's own pose back. A paused clip does not write its pose again, so turns would add up.
  release(){if(moved)head.quaternion.copy(clip);moved=false;},
  look(target,dt){
   weight=THREE.MathUtils.damp(weight,target?1:0,5,dt);if(!target||weight<.01)return;
   head.updateWorldMatrix(true,false);head.getWorldPosition(at);head.getWorldQuaternion(q);want.subVectors(target,at).normalize();ahead.copy(forward).applyQuaternion(q);
   turn.setFromUnitVectors(ahead,want);const angle=2*Math.acos(Math.min(1,Math.abs(turn.w))),limit=.85;if(angle<.01)return;turn.copy(still.identity().slerp(turn,Math.min(1,limit/angle)*weight*.92));
   clip.copy(head.quaternion);moved=true;head.parent.getWorldQuaternion(parent);head.quaternion.copy(parent.invert().multiply(turn).multiply(q));head.updateMatrixWorld(true);
  }
 };
}
