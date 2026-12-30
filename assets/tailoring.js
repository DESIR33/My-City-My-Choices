import * as THREE from 'three';

// The child scan has very few triangles around the waist and knees. Split
// each edge once before skinning. Keep separate UV islands, but displace
// matching seam positions equally so the animated garment stays closed.
const refined=new WeakMap();
export function tailoredBody(source){
 if(refined.has(source))return refined.get(source);
 const g=subdivideSkin(source);
 const points=g.attributes.position.array;
 // The child's bind coordinates run up Z. Shape folds in that space so
 // they follow both the bones and the original scanned colour map.
 const fade=THREE.MathUtils.smoothstep;
 for(let i=0;i<points.length;i+=3){
  const x=points[i],y=points[i+1],z=points[i+2],side=Math.abs(x);
  const shirt=(1-fade(side,.185,.24))*fade(z,.015,.06)*(1-fade(z,.35,.54));
  const jeans=fade(z,-.91,-.79)*(1-fade(z,-.21,-.1));
  const fold=Math.sin(43*z+9*x+1.4*Math.sin(16*x+8*y));
  const radius=shirt*(.009+.005*fold+.006*Math.cos(47*x)*(1-fade(z,.06,.24)));
  points[i]+=radius*x*4;
  points[i+1]+=radius*(y+.035)*7+jeans*.005*Math.sin(72*z+24*x+5*y);
 }
 refined.set(source,g);
 return g;
}

// Split UV islands independently while interpolating the four strongest
// joint weights. Formalwear uses this on just the visible body triangles.
export function subdivideSkin(source){
 const {position,normal,uv,skinIndex,skinWeight}=source.attributes;
 const points=[],normals=[],coords=[],joints=[],weights=[],indices=[],edges=new Map();
 for(let i=0;i<position.count;i++){
  points.push(position.getX(i),position.getY(i),position.getZ(i));
  normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
  coords.push(uv.getX(i),uv.getY(i));
  for(let j=0;j<4;j++){joints.push(skinIndex.getComponent(i,j));weights.push(skinWeight.getComponent(i,j));}
 }
 function split(a,b){
  const key=Math.min(a,b)*position.count+Math.max(a,b);
  if(edges.has(key))return edges.get(key);
  const id=points.length/3;
  edges.set(key,id);
  for(const [values,n] of [[points,3],[normals,3],[coords,2]]){
   for(let k=0;k<n;k++)values.push((values[a*n+k]+values[b*n+k])*.5);
  }
  const blend=new Map();
  for(const v of [a,b])for(let j=4*v;j<4*v+4;j++)blend.set(joints[j],(blend.get(joints[j])||0)+weights[j]);
  const best=[...blend].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,4);
  const sum=best.reduce((s,pair)=>s+pair[1],0);
  for(let k=0;k<4;k++){joints.push(best[k]?.[0]??0);weights.push((best[k]?.[1]??0)/sum);}
  return id;
 }
 const ix=source.index.array;
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i],b=ix[i+1],c=ix[i+2],ab=split(a,b),bc=split(b,c),ca=split(c,a);
  indices.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
 }
 const g=new THREE.BufferGeometry();
 for(const [key,arr,n] of [['position',points,3],['normal',normals,3],['uv',coords,2],['skinWeight',weights,4]])g.setAttribute(key,new THREE.Float32BufferAttribute(arr,n));
 g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
 g.setIndex(indices);
 g.normalizeNormals();
 return g;
}

// Weld only the neighbourhood used for sculpting. The original UV seams,
// materials and four bone weights per vertex remain independent.
export function skinSurface(g){
 const p=g.attributes.position,ix=g.index.array,vertices=new Map(),keys=[];
 for(let i=0;i<p.count;i++){
  const point=new THREE.Vector3().fromBufferAttribute(p,i);
  const key=point.toArray().map(x=>Math.round(x*1e5)).join(',');
  if(!vertices.has(key))vertices.set(key,{point,next:new THREE.Vector3(),normal:new THREE.Vector3(),neighbors:new Set(),faces:0});
  keys.push(vertices.get(key));
 }
 for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){
  const a=keys[ix[k+j]],b=keys[ix[k+(j+1)%3]];
  a.neighbors.add(b);b.neighbors.add(a);a.faces++;
 }
 const surface=[...vertices.values()].filter(v=>v.faces);
 // Boundary vertices have one fewer incident triangle than neighbours.
 // Keep the open neck loop on the exact shared head/body bind positions.
 for(const v of surface)v.boundary=v.faces!==v.neighbors.size;
 function relax(passes){
  const moving=surface.filter(v=>!v.boundary&&v.weight>0);
  for(let pass=0;pass<passes;pass++){
   for(const {point,next,weight,neighbors} of moving){
    next.setScalar(0);
    for(const v of neighbors)next.add(v.point);
    next.divideScalar(neighbors.size).lerp(point,1-weight);
   }
   for(const v of moving)v.point.copy(v.next);
  }
 }
 function finish(){
  const n=g.attributes.normal,tmp=new THREE.Vector3(),original=n.array.slice();
  keys.forEach(({point},i)=>p.setXYZ(i,point.x,point.y,point.z));
  g.computeVertexNormals();
  keys.forEach(({normal},i)=>normal.add(tmp.fromBufferAttribute(n,i)));
  keys.forEach(({normal,boundary,weight},i)=>{
   if(boundary||!weight)n.setXYZ(i,original[i*3],original[i*3+1],original[i*3+2]);
   else if(normal.lengthSq()>1e-10){normal.normalize();n.setXYZ(i,normal.x,normal.y,normal.z);}
  });
 }
 return {surface,keys,relax,finish};
}

const heads=new WeakMap();
export function refinedHead(source){
 if(heads.has(source))return heads.get(source);
 const g=subdivideSkin(source),{surface,relax,finish}=skinSurface(g);
 for(const v of surface){
  // Limit relaxation on small features like the lip margin and eyelids.
  let span=0;
  for(const q of v.neighbors)span+=q.point.distanceTo(v.point);
  v.weight=.42*THREE.MathUtils.smoothstep(span/v.neighbors.size,.003,.017);
 }
 relax(2);finish();
 heads.set(source,g);
 return g;
}

// Bind-space flutter at the lower edge. Keep the shoulders fixed. The
// resulting surface is then skinned by Three's regular animation pipeline.
const vertex=`
 vClothRest=position;
 float loose=(1.0-smoothstep(.165,.225,abs(position.x)))*smoothstep(.01,.05,position.z)*(1.0-smoothstep(.08,.38,position.z));
 transformed.y+=loose*(.0025+.009*clothMotion.y)*sin(clothMotion.x+position.x*16.0+position.z*7.0);
 transformed.x+=loose*.004*clothMotion.y*cos(clothMotion.x*.5);
`;
const fragment=`
 // Hem binding and dyed yarns stay attached in a turn. Fade the weave as
 // its projected spacing drops below a pixel to avoid moving moiré.
 vec3 rest=vClothRest;
 float knitted=shirtRegion,denim=pantsRegion,footwear=region.g*(1.0-denim);
 float grain=(rest.x+rest.z*.63+rest.y*.47)*117.0;
 float yarn=sin(6.2831853*grain)*(1.0-smoothstep(.16,.52,fwidth(grain)));
 float crease=sin(43.0*rest.z+9.0*rest.x+1.4*sin(16.0*rest.x+8.0*rest.y));
 float lower=1.0-smoothstep(.08,.36,rest.z);
 float seam=1.0-smoothstep(.004,.009,abs(rest.z-.093));
 float cuff=1.0-smoothstep(.004,.012,abs(rest.z+.83));
 float ridge=sin(72.0*rest.z+24.0*rest.x+5.0*rest.y);
 float band=fract((rest.z+.012*sin(rest.x*15.0))*9.0);
 float edge=max(.012,fwidth(rest.z)*5.0);
 float stripe=1.0-smoothstep(.16-edge,.16+edge,abs(band-.5));
 vec3 cotton=avatarShirt*clothShade.x;
 cotton=mix(cotton,vec3(.78,.81,.73)*clothShade.x,avatarTopPattern*stripe);
 cotton*=1.0+.052*yarn+lower*(.115*crease-.19*seam);
 if(dressStyle>0){
  // Carry the motif and sleeve piping onto the existing skinned bodice.
  vec2 printUV=vec2(rest.x*11.,rest.z*10.);
  printUV.x+=.5*mod(floor(printUV.y),2.);
  vec2 motif=fract(printUV)-.5;
  float radial=length(motif),angle=atan(motif.y,motif.x);
  float flower=dressStyle==1?.17+.085*cos(angle*5.):.073/cos(1.32-abs(mod(angle+.62832,1.25664)-.62832));
  float aa=max(.005,fwidth(radial));
  float printInk=(1.-smoothstep(flower-aa,flower+aa,radial))*(1.-smoothstep(.15,.45,aa));
  float placket=(1.-smoothstep(.009,.015,abs(rest.x)))*step(rest.y,0.);
  float button=1.-smoothstep(.006,.011,length(vec2(rest.x,mod(rest.z,.087)-.04)));
  float trim=dressStyle<=2?printInk:(.21*placket+button*step(rest.y,0.));
  cotton=mix(cotton,dressTrim*clothShade.x,clamp(trim,0.,1.));
  float sleeve=smoothstep(.156,.206,abs(rest.x))*(1.-smoothstep(.61,.635,abs(rest.x)))*(1.-region.b);
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarShirt*clamp(clothShade.z,.42,1.4),sleeve);
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,cotton,knitted);
 diffuseColor.rgb*=1.0+denim*(.075*yarn+.065*ridge-.18*cuff);
 float outsole=1.0-smoothstep(-.986,-.972,rest.z);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.49)*clothShade.z,footwear*outsole*.86);
`;
export function tailorShader(shader,motion){
 shader.uniforms.clothMotion=motion;
 shader.vertexShader='uniform vec2 clothMotion; varying vec3 vClothRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+vertex);
 shader.fragmentShader='uniform int dressStyle; uniform vec3 dressTrim; varying vec3 vClothRest;\n'+shader.fragmentShader
  .replace('personSkin=region.b;', 'personSkin=region.b;'+fragment)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.87+.055*yarn,knitted+denim);roughnessFactor=mix(roughnessFactor,.56,footwear);');
}

// Blend a short adjustment over the shipped idle clip. Work in actor space
// so facing another direction or orbiting the camera cannot twist the arms.
export function fittingGesture(actor,data,slot,time){
 if(!slot||time>=1.05||data.resting||data.seated||data.riding)return;
 const blend=THREE.MathUtils.smoothstep(time,0,.4)*(1-THREE.MathUtils.smoothstep(time,.59,1.05));
 const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
 function aim(bone,child,x,y,z){
  if(!bone||!child)return;
  const target=new THREE.Vector3(x,y,z).normalize().applyQuaternion(rotation)
   .applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  // Preserve the twist of the current animation.
  const from=child.position.clone().normalize().applyQuaternion(bone.quaternion);
  const goal=new THREE.Quaternion().setFromUnitVectors(from,target).multiply(bone.quaternion);
  bone.quaternion.slerp(goal,blend);
 }
 const bone=name=>data.source.getObjectByName('Bip02_'+name);
 const head=bone('Head');
 if(head){
  const axis=new THREE.Vector3(1,0,0).applyQuaternion(rotation)
   .applyQuaternion(head.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  head.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,blend*(slot==='hat'?.07:slot==='shoes'?.39:.22)));
 }
 if(slot==='shoes')return;
 for(const s of [1,-1]){
  const side=s>0?'L_':'R_',upper=bone(side+'UpperArm'),fore=bone(side+'Forearm'),hand=bone(side+'Hand');
  if(slot==='hat'){
   aim(upper,fore,s*.12,.04,.16);aim(fore,hand,-s*.116,.142,-.069);
  }else if(slot==='backpack'){
   aim(upper,fore,s*.102,-.18,.037);aim(fore,hand,-s*.09,.151,.085);
  }else if(data.appearance.garment?.gown){
   // Sweep the hands over the outside of the skirt during a fitting.
   aim(upper,fore,s*.122,-.164,.066);aim(fore,hand,-s*.009,-.114,.164);
  }else{
   aim(upper,fore,s*.07,-.19,.063);
   aim(fore,hand,-s*.069,slot==='bottom'?-.17:-.117,.067);
  }
 }
}
