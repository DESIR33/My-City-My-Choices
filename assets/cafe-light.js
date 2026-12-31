// Light of the Maple Cafe room. tools/bake-cafe-light.mjs traces the lamps and the daylight from the front window
// through the furnished room, apart from each other, so the window can follow the hour while the lamps stay on.
// The room, the people in it and what they carry are lit from that alone, in every graphics mode, so there are no
// lights or shadow maps to draw. Outside the walls the light of the city takes over.
import * as THREE from 'three';
import {LAYERED,fetchBytes,lightVolume,layoutKey} from './party-light.js';
import {ROOM_LAMPS} from './room-lamps.js';
export const CAFE_LIGHT_URL=new URL('./cafe/light.bin.gz',import.meta.url).href,CAFE_FLOOR_URL=new URL('./cafe/floor.webp',import.meta.url).href;
export const CAFE_GRID=Object.freeze({lo:[-41,.1,-41],size:[22,4.2,14.1],cells:[88,17,56],lampMax:14,dayMax:6,lampFloor:3,dayFloor:3});
// Small lamps besides the pendants and the track: floor lamp, bulbs along the window, display case.
export const CAFE_GLOWS=Object.freeze([[-38.37,1.8,-38.3,.55],[-38,3.5,-27.42,.16],[-34,3.5,-27.42,.16],[-26,3.5,-27.42,.16],[-22,3.5,-27.42,.16],[-23.9,1.83,-38.6,.14],[-23,1.83,-38.6,.14]]);
export const cafeLayout=furniture=>layoutKey([ROOM_LAMPS.cafe,CAFE_GLOWS,furniture.filter(f=>f.z<-27&&f.z>-41).map(f=>[f.kind,f.x,f.z,f.size||0,+(f.heading||0).toFixed(2)])],[]);
const uniforms={cafeA:{value:null},cafeB:{value:null},cafeFloor:{value:null},cafeOn:{value:0},cafeLamp:{value:new THREE.Color()},cafeDay:{value:new THREE.Color()}};
const vec=a=>`vec3(${a.map(v=>v.toFixed(3)).join(',')})`;
const LOOKUP=`varying vec3 vCafe,vCafeN;uniform float cafeOn;uniform highp sampler3D cafeA,cafeB;uniform sampler2D cafeFloor;uniform vec3 cafeLamp,cafeDay;
${LAYERED}vec3 cafeLight(vec3 p,vec3 n){vec3 at=(p+n*.14-${vec(CAFE_GRID.lo)})/${vec(CAFE_GRID.size)};return layeredLight(texture(cafeA,at),texture(cafeB,at),n,cafeLamp,cafeDay);}
`;
// Adds the stored light to a material of the room. World position is its own position: the room is built in place.
export function storedCafeLight(material){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey;
 material.onBeforeCompile=(shader,renderer)=>{
  before?.call(material,shader,renderer);Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCafe,vCafeN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCafe=position;vCafeN=normal;');
  let f=shader.fragmentShader.replace('#include <common>','#include <common>\n'+LOOKUP);
  // The stored light already has the dark corners and the warm glow that stand in for it otherwise.
  f=f.replace(/diffuseColor\.rgb\*=(roomCorners\([^;]+);/,'diffuseColor.rgb*=mix($1,1.,cafeOn);').replace('*roomGlow;','*roomGlow*(1.-cafeOn);');
  f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
if(cafeOn>0.&&vCafe.x>-40.9&&vCafe.x<-19.1&&vCafe.z>-40.9&&vCafe.z<(vCafeN.z<-.5?-26.7:-27.02)&&vCafe.y<4.12){
 vec3 cn=normalize(vCafeN)*(gl_FrontFacing?1.:-1.),light;
 if(cn.y>.9&&vCafe.y<.27){vec2 q=texture2D(cafeFloor,vec2((vCafe.x+41.)/22.,(vCafe.z+41.)/14.1)).rg;q*=q;light=cafeLamp*q.x*${(CAFE_GRID.lampFloor/CAFE_GRID.lampMax).toFixed(4)}+cafeDay*q.y*${(CAFE_GRID.dayFloor/CAFE_GRID.dayMax).toFixed(4)};}
 else light=cafeLight(vCafe,cn);
 float shine=clamp(dot(light,vec3(.3,.5,.2))*1.4,.08,1.2);
 reflectedLight.directDiffuse*=1.-cafeOn;reflectedLight.directSpecular*=1.-cafeOn;
 reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(1.-metalnessFactor)*light,cafeOn);
 reflectedLight.indirectSpecular*=mix(1.,shine,cafeOn);}`);
  shader.fragmentShader=f;
 };
 material.customProgramCacheKey=()=>'stored-cafe|'+(key?.call(material)??'');material.needsUpdate=true;return material;
}
export function decodeCafeLight(buffer){
 const [w,h,d]=CAFE_GRID.cells,n=w*h*d*4,bytes=new Uint8Array(buffer);if(bytes.length!==n*2)throw Error('Cafe light does not match its grid');return {a:bytes.subarray(0,n),b:bytes.subarray(n)};
}
let loading=null;
export function loadCafeLight({fetcher=globalThis.fetch,images=new THREE.TextureLoader()}={}){
 return loading??=(async()=>{
  const [buffer,floor]=await Promise.all([fetchBytes(CAFE_LIGHT_URL,fetcher),images.loadAsync(CAFE_FLOOR_URL)]),{a,b}=decodeCafeLight(buffer);
  floor.flipY=false;floor.generateMipmaps=false;floor.minFilter=THREE.LinearFilter;floor.needsUpdate=true;
  uniforms.cafeA.value=lightVolume(a,CAFE_GRID.cells);uniforms.cafeB.value=lightVolume(b,CAFE_GRID.cells);uniforms.cafeFloor.value=floor;uniforms.cafeOn.value=1;return true;
 })().catch(error=>{console.warn('Cafe light could not load; using simple lamp light.',error);return false;});
}
export const cafeIsLit=()=>uniforms.cafeOn.value>0;
const noon=new THREE.Color(.98,1,1.03),dusk=new THREE.Color(1.25,.82,.55),lamp=new THREE.Color(1.1,.93,.72);
// `sun` is how high the sun stands, 0 at the horizon to 1. Daylight goes, lamps stay; eyes adapt a little.
export function setCafeHour({night=0,rain=0,sun=1}={}){
 const day=(1-night)*(1-rain*.45);uniforms.cafeDay.value.copy(dusk).lerp(noon,Math.min(1,Math.max(0,sun)*2.6)).multiplyScalar(CAFE_GRID.dayMax*day*2);
 uniforms.cafeLamp.value.copy(lamp).multiplyScalar(CAFE_GRID.lampMax*(.8+.35*night));
}
// The same light for people and what they hold; see lightPeopleIn in party-light.js.
export const cafeRoom=()=>cafeIsLit()?{split:1,a:uniforms.cafeA.value,b:uniforms.cafeB.value,lo:CAFE_GRID.lo,size:CAFE_GRID.size,origin:[0,0,0],lamp:uniforms.cafeLamp.value,day:uniforms.cafeDay.value}:null;
