import * as THREE from 'three';
import {subdivideSkin,skinSurface} from './tailoring.js';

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
  // Keep a slight hollow below the deltoid and the bony edge of the
  // elbow. A uniform radius here reads as a sharp cylinder when bent.
  const upperArm=fade(-t,.04,.56);
  const deltoid=Math.exp(-((t+.79)**2)/.026);
  const forearmMuscle=Math.exp(-((t-.26)**2)/.052);
  const radius=.035+.011*upperArm+.006*deltoid+.005*forearmMuscle-.010*fade(t,.27,.96);
  const flatten=radial.dot(normal)*(.095*upperArm+.19*fade(t,.27,1));
  const skin=radial.clone().addScaledVector(normal,-flatten).setLength(radius)
   .addScaledVector(normal,-flatten*.65);
  point.addScaledVector(radial,-blend).addScaledVector(skin,blend);
  if(t>.77&&t<1.12)vertex.wrist={hand,arm,outward:skin.normalize(),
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
 const p=g.attributes.position;
 const sleeve=new THREE.BufferAttribute(new Float32Array(p.count).fill(-2),1);
 g.setAttribute('sleeve',sleeve);
 const {surface,keys,relax,finish}=skinSurface(g);
 for(const v of surface){
  const x=abs(v.point.x),z=v.point.z;
  v.weight=.55*fade(z,.045,.16)*(1-fade(x,.575,.69))*(1-fade(z,.614,.70)*(1-fade(x,.072,.17)));
 }
 relax(12);
 for(const vertex of surface){
  if(vertex.boundary&&vertex.point.z>.46)continue;
  const {point}=vertex;
  if(abs(point.x)>.54){
   // Round the phalanges lightly and soften the raised cuff after
   // reshaping, without shrinking the tips of the fingers.
   vertex.weight=.06*fade(point.z,-.055,.045);
  }else if(!vertex.weight)continue;
  if(abs(point.x)>.12)arms[point.x>0?0:1](point,vertex);
  const torso=(1-fade(abs(point.x),.085,.18))*(1-fade(point.z,.48,.64))*fade(point.z,-.13,.14);
  const waist=(1-fade(point.z,.34,.46))*(1-fade(abs(point.x),.14,.215));
  point.y*=1-.32*torso-.10*waist;point.x*=1-.23*torso-.086*waist;
  // Soften the neckline of the scan and model the ridge below the neck.
  const x=abs(point.x);
  const ridge=point.z-.611-.27*x+.98*x*x;
  const shoulder=fade(x,.09,.165)*(1-fade(x,.20,.295))*fade(point.z,.478,.625);
  point.z+=.011*shoulder;
  point.x+=Math.sign(point.x)*.005*shoulder;
  point.y-=.008*Math.exp(-ridge*ridge/.00026)*fade(x,.01,.06)
    *(1-fade(x,.12,.19))*(1-fade(point.y,-.032,.015));
 }
 for(const v of surface){
  v.weight=v.wrist?.41:v.weight;
  if(abs(v.point.x)<.535)v.weight*=.08;
 }
 relax(3);
 finish();
 keys.forEach(({sleeve:t,wrist},i)=>{
  // Beyond the wrist, keep the entire hand on the far side of the
  // cuff. Interpolating back to the torso sentinel paints lace on thumbs.
  if(t!=null)sleeve.setX(i,t);
  else if(abs(p.getX(i))>.53)sleeve.setX(i,1.3);
  if(wrist){
   bindWrist(g.attributes,i,wrist);
   // Use the oval wrist profile through the folded-back sleeve rim.
   // Its original inward-facing triangles give a false line under light.
   const n=g.attributes.normal;
   const smooth=V().fromBufferAttribute(n,i).lerp(wrist.outward,wrist.mix).normalize();
   n.setXYZ(i,smooth.x,smooth.y,smooth.z);
  }
 });
 linings.set(source,g);return g;
}
