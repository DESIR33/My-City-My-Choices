import * as THREE from 'three';
// The soft dark patch under a car. One texture, one material and one square shared by every vehicle; it casts
// nothing and rides with the car, so it is right on bridges, in traffic and at every level of detail.
const SIZE=64,EDGE=.26; // metres the patch reaches past the bodywork
let shared=null;
function patch(){
 if(shared)return shared;
 const data=new Uint8Array(SIZE*SIZE*4);
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  // Distance to a rounded rectangle, so the patch follows a car's outline and not a circle's.
  const u=Math.abs((x+.5)/SIZE*2-1),v=Math.abs((y+.5)/SIZE*2-1),r=.42,dx=Math.max(0,u-(1-r)),dy=Math.max(0,v-(1-r)*1.0),d=Math.hypot(dx,dy)/r,t=Math.max(0,1-d),soft=t*t*(3-2*t);
  data[(y*SIZE+x)*4+3]=Math.round(255*soft);
 }
 const map=new THREE.DataTexture(data,SIZE,SIZE);map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
 const material=new THREE.MeshBasicMaterial({name:'Vehicle contact shadow',color:0x05070a,map,transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});
 shared={geometry:new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material};return shared;
}
export function addVehicleShadow(group,{width,length}){
 const {geometry,material}=patch(),mesh=new THREE.Mesh(geometry,material);mesh.name='Vehicle contact shadow';
 // Tyres meet the road .061 m above the car's own origin; road paint is a centimetre above that.
 mesh.position.y=.076;mesh.scale.set(width+EDGE*2,1,length+EDGE*2);mesh.renderOrder=1;mesh.castShadow=mesh.receiveShadow=false;group.add(mesh);return mesh;
}
