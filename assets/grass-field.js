import * as THREE from 'three';
import {foliageWind} from './foliage-wind.js';
import {TURF} from './ground-detail.js';
// Grass blades around the player. Blades wrap around the camera on the graphics
// card, so walking uploads nothing. A picture taken from above says where lawn
// is, which keeps blades off every path, road, porch and flower bed.
export const GRASS_RINGS=Object.freeze([{size:20,count:100000,height:.135,width:.0115},{size:52,count:120000,height:.15,width:.028}]);
const MASK_LAYER=9,GRASS_LAYER=10,MASK_SIZE=2048;
export const MASK_SPAN=120;
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

export function bladeGeometry(count,seed=7){
 const g=new THREE.InstancedBufferGeometry(),r=seeded(seed),place=new Float32Array(count*4);
 g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.4,.45,0,.4,.45,0,0,1,0],3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,1,2,2,1,3,2,3,4]);
 for(let i=0;i<place.length;i++)place[i]=r();g.setAttribute('blade',new THREE.InstancedBufferAttribute(place,4));g.instanceCount=count;return g;
}
// Which meshes appear in the picture from above, and which of them are lawn.
export function lawnRole(object){
 if(!object.isMesh)return null;const m=object.material;if(!m||Array.isArray(m)||m.transparent||m.isMeshBasicMaterial||object.userData.grassIgnore)return null;
 return m.userData?.surfaceKind==='grass'?'grass':'solid';
}
const skipTree=o=>o.userData.character||o.userData.vehicleId!=null||o.userData.vehicleVisual||o.userData.twoWheeler||o.userData.grassIgnore;
const maskMaterial=lawn=>new THREE.ShaderMaterial({side:THREE.DoubleSide,depthFunc:THREE.LessEqualDepth,toneMapped:false,
 vertexShader:`varying float vY;void main(){vec4 p=vec4(position,1.0);
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
p=modelMatrix*p;vY=p.y;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying float vY;void main(){gl_FragColor=vec4(${lawn?'1.0':'0.0'},vY,0.0,1.0);}`});

export function createGrassField({scene,renderer,groundLevel=()=>0}){
 const group=new THREE.Group();group.name='New look grass';group.userData.grassIgnore=true;group.userData.cameraIgnore=true;
 const uniforms={grassMask:{value:null},grassMaskAt:{value:new THREE.Vector3(0,0,MASK_SPAN)},grassCentre:{value:new THREE.Vector2()},grassPlayer:{value:new THREE.Vector3()},...foliageWind};
 const meshes=GRASS_RINGS.map((ring,i)=>{
  const material=new THREE.MeshStandardMaterial({name:'Grass blades',color:0xffffff,roughness:.82,side:THREE.DoubleSide}),own={grassRing:{value:new THREE.Vector4(ring.size,ring.height,ring.width,i?GRASS_RINGS[i-1].size:0)}};
  material.customProgramCacheKey=()=>'grass-blades-v2';
  material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms,own);
   shader.vertexShader=`attribute vec4 blade;uniform sampler2D grassMask;uniform vec3 grassMaskAt;uniform vec2 grassCentre;uniform vec3 grassPlayer;uniform vec4 grassRing;uniform float foliageWindTime;uniform float foliageWindStrength;
varying vec4 vBlade;varying vec2 vTurf;
`+TURF+shader.vertexShader.replace('#include <beginnormal_vertex>',`
vec2 grassAt=grassCentre+mod(blade.xy*grassRing.x-grassCentre+grassRing.x*.5,grassRing.x)-grassRing.x*.5;
// Blades gather into tufts instead of standing evenly.
vec2 tuftCell=floor(grassAt/.17);grassAt=mix(grassAt,(tuftCell+.2+.6*gdHash2(tuftCell))*.17,.5*gdHash(tuftCell+5.3));vec3 turf=gdTurf(grassAt);
vec2 grassUv=(grassAt-grassMaskAt.xy)/grassMaskAt.z+.5;
vec4 grassHere=textureLod(grassMask,vec2(grassUv.x,1.0-grassUv.y),0.0);
float grassFar=length(grassAt-grassCentre),grassTall=(1.0-smoothstep(grassRing.x*.34,grassRing.x*.49,grassFar))*(grassRing.w>0.0?smoothstep(grassRing.w*.28,grassRing.w*.47,grassFar):1.0);
if(grassHere.r<.6||any(lessThan(grassUv,vec2(0.0)))||any(greaterThan(grassUv,vec2(1.0))))grassTall=0.0;
float grassPatch=sin(grassAt.x*.71+sin(grassAt.y*.43)*1.9)*sin(grassAt.y*.59+grassAt.x*.17);
grassTall*=grassRing.y*(.5+.8*blade.z+.18*grassPatch)*mix(.72+.75*gdHash(tuftCell),1.45,turf.y*.6)*mix(1.,.58,turf.x);if(blade.w<turf.z*1.1+turf.x*.28)grassTall=0.0;
float grassTurn=blade.w*6.2831853,grassTip=position.y*position.y;vec2 grassSide=vec2(cos(grassTurn),sin(grassTurn)),grassLean=vec2(-grassSide.y,grassSide.x)*(.25+.55*fract(blade.z*7.3));
float gust=sin(foliageWindTime*1.5+grassAt.x*.31+grassAt.y*.23)*.5+sin(foliageWindTime*3.3+grassAt.x*1.1-grassAt.y*.7)*.25;
grassLean+=vec2(.55,.35)*gust*foliageWindStrength;
vec2 grassAway=grassAt-grassPlayer.xz;float grassNear=length(grassAway);grassLean+=grassAway/max(grassNear,.05)*(1.0-smoothstep(.12,.42,grassNear))*2.2*step(abs(grassHere.g-grassPlayer.y),.6);
vBlade=vec4(position.y,blade.z,grassPatch,fract(blade.w*37.7));vTurf=turf.xy;
vec3 objectNormal=normalize(vec3(grassLean.x*.35+grassSide.x*.12,1.0,grassLean.y*.35+grassSide.y*.12));
`).replace('#include <begin_vertex>',`vec3 transformed=vec3(grassAt.x,grassHere.g-.004,grassAt.y);
transformed.xz+=grassSide*position.x*grassRing.z*(grassTall>0.0?1.0:0.0)+grassLean*grassTall*grassTip;transformed.y+=grassTall*position.y*(1.0-.22*dot(grassLean,grassLean)*grassTip);`);
   shader.fragmentShader='varying vec4 vBlade;varying vec2 vTurf;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 grassLow=vec3(.020,.050,.016),grassHigh=mix(vec3(.088,.185,.042),vec3(.205,.245,.082),clamp(vBlade.y*vBlade.y*.8+vBlade.z*.3,0.0,1.0));
grassHigh=mix(grassHigh,vec3(.33,.29,.125),clamp(vTurf.x*(.35+.7*vBlade.w),0.0,1.0));grassHigh=mix(grassHigh,vec3(.052,.135,.036),vTurf.y*.65);
grassHigh=mix(grassHigh,vec3(.42,.36,.19),step(.925,vBlade.w)*.8);grassHigh*=.8+.42*fract(vBlade.w*5.3);
diffuseColor.rgb=mix(grassLow,grassHigh,smoothstep(0.0,.95,vBlade.x));`).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const mesh=new THREE.Mesh(bladeGeometry(ring.count,7+i),material);mesh.name='Grass ring '+i;mesh.frustumCulled=false;mesh.receiveShadow=true;group.add(mesh);return mesh;
 });
 scene.add(group);
 let target=null,centre=null,share=1,captures=0;const camera=new THREE.OrthographicCamera(-MASK_SPAN/2,MASK_SPAN/2,MASK_SPAN/2,-MASK_SPAN/2,.01,12),solid=maskMaterial(false),lawn=maskMaterial(true);
 function capture(x,z,y){
  target??=new THREE.WebGLRenderTarget(MASK_SIZE,MASK_SIZE,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});
  const tagged=[],visit=o=>{if(!o.visible||skipTree(o))return;const role=lawnRole(o);if(role){o.layers.enable(MASK_LAYER);if(role==='grass')o.layers.enable(GRASS_LAYER);tagged.push(o);}for(const c of o.children)visit(c);};
  // Looking down from knee height keeps tree crowns, awnings and roofs out of it.
  camera.position.set(x,y+.85,z);camera.up.set(0,0,-1);camera.lookAt(x,y-1,z);camera.updateMatrixWorld();
  const state={target:renderer.getRenderTarget(),background:scene.background,override:scene.overrideMaterial,auto:renderer.autoClear,colour:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),shadow:renderer.shadowMap.needsUpdate};
  try{for(const o of scene.children)visit(o);scene.background=null;renderer.shadowMap.needsUpdate=false;renderer.setClearColor(0,0);renderer.setRenderTarget(target);renderer.autoClear=false;renderer.clear();
   camera.layers.set(MASK_LAYER);scene.overrideMaterial=solid;renderer.render(scene,camera);camera.layers.set(GRASS_LAYER);scene.overrideMaterial=lawn;renderer.render(scene,camera);
  }finally{for(const o of tagged){o.layers.disable(MASK_LAYER);o.layers.disable(GRASS_LAYER);}scene.background=state.background;scene.overrideMaterial=state.override;renderer.autoClear=state.auto;renderer.setClearColor(state.colour,state.alpha);renderer.setRenderTarget(state.target);renderer.shadowMap.needsUpdate=state.shadow;}
  uniforms.grassMask.value=target.texture;uniforms.grassMaskAt.value.set(x,z,MASK_SPAN);centre={x,y,z};captures++;
 }
 function update(position,view=position){
  if(!group.visible)return;const y=groundLevel(position);
  if(!centre||Math.hypot(position.x-centre.x,position.z-centre.z)>MASK_SPAN/2-34||Math.abs(y-centre.y)>1.2)capture(position.x,position.z,y);
  uniforms.grassCentre.value.set(position.x,position.z);uniforms.grassPlayer.value.set(position.x,position.y,position.z);
 }
 // Blades are in random order, so drawing fewer thins the lawn evenly.
 function setShare(value){share=Math.max(0,Math.min(1,value));meshes.forEach((m,i)=>{m.geometry.instanceCount=Math.round(GRASS_RINGS[i].count*share);m.visible=share>0;});}
 return {group,meshes,update,setShare,refresh(){centre=null;},get share(){return share;},get captures(){return captures;},get target(){return target;}};
}
