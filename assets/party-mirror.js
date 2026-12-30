// People reflected in the marble, the same way the room is: drawn again upside down under the see-through floor.
// Each reflection shares its original's geometry, material and skeleton, so it moves by itself.
import * as THREE from 'three';
export function createFloorMirror(scene,floor){
 const group=new THREE.Group(),flip=new THREE.Matrix4().makeScale(1,-1,1).setPosition(0,2*floor,0),twins=new Map();group.name='People in the marble';group.visible=false;
 const shown=o=>{for(;o&&o!==scene;o=o.parent)if(!o.visible)return false;return !!o;};
 // Runs with every render, after which nothing can be a frame behind.
 function follow(){
  for(const [o,twin] of twins){
   if(!(twin.visible=shown(o)))continue;twin.geometry=o.geometry;twin.material=o.material;
   if(o.isSkinnedMesh){twin.skeleton=o.skeleton;twin.matrixWorld.multiplyMatrices(flip,o.bindMatrix);twin.bindMatrixInverse.copy(o.bindMatrix).invert();twin.bindMatrix.copy(o.bindMatrix);}
   else{o.updateWorldMatrix(true,false);twin.matrixWorld.multiplyMatrices(flip,o.matrixWorld);}
  }
 }
 group.updateMatrixWorld=()=>{if(group.visible)follow();};
 return {group,
  // Looks for people, clothes and hair that arrived or went since last time.
  gather(roots){
   const found=new Set();for(const root of roots)root?.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)found.add(o);});
   for(const [o,twin] of twins)if(!found.has(o)){twin.removeFromParent();twins.delete(o);}
   for(const o of found)if(!twins.has(o)){
    const twin=o.isSkinnedMesh?new THREE.SkinnedMesh(o.geometry,o.material):new THREE.Mesh(o.geometry,o.material);if(o.isSkinnedMesh){twin.bindMode=THREE.DetachedBindMode;twin.frustumCulled=false;}
    // The same shadow flag keeps the shared material on one shader.
    twin.receiveShadow=o.receiveShadow;twin.matrixAutoUpdate=twin.matrixWorldAutoUpdate=false;twin.userData.cameraIgnore=true;twins.set(o,twin);group.add(twin);
   }
  },
  count:()=>twins.size};
}
