import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
// Wet streets for the new look: a damp film, puddles that spread with wetness, raindrop rings, and
// reflections of what is on screen. A mirror pass would draw the whole city a second time; instead each
// road pixel follows its reflected ray through a half-size copy of the last frame. Where the ray leaves
// the picture, the captured sky and street (street-reflection.js) show instead.
export const RAY_STEPS=26,RAY_GROWTH=1.24,RAY_START=.22;
const COMMON=`
uniform float roadWet,roadRain,roadTime;
float waterHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float waterNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(waterHash(i),waterHash(i+vec2(1,0)),f.x),mix(waterHash(i+vec2(0,1)),waterHash(i+vec2(1,1)),f.x),f.y);}
`;
const ROAD=COMMON+`
uniform sampler2D mirrorMap;uniform mat4 mirrorMatrix;uniform float mirrorReady;uniform vec2 mirrorSize;
// Rings from single drops: each cell of a grid gets one drop at its own time and place.
vec2 dropRings(vec2 p){vec2 bend=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.1:3.3)+float(k)*7.7,cell=floor(q);float phase=roadTime*(k==0?1.1:1.4)+waterHash(cell+3.1)*9.,life=fract(phase),turn=floor(phase);
 vec2 at=vec2(waterHash(cell+turn*1.7),waterHash(cell+turn*2.3+5.))*.5+.25,d=fract(q)-at;float r=length(d),ring=r-life*.34;bend+=d/max(r,.02)*sin(ring*36.)*exp(-ring*ring*260.)*(1.-life)*step(waterHash(cell+turn*3.1),roadRain);}return bend;}
vec4 streetReflection(vec3 from,vec3 way,float blur){
 if(mirrorReady<.5)return vec4(0.);
 float t=${RAY_START}*(.8+.4*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))),before=0.;
 for(int i=0;i<${RAY_STEPS};i++){
  vec4 c=mirrorMatrix*vec4(from+way*t,1.);if(c.w<=.05)break;vec2 uv=c.xy/c.w*.5+.5;
  if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)break;
  float gap=c.w-textureLod(mirrorMap,uv,0.).a;
  if(gap>0.&&gap<.35+(t-before)*1.4){
   float near=before,far=t;for(int k=0;k<5;k++){float m=(near+far)*.5;vec4 e=mirrorMatrix*vec4(from+way*m,1.);vec2 v=e.xy/e.w*.5+.5;if(e.w>textureLod(mirrorMap,v,0.).a){far=m;uv=v;}else near=m;}
   vec2 rim=smoothstep(vec2(0.),vec2(.1,.06),uv)*smoothstep(vec2(0.),vec2(.1,.06),1.-uv);
   float level=log2(max(1.,far*blur/max(c.w,1.)*mirrorSize.y*.8));
   return vec4(min(textureLod(mirrorMap,uv,level).rgb,vec3(14.)),rim.x*rim.y*(1.-smoothstep(35.,55.,far)));}
  before=t;t*=${RAY_GROWTH};}
 return vec4(0.);}
`;
const put=(shader,chunk,code)=>{if(!shader.fragmentShader.includes(chunk))return;shader.fragmentShader=shader.fragmentShader.replace(chunk,chunk+'\n'+code);};
const LEVEL='vec3 waterFace=normalize(cross(dFdx(vCitySurfacePosition),dFdy(vCitySurfacePosition)));float waterUp=roadWet*smoothstep(.9,.98,abs(waterFace.y));';
function wetRoad(shader){
 shader.fragmentShader=ROAD+shader.fragmentShader;
 put(shader,'#include <map_fragment>',`${LEVEL}float puddle=0.;
if(waterUp>.001){vec2 g=vCitySurfacePosition.xz;float low=waterNoise(g*.27)*.52+waterNoise(g*.63+9.)*.31+waterNoise(g*1.7+4.)*.17;
 // Stones at the rim stand out of the water.
 low-=(diffuseColor.r/max(diffuse.r,.001)-1.)*.03;float rim=mix(.88,.57,roadWet);puddle=smoothstep(rim,rim+.07,low)*waterUp;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.85,.55*puddle);diffuseColor.rgb*=mix(1.,mix(.6,.4,puddle),waterUp);}`);
 put(shader,'#include <roughnessmap_fragment>','roughnessFactor=mix(roughnessFactor,mix(roughnessFactor*.55,.2,puddle),waterUp);');
 put(shader,'#include <normal_fragment_maps>','normal=normalize(mix(normal,nonPerturbedNormal,waterUp*mix(.3,.95,puddle)));');
 put(shader,'#include <clearcoat_normal_fragment_maps>',`#ifdef USE_CLEARCOAT
if(waterUp>.001){clearcoatNormal=normalize(mix(normal,nonPerturbedNormal,mix(.7,1.,puddle)));
 float away=length(vCitySurfacePosition-cameraPosition);if(roadRain>.02&&puddle>.05&&away<16.){vec2 ring=dropRings(vCitySurfacePosition.xz)*.62*puddle*(1.-smoothstep(5.,16.,away));clearcoatNormal=normalize(clearcoatNormal+(viewMatrix*vec4(ring.x,0.,ring.y,0.)).xyz);}}
#endif`);
 put(shader,'#include <lights_physical_fragment>',`#ifdef USE_CLEARCOAT
material.clearcoat=mix(material.clearcoat,mix(.8,1.,puddle),waterUp);material.clearcoatRoughness=mix(material.clearcoatRoughness,mix(.17,.05,puddle),waterUp);
#endif`);
 put(shader,'#include <lights_fragment_maps>',`#if defined(USE_CLEARCOAT)&&defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
if(waterUp>.02){vec3 way=reflect(normalize(vCitySurfacePosition-cameraPosition),inverseTransformDirection(clearcoatNormal,viewMatrix));way.y=max(way.y,.015);
 vec4 seen=streetReflection(vCitySurfacePosition,normalize(way),material.clearcoatRoughness);clearcoatRadiance=mix(clearcoatRadiance,seen.rgb,seen.a);}
#endif`);
}
// Pavements darken and turn slightly glossy, at street level only so porches and rooms stay dry.
function dampPaving(shader){
 shader.fragmentShader=COMMON+shader.fragmentShader;
 put(shader,'#include <map_fragment>',`${LEVEL}waterUp*=1.-smoothstep(.26,.29,vCitySurfacePosition.y);waterUp*=.75+.25*waterNoise(vCitySurfacePosition.xz*.6);diffuseColor.rgb*=1.-.38*waterUp;`);
 put(shader,'#include <roughnessmap_fragment>','roughnessFactor=mix(roughnessFactor,.34,waterUp*.8);');
}
export class MirrorCapture extends Pass{
 constructor(camera,water){super();this.camera=camera;this.water=water;this.needsSwap=false;
  this.target=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter});
  this.quad=new FullScreenQuad(new THREE.ShaderMaterial({name:'Street mirror copy',uniforms:{map:{value:null},depth:{value:null},range:{value:new THREE.Vector2()}},depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 vAt;void main(){vAt=uv;gl_Position=vec4(position.xy,0.,1.);}',
   // Alpha holds distance ahead of the camera, so one texture answers both questions.
   fragmentShader:'uniform sampler2D map,depth;uniform vec2 range;varying vec2 vAt;void main(){float d=texture2D(depth,vAt).x;gl_FragColor=vec4(texture2D(map,vAt).rgb,d>=1.?60000.:range.x*range.y/(range.y-d*(range.y-range.x)));}'}));}
 setSize(w,h){this.target.setSize(Math.max(1,w>>1),Math.max(1,h>>1));}
 render(renderer,write,read){const u=this.quad.material.uniforms,w=this.water.uniforms;if(!read.depthTexture)return;u.map.value=read.texture;u.depth.value=read.depthTexture;u.range.value.set(this.camera.near,this.camera.far);
  renderer.setRenderTarget(this.target);this.quad.render(renderer);
  w.mirrorMap.value=this.target.texture;w.mirrorSize.value.set(this.target.width,this.target.height);w.mirrorMatrix.value.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse);w.mirrorReady.value=1;}
 dispose(){this.water.uniforms.mirrorReady.value=0;this.water.uniforms.mirrorMap.value=null;this.target.dispose();this.quad.material.dispose();this.quad.dispose();}
}
export function createStreetWater(){
 const paints=[],uniforms={roadWet:{value:0},roadRain:{value:0},roadTime:{value:0},mirrorMap:{value:null},mirrorMatrix:{value:new THREE.Matrix4()},mirrorReady:{value:0},mirrorSize:{value:new THREE.Vector2(1,1)}};let active=false,capture=null;
 const water={uniforms,kinds:Object.freeze(['asphalt','concrete']),get active(){return active;},set active(v){active=!!v;},
  apply(shader,kind){Object.assign(shader.uniforms||={},uniforms);(kind==='asphalt'?wetRoad:dampPaving)(shader);},
  // Flat road paint only needs to darken and shine.
  soak(...materials){for(const m of materials)paints.push({m,colour:m.color.clone(),roughness:m.roughness});water.setWetness(uniforms.roadWet.value);},
  setWetness(v){const wet=uniforms.roadWet.value=active?v:0;for(const p of paints){p.m.color.copy(p.colour).multiplyScalar(1-.28*wet);p.m.roughness=p.roughness*(1-.68*wet);}},
  capture(camera){return capture=new MirrorCapture(camera,water);},
  // Nothing is copied or traced while the streets are dry.
  update(dt,rain=0){uniforms.roadRain.value=active?rain:0;uniforms.roadTime.value=(uniforms.roadTime.value+Math.max(0,dt))%600;if(capture){capture.enabled=active&&uniforms.roadWet.value>.02;if(!capture.enabled)uniforms.mirrorReady.value=0;}}};
 return water;
}
