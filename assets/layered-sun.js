import * as THREE from 'three';
import {SunLight} from 'three/addons/lights/SunLight.js';
import {SunLightShadow} from 'three/addons/lights/SunLightShadow.js';

// Three's SunLight splits the view into two shadow layers, the first over 50 m
// deep. The city uses three: crisp beside the player, today's detail across the
// street, then long shadows toward the horizon.
export const SHADOW_LAYERS=Object.freeze([18,60,200]);
export const SHADOW_FADE=.1;
// Casters up to this far toward the sun still shade the view (tall towers, low sun).
const CASTER_REACH=260;
const DEFINE='#define SUN_LIGHT_CASCADES 2';

// The layer count is a constant inside Three's shader. Change it before any
// material compiles against a SunLight; return false if the shader has moved on.
export function enableThreeLayers(chunks=THREE.ShaderChunk){
 const wanted=DEFINE.replace('2',SHADOW_LAYERS.length),source=chunks.shadowmap_pars_fragment;
 if(source.includes(wanted))return true;
 if(!source.includes(DEFINE))return false;
 chunks.shadowmap_pars_fragment=source.replace(DEFINE,wanted);return true;
}

// Smallest sphere around a slice of the view, centred on the view axis. It does
// not change as the camera turns, so shadow edges do not crawl.
export function sliceSphere(near,far,tanX,tanY){
 const k=tanX*tanX+tanY*tanY,depth=Math.min(far,(near+far)/2*(1+k));
 return {depth,radius:Math.sqrt(Math.max((far-depth)**2+k*far*far,(near-depth)**2+k*near*near))};
}

// Far layers skip objects too small to leave a visible shadow there.
export const LAYER_MIN_RADIUS=Object.freeze([0,.35,1.2]);
const sphere=new THREE.Sphere();
export class CasterFrustum extends THREE.Frustum{
 constructor(minRadius=0){super();this.minRadius=minRadius;}
 intersectsObject(object){
  if(this.minRadius>0){
   let source=object.boundingSphere;if(source===undefined)source=object.geometry.boundingSphere??(object.geometry.computeBoundingSphere(),object.geometry.boundingSphere);else if(source===null){object.computeBoundingSphere();source=object.boundingSphere;}
   if(sphere.copy(source).applyMatrix4(object.matrixWorld).radius<this.minRadius)return false;
  }
  return super.intersectsObject(object);
 }
}
const direction=new THREE.Vector3(),up=new THREE.Vector3(),centre=new THREE.Vector3(),origin=new THREE.Vector3(),rotation=new THREE.Matrix4(),inverse=new THREE.Matrix4();
export class LayeredSunShadow extends SunLightShadow{
 constructor(){
  super();const count=SHADOW_LAYERS.length;
  while(this._cameras.length<count){this._cameras.push(new THREE.OrthographicCamera());this._matrices.push(new THREE.Matrix4());this._frustums.push(new THREE.Frustum());this._cascadeData.push(new THREE.Vector4());}
  while(this._viewports.length<count)this._viewports.push(new THREE.Vector4());
  this._frustums=LAYER_MIN_RADIUS.map(r=>new CasterFrustum(r));this._viewportCount=count;this._frameExtents.set(count,1);this.reach=1;
 }
 updateMatrices(light,view){
  if(!view?.isPerspectiveCamera)return;
  const count=SHADOW_LAYERS.length,inset=Math.min(.25,(Math.ceil(this.radius)+1)/this.mapSize.x),resolution=this.mapSize.x*(1-2*inset);
  direction.setFromMatrixPosition(light.matrixWorld).normalize();
  up.set(0,1,0);if(Math.abs(direction.y)>.99)up.set(0,0,1);
  rotation.lookAt(direction,origin,up);inverse.copy(rotation).transpose();
  const p=view.projectionMatrix.elements,tanX=1/p[0],tanY=1/p[5];let previous=view.near;
  for(let i=0;i<count;i++){
   const far=Math.max(previous+1e-3,SHADOW_LAYERS[i]*(i?this.reach:1)),near=i?this._cascadeData[i-1].z:previous,slice=sliceSphere(near,far,tanX,tanY);
   this._cascadeData[i].set(i?near:-1e10,far,far-SHADOW_FADE*(far-previous),0);previous=far;
   // Six percent spare covers the camera turning between the alternate-frame updates.
   const texel=2*slice.radius*1.06/(resolution-1),radius=slice.radius*1.06+texel/2;
   centre.set(0,0,-slice.depth).applyMatrix4(view.matrixWorld).applyMatrix4(inverse);
   centre.x=Math.round(centre.x/texel)*texel;centre.y=Math.round(centre.y/texel)*texel;centre.z+=radius+CASTER_REACH;
   const camera=this._cameras[i];camera.position.copy(centre).applyMatrix4(rotation);camera.quaternion.setFromRotationMatrix(rotation);
   camera.left=camera.bottom=-radius;camera.right=camera.top=radius;camera.near=.5;camera.far=2*radius+CASTER_REACH+1;
   camera.coordinateSystem=this.camera.coordinateSystem;camera._reversedDepth=this.camera.reversedDepth;
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   this._viewports[i].set(i+inset,inset,1-2*inset,1-2*inset);
   this._updateMatrix(camera,this._matrices[i],this._frustums[i],this._viewports[i]);
  }
 }
}
export function createLayeredSun({mapSize=2048}={}){
 if(!enableThreeLayers())return null;
 const light=new SunLight(0xffffff,1);light.name='Layered sun';light.shadow.dispose();light.shadow=new LayeredSunShadow();
 light.shadow.mapSize.set(mapSize,mapSize);light.shadow.bias=-.00008;light.shadow.normalBias=.03;light.shadow.radius=2;
 light.castShadow=true;light.visible=false;return light;
}
