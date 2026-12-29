import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {COMMUNITY_ROADS} from './world-rules.js';
import {dressedHomes,homeLayout} from './home-exteriors.js';
// New look on computers: street lamps on the utility poles, and light falling from the lamps the homes already
// have. Nothing here is a light source to the renderer. Each patch brightens what is already drawn behind it, so
// brick stays brick and grass stays grass. The four shared street lights (city-atmosphere.js) take over from the
// patches near the player, which is what lights people and cars.
export const LAMP=Object.freeze({y:7.35,reach:2.7,near:20,far:31});
const WALL=.17,WARM=[1,.52,.17],SODIUM=[1,.63,.3];
// Poles stand beside the road; a lamp leans out over it. Poles close to an older lamp stay bare.
export function planPoleLamps(poles,existing=[],roads=COMMUNITY_ROADS){
 const level=roads.filter(r=>r.z1===r.z2&&r.x2-r.x1>100).map(r=>r.z1),lamps=[];
 for(const p of poles){
  let dx=0,dz=0;const z=level.find(v=>Math.abs(p.z-v)<14&&p.x<-130);
  if(z!==undefined)dz=Math.sign(z-p.z);else dx=Math.sign((p.x<0?-60:60)-p.x);
  if(!dx&&!dz)continue;const lamp={x:p.x+dx*LAMP.reach,z:p.z+dz*LAMP.reach,poleX:p.x,poleZ:p.z,dx,dz};
  if(existing.some(e=>Math.hypot(e.x-lamp.x,e.z-lamp.z)<15))continue;lamps.push(lamp);
 }
 return lamps;
}
// Patches: centre, size, facing ('up' or a wall direction), strength, and the lamp they belong to if any.
export function planPatches(lamps,homes=dressedHomes(),ground=()=>.06){
 const out=[];
 for(const [i,l] of lamps.entries())out.push({x:l.x+l.dx*2.2,y:ground(l.x,l.z)+.18,z:l.z+l.dz*2.2,w:l.dx?19:27,h:l.dx?27:19,up:true,power:11,tint:SODIUM,lamp:i});
 for(const h of homes){
  const s=h.heading===0?1:-1,L=homeLayout(h),front=h.d/2,at=(x,z)=>[h.x+s*x,h.z+s*z];
  // The lanterns home-exteriors.js hangs: by the garage, by the front door and by the back door.
  for(const [u,face] of [[L.garageX-3.32,1],[L.doorX+1.16,1],[L.rearDoorX+1.16,-1]]){
   const [x,z]=at(u,face*(front+WALL+.1));out.push({x,y:2,z,w:3.1,h:3.7,s:s*face,power:15,tint:WARM});
   const [gx,gz]=at(u,face*(front+1.5));out.push({x:gx,y:.33,z:gz,w:5,h:4.4,up:true,power:9,tint:WARM});
  }
  const [x,z]=at(L.doorX,front+WALL+.1);out.push({x,y:1.75,z,w:3.6,h:3.6,s,power:12,tint:WARM});
 }
 return out;
}
export function createPatchMaterial(){
 return new THREE.ShaderMaterial({name:'Lamp light on surfaces',transparent:true,depthWrite:false,toneMapped:false,fog:false,side:THREE.DoubleSide,
  // Result = what is there x (1 + light), like more light on the same surface.
  blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
  uniforms:{night:{value:0},eye:{value:new THREE.Vector2()},near:{value:LAMP.near},far:{value:LAMP.far}},
  vertexShader:`attribute vec4 light;attribute vec3 owner;uniform vec2 eye;uniform float near,far;varying vec2 vAt;varying vec3 vLight;
void main(){vAt=uv*2.-1.;float handed=owner.z>.5?smoothstep(near,far,distance(owner.xy,eye)):1.;vLight=light.rgb*light.a*handed;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float night;varying vec2 vAt;varying vec3 vLight;
void main(){float r=min(1.,dot(vAt,vAt)),fall=(1.-r)*(1.-r)/(1.+r*3.);gl_FragColor=vec4(vLight*fall*night,1.);}`});
}
function lampGeometry(){
 // Along +z from the pole: a rising arm, a flat head and its lens.
 const y=LAMP.y,r=LAMP.reach,curve=new THREE.CatmullRomCurve3([[0,-.75,.1],[0,-.2,.7],[0,.06,1.6],[0,.08,r-.3]].map(([a,b,c])=>new THREE.Vector3(a,y+b,c)));
 const arm=new THREE.TubeGeometry(curve,18,.034,8),brace=new THREE.BoxGeometry(.12,.34,.09).translate(0,y-.72,.13);
 const head=new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI/2).scale(.15,.13,.36).translate(0,y+.03,r),rim=new THREE.CylinderGeometry(1,1,.05,18).scale(.155,1,.365).translate(0,y+.015,r);
 const lens=new THREE.SphereGeometry(1,14,8,0,Math.PI*2,Math.PI/2,Math.PI/2).scale(.115,.075,.25).translate(0,y-.008,r+.03);
 return {metal:mergeGeometries([arm,brace,head,rim]),lens};
}
export function createNeighborhoodNight({scene,atmosphere,groundHeight,streetLife}){
 let group=null,patches=null,lens=null;
 function build(){
  const poles=streetLife.entries.filter(e=>!e.hidden&&/^(pole|transformer)$/.test(e.item.model)).map(e=>e.item),lamps=planPoleLamps(poles,atmosphere.streetLamps);
  group=new THREE.Group();group.name='Neighborhood night lights';group.userData.cameraIgnore=true;
  const shape=lampGeometry(),metal=new THREE.MeshStandardMaterial({name:'Street lamp metal',color:0x8b9194,metalness:.7,roughness:.48});
  lens=new THREE.MeshStandardMaterial({name:'Street lamp lens',color:0xf2ead8,emissive:0xffc98a,emissiveIntensity:.05,roughness:.3});atmosphere.registerGlow(lens,{day:.04,night:9,color:0xffc98a});
  const at=new THREE.Matrix4(),turn=new THREE.Matrix4(),size=new THREE.Vector3();
  for(const [geometry,material] of [[shape.metal,metal],[shape.lens,lens]]){const m=new THREE.InstancedMesh(geometry,material,lamps.length);m.name=material.name;m.castShadow=material===metal;m.userData.grassIgnore=true;
   lamps.forEach((l,i)=>m.setMatrixAt(i,at.makeRotationY(Math.atan2(l.dx,l.dz)).setPosition(l.poleX,groundHeight(l.poleX,l.poleZ),l.poleZ)));m.computeBoundingSphere();group.add(m);}
  const list=planPatches(lamps,undefined,groundHeight),quad=new THREE.PlaneGeometry(1,1),light=new Float32Array(list.length*4),owner=new Float32Array(list.length*3);
  patches=new THREE.InstancedMesh(quad,createPatchMaterial(),list.length);patches.name='Lamp light on surfaces';patches.renderOrder=3;patches.castShadow=patches.receiveShadow=false;patches.userData.grassIgnore=true;patches.raycast=()=>{};
  list.forEach((p,i)=>{turn.makeRotationX(p.up?-Math.PI/2:0);at.makeRotationY(p.up||p.s>0?0:Math.PI).multiply(turn).scale(size.set(p.w,p.h,1)).setPosition(p.x,p.y,p.z);patches.setMatrixAt(i,at);light.set([...p.tint,p.power],i*4);if(p.lamp!=null)owner.set([lamps[p.lamp].x,lamps[p.lamp].z,1],i*3);});
  quad.setAttribute('light',new THREE.InstancedBufferAttribute(light,4));quad.setAttribute('owner',new THREE.InstancedBufferAttribute(owner,3));patches.computeBoundingSphere();group.add(patches);
  scene.add(group);atmosphere.setExtraLamps(lamps.map(l=>({x:l.x,y:groundHeight(l.x,l.z)+LAMP.y-.1,z:l.z,groundY:groundHeight(l.x,l.z),fade:[LAMP.near,LAMP.far]})));
 }
 // Follows the street props: same switch, same loading.
 function update(p){
  const on=!!streetLife?.active&&!!streetLife.group;if(on&&!group)build();if(!group)return;
  group.visible=on;const night=on?atmosphere.sample.night:0;patches.visible=night>.02&&!atmosphere.indoors;patches.material.uniforms.night.value=night;patches.material.uniforms.eye.value.set(p.x,p.z);
 }
 return {update,get group(){return group;}};
}
