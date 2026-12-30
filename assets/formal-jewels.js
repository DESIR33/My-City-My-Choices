import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Ear positions in millimetres, measured relative to the head joint of
// each of the six customizable scans. The two lobes share a profile.
const lobes={
 child:[69,48,12],boy:[69,43,4],mom:[78,51,12],
 maya:[84,50,18],neighbor:[85,51,7],casual:[86,51,9]
};
const stones={
 emerald:0xedffff,ice:0xd5eeff,black:0xf8f5f3,
 amethyst:0xc259aa,ruby:0xed284e,gold:0xffbc54
};
const down=new THREE.Vector3(0,-1,0);

// One draw per ear. The collar, links and faceted pear share the pivot
// at the stud. Their colour changes with the dress without new meshes.
export function dropEarrings(head,model,scale){
 const [x,y,z]=lobes[model];
 const parts=[];
 function set(g,height){
  const piece=g.index?g.toNonIndexed():g;
  piece.deleteAttribute('uv');
  parts.push(piece.translate(0,-height,0));
 }
 set(new THREE.IcosahedronGeometry(.0049,1),0);
 set(new THREE.TorusGeometry(.0033,.00087,5,12),.007);
 set(new THREE.OctahedronGeometry(.0033),.012);
 set(new THREE.TorusGeometry(.0034,.0009,5,12),.016);
 const pear=new THREE.LatheGeometry([[0,-.008],[.0043,-.006],[.0057,-.002],[.0043,.003],[0,.01]]
  .map(([r,h])=>new THREE.Vector2(r,h)),9);
 set(pear,.027);
 const g=mergeGeometries(parts),p=g.attributes.position;
 g.computeVertexNormals();
 const color=new THREE.BufferAttribute(new Float32Array(p.count*3),3);
 g.setAttribute('color',color);
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.43});
 const drops=[-1,1].map(sign=>{
  const mesh=new THREE.Mesh(g,mat);
  mesh.name='Gown earring';
  mesh.position.set(sign*x,y,z).multiplyScalar(.001*scale);
  head.add(mesh);
  return {mesh,previous:new THREE.Vector3(),velocity:new THREE.Vector3(),swing:new THREE.Vector3()};
 });
 let style,lastYaw;
 function wear(next){
  if(style===next)return;
  style=next;lastYaw=undefined;
  for(const {mesh} of drops){
   mesh.visible=!!style;
   mesh.scale.setScalar(scale*(style==='ice'||style==='emerald'?1:.82));
  }
  if(!style)return;
  const metal=new THREE.Color(style==='ruby'||style==='gold'?0xffda89:0xf7f2ea);
  const stone=new THREE.Color(stones[style]);
  for(let i=0;i<p.count;i++){
   const c=p.getY(i)<-.019?stone:metal;
   const light=i%3===1?1.6:.94;
   color.setXYZ(i,c.r*light,c.g*light,c.b*light);
  }
  color.needsUpdate=true;
 }
 const centre=new THREE.Vector3(),relative=new THREE.Vector3(),inverse=new THREE.Quaternion();
 function update(dt,yaw,suspended){
  if(!style)return;
  const reset=suspended||lastYaw===undefined||dt>.2;
  const turn=reset?0:Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw));
  lastYaw=yaw;
  inverse.copy(head.quaternion).invert();
  for(const {mesh,previous,velocity,swing} of drops){
   centre.copy(mesh.position).applyQuaternion(head.quaternion).add(head.position);
   if(reset){
    swing.set(0,0,0);velocity.set(0,0,0);
   }else if(dt>0){
    // Inherit the sideways motion of this ear, including its arc around
    // the head during a pivot. Gravity and damping return the drop to rest.
    relative.subVectors(centre,previous);
    relative.set(relative.x+turn*centre.z,0,relative.z-turn*centre.x);
    swing.addScaledVector(relative,-9/scale).clampLength(0,.51);
    const n=Math.ceil(dt*120),h=dt/n;
    for(let j=0;j<n;j++){
     velocity.addScaledVector(swing,-355*h).multiplyScalar(Math.exp(-9*h));
     swing.addScaledVector(velocity,h);
    }
   }
   previous.copy(centre);
   relative.copy(down).add(swing).normalize().applyQuaternion(inverse);
   mesh.quaternion.setFromUnitVectors(down,relative);
  }
 }
 return {wear,update};
}
