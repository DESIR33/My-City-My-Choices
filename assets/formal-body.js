import * as THREE from 'three';
import {subdivideSkin} from './tailoring.js';

const {abs}=Math;
const fade=THREE.MathUtils.smoothstep;
const V=()=>new THREE.Vector3();

// Derive the arm axes from the actual bind pose. The scans have different
// forearm lengths, elbow angles and cuffs baked into the hand geometry.
function armProfile(body,joint,side){
 const {bones,boneInverses}=body.skeleton;
 const index=part=>bones.indexOf(joint(side+part));
 const bind=part=>V().setFromMatrixPosition(boneInverses[index(part)].clone().invert())
   .applyMatrix4(body.bindMatrix.clone().invert());
 const wrist=bind('Hand'),elbow=bind('Forearm'),shoulder=bind('UpperArm');
 const axis=wrist.clone().sub(elbow),length=axis.length();
 const upper=elbow.clone().sub(shoulder),span=upper.length();
 axis.normalize();upper.normalize();
 const hand=index('Hand'),arm=index('Forearm');
 const radial=V(),normal=V().crossVectors(axis,upper).normalize();
 return (point,vertex)=>{
  radial.subVectors(point,elbow);
  const forearm=radial.dot(axis)>0;
  const line=forearm?axis:upper;
  const along=radial.dot(line),t=along/(forearm?length:span);
  radial.addScaledVector(line,-along);
  if(radial.lengthSq()>.012||t< -1.2||t>1.19)return;
  vertex.sleeve=t;
  const blend=fade(t,-1.08,-.67)*(1-fade(t,1,1.15));
  if(!blend)return;
  // A gradual deltoid, a small elbow and an oval cross-section tapering
  // from the forearm muscle to the wrist. Keep the fingers fully rigged.
  const radius=.037+.015*fade(-t,.05,.93)+.004*Math.exp(-((t-.25)**2)/.042)
    -.012*fade(t,.25,.96);
  const flatten=radial.dot(normal)*fade(t,.27,1)*.19;
  const skin=radial.clone().addScaledVector(normal,-flatten).setLength(radius)
   .addScaledVector(normal,-flatten*.65);
  point.addScaledVector(radial,-blend).addScaledVector(skin,blend);
  if(t>.77&&t<1.12)vertex.wrist={hand,arm,
   weight:fade(t,.86,1.12),mix:fade(t,.77,.91)*(1-fade(t,1.02,1.12))};
 };
}

function bindWrist(attributes,i,{hand,arm,weight,mix}){
 const {skinIndex:id,skinWeight:w}=attributes;
 const weights=new Map([[hand,mix*weight],[arm,mix*(1-weight)]]);
 for(let j=0;j<4;j++){
  const bone=id.getComponent(i,j);
  weights.set(bone,(weights.get(bone)||0)+(1-mix)*w.getComponent(i,j));
 }
 const best=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
 const sum=best.reduce((s,pair)=>s+pair[1],0);
 for(let j=0;j<4;j++){
  id.setComponent(i,j,best[j]?.[0]??0);
  w.setComponent(i,j,(best[j]?.[1]??0)/sum);
 }
}

// The scans have cuffs and sleeve seams sculpted into the skinned body.
// Relax the raised edges in bind space, welding across UV seams for this
// pass only. Preserve fingers, face and the original outfit mesh.
const linings=new WeakMap();
export function formalBody(source,body,joint,refined){
 if(linings.has(source))return linings.get(source);
 let g=source.clone();
 const base=g.attributes.position,original=g.index.array;
 const arms=[armProfile(body,joint,'L_'),armProfile(body,joint,'R_')];
 // The trousers under a floor-length gown would otherwise poke through
 // a narrow skirt on long strides. Keep the ankles and footwear intact.
 const visible=[];
 const covered=i=>base.getZ(i)<.274&&base.getZ(i)>-.74&&abs(base.getX(i))<.4;
 for(let i=0;i<original.length;i+=3){
  if(!covered(original[i])||!covered(original[i+1])||!covered(original[i+2]))visible.push(original[i],original[i+1],original[i+2]);
 }
 g.setIndex(visible);
 if(!refined)g=subdivideSkin(g);
 const p=g.attributes.position,ix=g.index.array;
 const sleeve=new THREE.BufferAttribute(new Float32Array(p.count).fill(-2),1);
 g.setAttribute('sleeve',sleeve);
 const vertices=new Map(),keys=[];
 for(let i=0;i<p.count;i++){
  const point=V().fromBufferAttribute(p,i),key=point.toArray().map(x=>Math.round(x*1e5)).join(',');
  if(!vertices.has(key)){
   const x=abs(point.x),z=point.z;
   const weight=fade(z,.045,.16)*(1-fade(x,.575,.69))*(1-fade(z,.614,.70)*(1-fade(x,.072,.17)));
   vertices.set(key,{point,next:V(),normal:V(),weight,neighbors:new Set()});
  }
  keys.push(vertices.get(key));
 }
 for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){
  const a=keys[ix[k+j]],b=keys[ix[k+(j+1)%3]];
  a.neighbors.add(b);b.neighbors.add(a);
 }
 const moving=[...vertices.values()].filter(v=>v.weight&&v.neighbors.size);
 for(let pass=0;pass<12;pass++){
  for(const {point,next,weight,neighbors} of moving){
   next.setScalar(0);
   for(const v of neighbors)next.add(v.point);
   next.divideScalar(neighbors.size).lerp(point,1-weight*.55);
  }
  for(const v of moving)v.point.copy(v.next);
 }
 for(const vertex of moving){
  const {point}=vertex;
  if(abs(point.x)>.12)arms[point.x>0?0:1](point,vertex);
  const torso=(1-fade(abs(point.x),.085,.18))*(1-fade(point.z,.48,.64))*fade(point.z,-.13,.14);
  point.y*=1-.32*torso;point.x*=1-.23*torso;
  // Soften the neckline of the scan and model the ridge below the neck.
  const x=abs(point.x);
  const ridge=point.z-.61+.42*x;
  point.y-=.006*Math.exp(-ridge*ridge/.00029)*fade(x,.01,.06)
    *(1-fade(x,.12,.19))*(1-fade(point.y,-.032,.015));
 }
 keys.forEach(({point,sleeve:t,wrist},i)=>{
  p.setXYZ(i,point.x,point.y,point.z);
  if(t!=null)sleeve.setX(i,t);
  if(wrist)bindWrist(g.attributes,i,wrist);
 });
 g.computeVertexNormals();
 const normals=g.attributes.normal,tmp=V();
 keys.forEach(({normal},i)=>normal.add(tmp.fromBufferAttribute(normals,i)));
 keys.forEach(({normal,weight},i)=>{if(weight)normals.setXYZ(i,...normal.normalize().toArray());});
 linings.set(source,g);return g;
}
