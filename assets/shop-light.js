// Stored light for a shop: tools/bake-shop-light.mjs traces the lamps and the daylight from the front window through
// the furnished room, apart from each other, so the window can follow the hour while the lamps stay on.
// The room, the people in it and what they carry are lit from that alone, in every graphics mode, so there are no
// lights or shadow maps to draw. Outside the walls the light of the city takes over.
import * as THREE from 'three';
import {LAYERED,fetchBytes,lightVolume,layoutKey} from './party-light.js';
import {ROOM_LAMPS} from './room-lamps.js';
const vec=a=>`vec3(${a.map(v=>v.toFixed(3)).join(',')})`,num=v=>v.toFixed(3);
const noon=new THREE.Color(.98,1,1.03),dusk=new THREE.Color(1.25,.82,.55),lamp=new THREE.Color(1.1,.93,.72);
// `grid` is the box of light around the room, `lamps` its entry in room-lamps.js, `glows` its smaller lamps, `inside`
// the furniture that belongs to it and `walls` where the room ends: {x:[from,to], back, front, sill, top}.
export function createShopLight({id,name,lamps,grid,glows,inside,walls}){
 const LIGHT_URL=new URL(`./${id}/light.bin.gz`,import.meta.url).href,FLOOR_URL=new URL(`./${id}/floor.webp`,import.meta.url).href,[lx,,lz]=grid.lo,[sx,,sz]=grid.size;
 const uniforms={cafeA:{value:null},cafeB:{value:null},cafeFloor:{value:null},cafeOn:{value:0},cafeLamp:{value:new THREE.Color()},cafeDay:{value:new THREE.Color()}};
 const LOOKUP=`varying vec3 vCafe,vCafeN;uniform float cafeOn;uniform highp sampler3D cafeA,cafeB;uniform sampler2D cafeFloor;uniform vec3 cafeLamp,cafeDay;
${LAYERED}vec3 cafeLight(vec3 p,vec3 n){vec3 at=(p+n*.14-${vec(grid.lo)})/${vec(grid.size)};return layeredLight(texture(cafeA,at),texture(cafeB,at),n,cafeLamp,cafeDay);}
`;
 const layout=furniture=>layoutKey([ROOM_LAMPS[lamps],glows,furniture.filter(inside).map(f=>[f.kind,f.x,f.z,f.size||0,+(f.heading||0).toFixed(2)])],[]);
 // Adds the stored light to a material of the room. World position is its own position: the room is built in place.
 function surface(material){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=(shader,renderer)=>{
   before?.call(material,shader,renderer);Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCafe,vCafeN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCafe=position;vCafeN=normal;');
   let f=shader.fragmentShader.replace('#include <common>','#include <common>\n'+LOOKUP);
   // The stored light already has the dark corners and the warm glow that stand in for it otherwise.
   f=f.replace(/diffuseColor\.rgb\*=(roomCorners\([^;]+);/,'diffuseColor.rgb*=mix($1,1.,cafeOn);').replace('*roomGlow;','*roomGlow*(1.-cafeOn);');
   f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 if(cafeOn>0.&&vCafe.x>${num(walls.x[0])}&&vCafe.x<${num(walls.x[1])}&&vCafe.z>${num(walls.back)}&&vCafe.z<(vCafeN.z<-.5?${num(walls.sill)}:${num(walls.front)})&&vCafe.y<${num(walls.top)}){
  vec3 cn=normalize(vCafeN)*(gl_FrontFacing?1.:-1.),light;
  if(cn.y>.9&&vCafe.y<.27){vec2 q=texture2D(cafeFloor,vec2((vCafe.x-(${num(lx)}))/${num(sx)},(vCafe.z-(${num(lz)}))/${num(sz)})).rg;q*=q;light=cafeLamp*q.x*${(grid.lampFloor/grid.lampMax).toFixed(4)}+cafeDay*q.y*${(grid.dayFloor/grid.dayMax).toFixed(4)};}
  else light=cafeLight(vCafe,cn);
  float shine=clamp(dot(light,vec3(.3,.5,.2))*1.4,.08,1.2);
  reflectedLight.directDiffuse*=1.-cafeOn;reflectedLight.directSpecular*=1.-cafeOn;
  reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(1.-metalnessFactor)*light,cafeOn);
  reflectedLight.indirectSpecular*=mix(1.,shine,cafeOn);}`);
   shader.fragmentShader=f;
  };
  material.customProgramCacheKey=()=>'stored-'+id+'|'+(key?.call(material)??'');material.needsUpdate=true;return material;
 }
 function decode(buffer){
  const [w,h,d]=grid.cells,n=w*h*d*4,bytes=new Uint8Array(buffer);if(bytes.length!==n*2)throw Error(name+' light does not match its grid');return {a:bytes.subarray(0,n),b:bytes.subarray(n)};
 }
 let loading=null;
 function load({fetcher=globalThis.fetch,images=new THREE.TextureLoader()}={}){
  return loading??=(async()=>{
   const [buffer,floor]=await Promise.all([fetchBytes(LIGHT_URL,fetcher),images.loadAsync(FLOOR_URL)]),{a,b}=decode(buffer);
   floor.flipY=false;floor.generateMipmaps=false;floor.minFilter=THREE.LinearFilter;floor.needsUpdate=true;
   uniforms.cafeA.value=lightVolume(a,grid.cells);uniforms.cafeB.value=lightVolume(b,grid.cells);uniforms.cafeFloor.value=floor;uniforms.cafeOn.value=1;return true;
  })().catch(error=>{console.warn(name+' light could not load; using simple lamp light.',error);return false;});
 }
 const isLit=()=>uniforms.cafeOn.value>0;
 // `sun` is how high the sun stands, 0 at the horizon to 1. Daylight goes, lamps stay; eyes adapt a little.
 function setHour({night=0,rain=0,sun=1}={}){
  const day=(1-night)*(1-rain*.45);uniforms.cafeDay.value.copy(dusk).lerp(noon,Math.min(1,Math.max(0,sun)*2.6)).multiplyScalar(grid.dayMax*day*2);
  uniforms.cafeLamp.value.copy(lamp).multiplyScalar(grid.lampMax*(.8+.35*night));
 }
 // The same light for people and what they hold; see lightPeopleIn in party-light.js.
 const room=()=>isLit()?{split:1,a:uniforms.cafeA.value,b:uniforms.cafeB.value,lo:grid.lo,size:grid.size,origin:[0,0,0],lamp:uniforms.cafeLamp.value,day:uniforms.cafeDay.value}:null;
 return {id,name,lamps,grid,glows,walls,layout,surface,decode,load,isLit,setHour,room};
}
