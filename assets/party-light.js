// Light and surfaces of Maple Hall. tools/bake-party-light.mjs traces the chandeliers, sconces, candles and
// evening windows through the finished room and stores two things: a coarse 3D grid of light with its main
// direction, and a fine map of the light and shadow on the marble. The room is lit from those alone, so it
// looks the same in every graphics mode and costs a texture lookup instead of lights and shadow maps.
import * as THREE from 'three';
import {materialPart,skinGuess} from './character-looks.js';
export const LIGHT_URL=new URL('./party/light.bin.gz',import.meta.url).href,FLOOR_URL=new URL('./party/floor.webp',import.meta.url).href;
export const LIGHT_GRID=Object.freeze({lo:[-8,.1,-6.5],size:[16,5.3,13],cells:[80,27,65],max:14,floorMax:2});
const HALL_ORIGIN=[2600,0,60],uniforms={roomA:{value:null},roomB:{value:null},roomFloor:{value:null},roomGrain:{value:null},roomBaked:{value:0}};
export const roomIsBaked=()=>uniforms.roomBaked.value>0;

// Tileable detail, one per channel: soft mottling, fine grain, long fibres, and a damask flower.
export function grainPixels(size=256){
 const data=new Uint8Array(size*size*4);let seed=5;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 const lattice=(cx,cy)=>{const v=Float32Array.from({length:cx*cy},rnd);return (x,y)=>{const fx=x*cx,fy=y*cy,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,w=fy-j,a=u*u*(3-2*u),b=w*w*(3-2*w),at=(p,q)=>v[(q%cy)*cx+p%cx];return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;};};
 const soft=[4,8,16,32].map(n=>lattice(n,n)),fine=[64,128].map(n=>lattice(n,n)),fibre=[[3,64],[6,128]].map(n=>lattice(...n));
 const flower=(u,v)=>{const r=Math.hypot(u,v),a=Math.atan2(u,v),k=(edge,w=.018)=>Math.min(1,Math.max(0,.5+edge/w));const heart=k(.1*(.7+.3*Math.cos(6*a))-r)-k(.035-r),petals=k(.052*(1+Math.cos(6*a))-Math.abs(r-.17)),leaf=k(.026*(1.2+Math.cos(v*12*Math.PI))-Math.abs(Math.abs(u)-.09-.16*Math.sin((v+.5)*Math.PI)**2*Math.abs(v)*2))*(Math.abs(v)>.2?1:0);return Math.max(heart,petals,leaf);};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size,v=y/size,i=(y*size+x)*4;const wrap=t=>t-Math.round(t);
  data[i]=255*(soft[0](u,v)*.45+soft[1](u,v)*.28+soft[2](u,v)*.17+soft[3](u,v)*.1);data[i+1]=255*(fine[0](u,v)*.5+fine[1](u,v)*.5);data[i+2]=255*(fibre[0](u,v)*.55+fibre[1](u,v)*.45);data[i+3]=255*Math.max(flower(wrap(u),wrap(v)),flower(wrap(u-.5),wrap(v-.5)));}
 return data;
}
function grain(){
 if(uniforms.roomGrain.value)return;const t=new THREE.DataTexture(grainPixels(),256,256);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;uniforms.roomGrain.value=t;
}
// The room that people are standing in: the ballroom, or the cafe (cafe-light.js), which stores lamps and daylight apart.
const people={roomPerson:{value:0},roomSplit:{value:0},personA:{value:null},personB:{value:null},personLo:{value:new THREE.Vector3()},personSize:{value:new THREE.Vector3(1,1,1)},personAt:{value:new THREE.Vector3()},personLamp:{value:new THREE.Color()},personDay:{value:new THREE.Color()}};
const HALL={split:0,lo:LIGHT_GRID.lo,size:LIGHT_GRID.size,origin:HALL_ORIGIN};
const vec=a=>`vec3(${a.map(v=>v.toFixed(4)).join(',')})`;
// The eye adapts to candlelight: most of the orange is taken back out.
const LOOKUP=`uniform float roomBaked;uniform highp sampler3D roomA,roomB;
vec3 roomBalance(vec3 c){return mix(vec3(dot(c,vec3(.4,.45,.15))),c,.42)*1.12;}
vec3 roomLight(vec3 p,vec3 n){vec3 at=(p+n*.13-${vec(LIGHT_GRID.lo)})/${vec(LIGHT_GRID.size)};vec3 a=texture(roomA,at).rgb,d=texture(roomB,at).rgb*2.-1.;a*=a*${LIGHT_GRID.max.toFixed(1)};return roomBalance(a)*max(.05,.25+.5*dot(d,n));}
`;
// Two layers: how strong and from where, once for the lamps and once for the window. Colours are chosen as the day goes by.
export const LAYERED=`vec3 layeredLight(vec4 lamps,vec4 day,vec3 n,vec3 lampColour,vec3 dayColour){vec3 a=lamps.rgb*2.-1.,b=day.rgb*2.-1.;
 return lampColour*lamps.a*lamps.a*max(.06,.25+.5*dot(a,n))+dayColour*day.a*day.a*max(.06,.25+.5*dot(b,n));}
`;
const PERSON=`uniform float roomPerson,roomSplit;uniform highp sampler3D personA,personB;uniform vec3 personLo,personSize,personAt,personLamp,personDay;float hallSkin=0.,hallEye=0.,hallHair=0.;
vec3 roomBalance(vec3 c){return mix(vec3(dot(c,vec3(.4,.45,.15))),c,.42)*1.12;}
`+LAYERED+`vec3 personLight(vec3 p,vec3 n){vec3 at=(p+n*.13-personLo)/personSize;vec4 a=texture(personA,at),b=texture(personB,at);
 if(roomSplit>.5)return layeredLight(a,b,n,personLamp,personDay);return roomBalance(a.rgb*a.rgb*${LIGHT_GRID.max.toFixed(1)})*max(.05,.25+.5*dot(b.rgb*2.-1.,n));}
`;
const PARS=LOOKUP+`varying vec3 vRoom,vRoomN;varying float vLamp,vFinish;uniform float lampStrength;uniform sampler2D roomFloor,roomGrain;float roomRim=0.;
`;
// Cloth, plaster, wood and metal, chosen per piece by \`finish\`.
const DETAIL=`
{vec3 n=abs(vRoomN);vec2 q=n.y>.7?vRoom.xz:n.x>n.z?vRoom.zy:vRoom.xy;float far=1.-smoothstep(5.,13.,length(vViewPosition));
 vec4 wide=texture2D(roomGrain,q*.31),close=texture2D(roomGrain,q*2.3);
 if(vFinish<.5)diffuseColor.rgb*=.93+.14*wide.r+(close.g-.5)*.05*far;
 else if(vFinish<1.5){diffuseColor.rgb*=.66+.62*wide.r+(close.g-.5)*.22*far;roomRim=1.;}
 else if(vFinish<2.5){float w=texture2D(roomGrain,q.yx*vec2(.5,1.6)).b;diffuseColor.rgb*=.6+.8*w;}
 else if(vFinish<3.5)diffuseColor.rgb*=.96+.08*wide.r;
 else{float up=smoothstep(1.2,1.32,vRoom.y)*(1.-smoothstep(4.5,4.65,vRoom.y))*step(n.y,.5),d=texture2D(roomGrain,q*vec2(1.55,1.05)).a;diffuseColor.rgb*=(.95+.1*wide.r)*(1.+up*(d*.17-.05));}
}`;
export function roomSurface(material,{strength,kind}){
 grain();const floor=kind==='floor',metal=kind==='gold'||kind==='crystal';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms,{lampStrength:{value:strength}});
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float lamp;'+(floor?'':'attribute float finish;')+'varying float vLamp,vFinish;varying vec3 vRoom,vRoomN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLamp=lamp;vRoom=position;vRoomN=normal;vFinish='+(floor?'0.':'finish')+';');
  let f=shader.fragmentShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*vLamp*lampStrength*(1.-roomBaked);');
  if(!floor&&!metal)f=f.replace('#include <color_fragment>','#include <color_fragment>\n'+DETAIL);
  // Handled metal is never evenly bright; polished stone is duller where it is walked on.
  if(kind==='gold')f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nvec4 rub=texture2D(roomGrain,(vRoom.xy+vRoom.zz)*1.1);roughnessFactor+=(rub.r-.42)*.42+(rub.b-.5)*.1;diffuseColor.rgb*=.86+.24*rub.r;');
  if(floor)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nvec4 worn=texture2D(roomGrain,vRoom.xz*.23);roughnessFactor+=(worn.r-.45)*.3;');
  f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 rn=normalize(vRoomN)*(gl_FrontFacing||${floor||metal?'true':'false'}?1.:-1.);
 vec3 light=${floor?`texture2D(roomFloor,vRoom.xz/vec2(${LIGHT_GRID.size[0].toFixed(1)},${LIGHT_GRID.size[2].toFixed(1)})+.5).rgb`:'roomLight(vRoom,rn)'};${floor?`light=roomBalance(light*light*${LIGHT_GRID.floorMax.toFixed(1)});`:''}
 float shine=clamp(dot(light,vec3(.3,.5,.2))*1.5,.12,1.25),edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
 vec3 lit=diffuseColor.rgb*(1.-metalnessFactor)*light*(1.+roomRim*edge*2.6);
 reflectedLight.directDiffuse*=1.-roomBaked;reflectedLight.directSpecular*=1.-roomBaked;
 reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,lit,roomBaked);reflectedLight.indirectSpecular*=mix(1.,${kind==='matte'?'0.':'shine'},roomBaked);
 ${floor?'diffuseColor.a=mix(diffuseColor.a,mix(.93,.5,edge),roomBaked);':''}
}`);
  shader.fragmentShader=f;
 };
 material.customProgramCacheKey=()=>'party-room-'+kind;return material;
}
// Everyone in the hall is lit by the same stored light as the walls behind them. Their materials are extended once;
// outside the hall one uniform switches it off again.
const lit=new WeakSet();
export function lightPeople(roots,inside){
 const {roomA:a,roomB:b,roomBaked}=uniforms;lightPeopleIn(roots,inside&&roomBaked.value?{...HALL,a:a.value,b:b.value}:null);
}
// `room` is {a, b, lo, size, origin, split, lamp, day}, or null to go back to the light of the city.
export function lightPeopleIn(roots,room){
 people.roomPerson.value=room?1:0;if(!room)return;
 people.roomSplit.value=room.split;people.personA.value=room.a;people.personB.value=room.b;people.personLo.value.fromArray(room.lo);people.personSize.value.fromArray(room.size);people.personAt.value.fromArray(room.origin);if(room.lamp){people.personLamp.value.copy(room.lamp);people.personDay.value.copy(room.day);}
 for(const root of roots)root?.traverse(mesh=>{if(!mesh.isMesh)return;for(const material of [].concat(mesh.material)){
  if(!material?.isMeshStandardMaterial||lit.has(material))continue;lit.add(material);const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=(shader,renderer)=>{before?.call(material,shader,renderer);Object.assign(shader.uniforms,people);
   const part=materialPart(material.name||''),known=/float personSkin=0\.0/.test(shader.fragmentShader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+PERSON).replace('#include <color_fragment>',`#include <color_fragment>
#ifdef USE_MAP
if(roomPerson>0.){${known?'hallSkin=personSkin;hallHair=personHair;':skinGuess(part)}${part==='head'?'hallEye=step(.8,vMapUv.y)*(1.-smoothstep(.078,.084,distance(vMapUv,vec2(.2625,.9325))));':''}}
#endif`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
if(roomPerson>0.){vec3 at=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz-personAt,wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
 // Below the ballroom floor is the reflection of what stands on it.
 if(roomSplit<.5&&at.y<.1){at.y=.2-at.y;wn.y=-wn.y;}
 // The cafe is part of the street, so its light ends at its walls and fades across the doorway.
 vec3 hi=personLo+personSize;float here=roomSplit<.5?1.:step(personLo.x,at.x)*step(at.x,hi.x)*step(personLo.z,at.z)*step(at.y,hi.y)*(1.-smoothstep(hi.z-.5,hi.z+.1,at.z));
 if(here>0.){
 vec3 soft=personLight(at,wn),round_=personLight(at,normalize(wn+vec3(0.,.35,0.)));vec3 e=mix(soft,round_,.35);float level=clamp(dot(e,vec3(.3,.5,.2))*1.6,.15,1.2);
 float rim=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),4.);
 vec3 lit=diffuseColor.rgb*(1.-metalnessFactor)*e*(1.05+rim*.9),gloss=reflectedLight.directSpecular*.25;
 if(hallSkin+hallEye>.01){
  // Light passes through skin, so shadows on a face are soft and warm. A little shine on skin, and the lamps in the eyes.
  vec3 through=mix(e,personLight(at,-wn),.5);lit=mix(lit,diffuseColor.rgb*max(e,through)*1.05,hallSkin*vec3(.6,.28,.16));
  vec3 cell=(at-personLo)/personSize,lamp=(roomSplit<.5?texture(personB,cell).rgb:texture(personA,cell).rgb)*2.-1.,view=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);float shine_=max(0.,dot(wn,normalize(normalize(lamp+vec3(0.,.001,0.))+view)));
  gloss+=e*(hallSkin*.05*pow(shine_,12.)+hallEye*.9*pow(shine_,90.));}
 reflectedLight.directDiffuse*=1.-here;reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,lit,here);reflectedLight.directSpecular=mix(reflectedLight.directSpecular,gloss,here);reflectedLight.indirectSpecular*=mix(1.,level*(1.-.85*hallHair),here);}}`);};
  material.customProgramCacheKey=()=>'hall-person|'+materialPart(material.name||'')+'|'+(key?.call(material)??'');material.needsUpdate=true;}});
}
// Changes whenever the room, its furniture or its lamps do, which means the light must be baked again.
export function layoutKey(layout,lamps){
 const text=JSON.stringify([layout,lamps.map(l=>[l.x,l.y,l.z,l.power].map(v=>+v.toFixed(2)))]);let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return (h>>>0).toString(16);
}
export function decodeLight(buffer){
 const [w,h,d]=LIGHT_GRID.cells,n=w*h*d*4,bytes=new Uint8Array(buffer);if(bytes.length!==n*2)throw Error('Hall light does not match its grid');return {a:bytes.subarray(0,n),b:bytes.subarray(n)};
}
// A gzipped file as bytes, whether or not the server already unpacked it.
export async function fetchBytes(url,fetcher=globalThis.fetch){
 const reply=await fetcher(url);if(!reply.ok)throw Error('Stored light unavailable');const buffer=await reply.arrayBuffer(),head=new Uint8Array(buffer,0,2);
 return head[0]===31&&head[1]===139?new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():buffer;
}
export function lightVolume(data,cells){const t=new THREE.Data3DTexture(data,...cells);t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return t;}
let loading=null;
// Fetched once, on the first walk to the door. Until then, or if it fails, the simple lamp glow stays.
export function loadRoomLight({fetcher=globalThis.fetch,images=new THREE.TextureLoader()}={}){
 return loading??=(async()=>{
  const [buffer,floor]=await Promise.all([fetchBytes(LIGHT_URL,fetcher),images.loadAsync(FLOOR_URL)]),{a,b}=decodeLight(buffer);
  floor.flipY=false;floor.generateMipmaps=false;floor.minFilter=THREE.LinearFilter;floor.needsUpdate=true;uniforms.roomA.value=lightVolume(a,LIGHT_GRID.cells);uniforms.roomB.value=lightVolume(b,LIGHT_GRID.cells);uniforms.roomFloor.value=floor;uniforms.roomBaked.value=1;return true;
 })().catch(error=>{console.warn('Hall light could not load; using simple lamp light.',error);return false;});
}
