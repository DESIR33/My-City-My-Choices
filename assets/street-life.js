import * as THREE from 'three';
import {MAPLE_STREETS,COMMUNITY_ROADS,COMMUNITY_HOMES,COMMUNITY_PARKED_CARS,communityPoint,communityDriveway,communityRoadRect,plazaReserved,withinRect} from './world-rules.js';

// Parked cars and street furniture for Maple Street and Maple Grove, shown with New look on computers.
// `planStreetLife` decides where everything stands and is plain data, so it can be tested without a screen.
// `createStreetLife` draws it: one batch for every solid thing, one mesh of sign faces, one of wires.
// The props come from tools/build-street-kit.py. The cars are the traffic fleet's own Mercedes, Mustang and McLaren,
// cut down to three levels by tools/build-parked-cars.mjs. Never park a simpler stand-in: it reads as a toy.
export const STREET_KIT_URL='./assets/city/street-kit.bin.gz',PARKED_CARS_URL='./assets/city/parked-cars.bin.gz';
export const STREET_CARS=Object.freeze(['gls','mustang','senna']);
// Ordinary car colours, in roughly the shares seen on a real street.
export const CAR_COLOURS=Object.freeze([0xe9e8e3,0xe9e8e3,0xdcdcd8,0x1a1c1f,0x1a1c1f,0x6a6f74,0x6a6f74,0xa9adb0,0xa9adb0,0x24395c,0x3f5f7d,0x6e1f22,0x8c2b28,0x33463b,0x7b6f5c,0xb8ab92]);
const CURB=7.5,LANE_EDGE=5.15,PARK=6.2,VERGE=8.05;
// Half width and half depth on the ground, and height, for things people and cars must go round.
export const SOLID=Object.freeze({hydrant:[.22,.22,.8],mailbox:[.28,.26,1.2],bin:[.32,.38,1.05],recycling:[.32,.38,1.05],yardwaste:[.32,.38,1.05],newsred:[.25,.23,1.15],newsblue:[.25,.23,1.15],meter:[.09,.09,1.4],pole:[.2,.2,9],transformer:[.2,.2,9],signpost:[.06,.06,2.6],namepost:[.06,.06,3],cabinet:[.63,.43,1.2],pedestal:[.13,.12,.85],cone:[.18,.18,.6],barricade:[.72,.3,1.1],planter:[.4,.4,1],boxplanter:[.66,.26,.9],bikes:[1.05,.52,1],bikerack:[.62,.36,.9],board:[.32,.28,1],dumpster:[1.03,.7,1.35],cartons:[.72,.3,.6],bollard:[.09,.09,.95],hoop:[.45,.3,3],library:[.34,.26,1.75],can:[.3,.3,.8],table:[.85,.34,.9]});
const dice=(...n)=>{let h=2166136261;for(const v of n){h=Math.imul(h^Math.round(v*16),16777619);h^=h>>>13;}h=Math.imul(h^(h>>>16),2246822507);h^=h>>>15;return (h>>>0)/4294967296;};
export function footprint(item,margin=0){
 const [w,d]=item.car?[item.car.width/2,item.car.length/2]:SOLID[item.model]||[.3,.3],c=Math.abs(Math.cos(item.yaw)),s=Math.abs(Math.sin(item.yaw));
 return {minX:item.x-w*c-d*s-margin,maxX:item.x+w*c+d*s+margin,minZ:item.z-w*s-d*c-margin,maxZ:item.z+w*s+d*c+margin};
}
const meets=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;
// Mirrors included.
export const CAR_SIZE=Object.freeze({gls:{length:4.74,width:1.98},mustang:{length:4.74,width:2.04},senna:{length:4.48,width:2.04}});
const SPORT_COLOURS=[0xf47a29,0xf1c23d,0xe9e8e3,0x215fbd];

export function planStreetLife({obstacles=[],buildings=[],vehicles=[],trees=[],keepClear=[],homes=COMMUNITY_HOMES,modelHomeId='maple-grove-1',familyHomeId='maple-family-home'}={}){
 const items=[],signs=[],wires=[],taken=[],dropped={};
 const drives=homes.map(communityDriveway),near=(x,z,r,list)=>list.some(p=>Math.hypot(p.x-x,p.z-z)<r+(p.r||0));
 // Junctions keep clear sight lines and crossings, both downtown and in the Grove.
 const corners=[];for(const x of MAPLE_STREETS)for(const z of MAPLE_STREETS)corners.push({x,z});for(const a of COMMUNITY_ROADS)for(const b of COMMUNITY_ROADS)if(a.x1===a.x2&&b.z1===b.z2&&a.x1>=Math.min(b.x1,b.x2)-1&&a.x1<=Math.max(b.x1,b.x2)+1&&b.z1>=Math.min(a.z1,a.z2)-1&&b.z1<=Math.max(a.z1,a.z2)+1)corners.push({x:a.x1,z:b.z1});
 corners.push({x:-120,z:0});
 const roadRects=COMMUNITY_ROADS.map(r=>communityRoadRect(r));
 function free(item,margin){
  const f=footprint(item,margin),{x,z}=item,r=item.car?2.4:.2;
  if(taken.some(t=>meets(f,t)))return 'taken';
  if(obstacles.some(o=>!(o.minY>2.4)&&!o.houseId&&meets(f,o)))return 'obstacle';
  if(vehicles.some(v=>Math.hypot(v.x-x,v.z-z)<(item.car?6.2:3.2)))return 'vehicle';
  if(near(x,z,item.car?3:1.1,keepClear))return 'keep clear';
  if(plazaReserved(x,z,1.5))return 'plaza';
  if(!item.wall&&near(x,z,.55+r*.25,trees))return 'tree';
  if(item.car){
   if(corners.some(c=>Math.abs(c.x-x)<13.5&&Math.abs(c.z-z)<13.5))return 'corner';
   if(!item.drive&&drives.some(d=>meets(f,{minX:d.minX-.9,maxX:d.maxX+.9,minZ:d.minZ-4,maxZ:d.maxZ+4})))return 'driveway';
  }else{
   if(drives.some(d=>meets(f,d)))return 'driveway';
   if(MAPLE_STREETS.some(n=>Math.abs(x-n)<CURB+.12&&Math.abs(z)<158||Math.abs(z-n)<CURB+.12&&x>-128&&x<158)&&!item.road)return 'road';
   if(!item.road&&roadRects.some(q=>withinRect(x,z,q,.12)))return 'road';
  }
  return null;
 }
 function put(model,x,z,yaw=0,extra={}){
  const {margin=.12,...rest}=extra,item={model,x,z,yaw,...rest},why=free(item,margin);if(why){dropped[why]=(dropped[why]||0)+1;return null;}
  items.push(item);if(item.car||SOLID[model])taken.push(footprint(item,.05));return item;
 }
 const park=(x,z,yaw,seed,extra={})=>{const r=dice(seed,x,z,3),model=r<.5?'gls':r<.95?'mustang':'senna',colours=model==='senna'?SPORT_COLOURS:CAR_COLOURS;
  // The next colour along if a neighbour already wears this one on the same model.
  let c=Math.floor(dice(x,z,seed,9)*colours.length);while(items.some(i=>i.model===model&&i.paint===colours[c%colours.length]&&Math.hypot(i.x-x,i.z-z)<9))c++;
  return put(model,x+(dice(x,z,5)-.5)*.16*Math.abs(Math.cos(yaw)),z+(dice(x,z,6)-.5)*.16*Math.abs(Math.sin(yaw)),yaw+(dice(x,z,7)-.5)*.035,{car:CAR_SIZE[model],paint:colours[c%colours.length],margin:.45,...extra});};
 const sign=(kind,x,y,z,yaw)=>signs.push({kind,x,y,z,yaw});
 const post=(kind,x,z,yaw,extra)=>{const p=put('signpost',x,z,yaw,extra);if(p)sign(kind,p.x,2.3,p.z,yaw);return p;};

 // ---- Homes: cars at the curb and in the drive, bins, hoops, toys
 // A hydrant needs its curb kept open, so hydrants go in before any car.
 const curbs=[];
 for(const [i,road] of COMMUNITY_ROADS.entries()){if(road.z1!==road.z2||road.x2-road.x1<100)continue;
  for(const [k,x] of [[0,-256],[1,-192]]){const side=(i+k)%2?1:-1,h=put('hydrant',x+3.1,road.z1+side*VERGE,side>0?Math.PI:0);if(h)curbs.push({x:h.x,z:road.z1+side*PARK,r:2.2});}
 }
 for(const x of [-66,-101]){const h=put('hydrant',x,-60-VERGE,0);if(h)curbs.push({x:h.x,z:-60-PARK,r:2.2});}
 const parked=new Set(COMMUNITY_PARKED_CARS.map(c=>c.homeId));
 for(const [i,home] of homes.entries()){
  const reach=Math.abs(home.roadZ-home.z),front=home.d/2,drive=-home.w*.23,facing=home.heading===0?0:Math.PI,at=(x,z)=>communityPoint(home,x,z),family=home.id===familyHomeId,model=home.id===modelHomeId;
  // Traffic beside the north curb runs east, beside the south curb west.
  const lane=home.heading===0?Math.PI/2:-Math.PI/2,half=home.lotWidth/2+(home.lotWidth>20?2:0);
  for(const [k,x] of [4.4,10.2,-11.4].entries()){if(Math.abs(x)+2.3>half)continue;const p=at(x,reach-PARK);if(dice(i,k,11)<[.62,.46,.55][k]&&!near(p.x,p.z,3,curbs))park(p.x,p.z,lane,i+k*40);}
  if(!parked.has(home.id)&&!family&&!model&&dice(i,12)<.55){const p=at(drive+(dice(i,13)<.5?-1.55:1.55),front+4.1);park(p.x,p.z,facing+(dice(i,14)<.7?0:Math.PI),i+90,{drive:true});}
  // Collection day on Cedar Run: bins wait at the curb there and stand by the garage elsewhere.
  const out=home.street==='Cedar Run';
  if(out){for(const [k,m] of ['bin','recycling',dice(i,15)<.5?'yardwaste':null].entries())if(m){const p=at(drive-4.1-k*.74,reach-VERGE-.32);put(m,p.x,p.z,facing+(dice(i,k,16)-.5)*.35,{margin:.03});}}
  else for(const [k,m] of ['bin','recycling'].entries()){const p=at(-home.w/2-.62,front-.9-k*.8);put(m,p.x,p.z,facing-Math.PI/2,{margin:.02,wall:true});}
  if(dice(i,17)<.26&&!family){const p=at(drive-4.05,front+3.4);put('hoop',p.x,p.z,facing+Math.PI/2);}
  if(dice(i,18)<.30){const p=at(home.w*.34,front+4.6+dice(i,19)*2);put('toys',p.x,p.z,facing+dice(i,20)*6);}
  if(i%9===4){const p=at(half*.55,reach-11.1);put('library',p.x,p.z,facing);}
 }
 // ---- Power lines: one side of each street, a drop to every house
 function line(points,yaw){
  const poles=[];for(const [i,[x,z]] of points.entries()){const p=put(i%3===1?'transformer':'pole',x,z,yaw,{margin:.1});if(p)poles.push(p);}
  // Places on the pole where wires are tied, in its own left-right direction.
  const tie=(p,u,y,out=.14)=>[p.x+Math.cos(yaw)*u+Math.sin(yaw)*out,y,p.z-Math.sin(yaw)*u+Math.cos(yaw)*out];
  for(let i=1;i<poles.length;i++){const a=poles[i-1],b=poles[i],span=Math.hypot(a.x-b.x,a.z-b.z);if(span>70)continue;
   for(const u of [-1.12,-.42,1.12])wires.push({a:tie(a,u,9.32),b:tie(b,u,9.32),sag:span*.013,r:.011});
   for(const u of [-.8,.8])wires.push({a:tie(a,u,8.26),b:tie(b,u,8.26),sag:span*.016,r:.011});
   wires.push({a:tie(a,0,6.55,.2),b:tie(b,0,6.55,.2),sag:span*.022,r:.026});}
  return {poles,tie};
 }
 for(const road of COMMUNITY_ROADS){if(road.z1!==road.z2||road.x2-road.x1<100)continue;const z=road.z1;
  const {poles,tie}=line([-288,-256,-224,-192,-160].map(x=>[x,z-11.5]),0);
  // The wire bundle to each house leaves from the closest pole and meets the wall under the eaves.
  for(const home of homes.filter(h=>h.roadZ===z&&!h.existing)){const p=poles.reduce((m,q)=>!m||Math.abs(q.x-home.x)<Math.abs(m.x-home.x)?q:m,null);if(!p)continue;const s=Math.sign(p.x-home.x)||1,face=home.z+(home.heading===0?1:-1)*(home.d/2-.6);wires.push({a:tie(p,0,7.6,0),b:[home.x+s*(home.w/2+.02),5.6,face],sag:.45,r:.016});}
  const first=poles[0];if(first)put('cabinet',first.x+2.3,z-12.2,0);
  for(const p of poles.slice(1))if(dice(p.x,z,21)<.6)put('pedestal',p.x+.8,z-11.7,0);
 }
 const along=[-135,-105,-75,-45,-15,15,45,75,105,135];
 for(const [x,side] of [[-60,-1],[60,1]])line(along.map(p=>[x+side*VERGE,p]),Math.PI/2);
 // ---- Street names and rules
 for(const road of COMMUNITY_ROADS)if(road.z1===road.z2&&road.x2-road.x1>100){for(const x of [-287,-164]){const e=x<-200?-1:1,p=put('namepost',x,road.z1+10.9,0);if(p){sign(road.name,p.x,3,p.z,0);sign('Grove Park Drive',p.x,3.19,p.z,Math.PI/2);}post(e<0?'children':'speed',x-e*9,road.z1-e*VERGE,e<0?-Math.PI/2:Math.PI/2);}}
 post('speed',-86,-60+VERGE,-Math.PI/2);post('children',-58+VERGE+.6,-31,Math.PI);
 const names={'-120':'Orchard Avenue','-60':'Linden Avenue','0':'Main Avenue','60':'Harbor Avenue','120':'Station Avenue'},cross={'-120':'North Street','-60':'Elm Street','0':'Maple Street','60':'Market Street','120':'South Street'};
 for(const x of MAPLE_STREETS)for(const z of MAPLE_STREETS){const p=put('namepost',x+10.6,z+11.4,0);if(p){sign(cross[z],p.x,3,p.z,0);sign(names[x],p.x,3.19,p.z,Math.PI/2);}}

 // One small road repair, coned off in the parking lane mid-block. It goes in before the cars do.
 for(const [x,z] of [[27,5.5],[29.4,5.3],[31.8,5.35],[34.2,5.6]])put('cone',x,z,0,{road:true});
 put('barricade',25.6,6.3,Math.PI/2,{road:true});

 // ---- Downtown curbs. Each block face gets its own mix so no two repeat.
 const shops=buildings.filter(b=>b.shop);
 for(const vertical of [true,false])for(const road of MAPLE_STREETS)for(const side of [-1,1])for(const start of MAPLE_STREETS.slice(0,-1)){
  const spot=(along,out)=>vertical?[road+side*out,start+along]:[start+along,road+side*out],yaw=vertical?side>0?-Math.PI/2:Math.PI/2:side>0?Math.PI:0,key=[vertical?1:2,road,side,start],d=(...n)=>dice(...key,...n);
  const lane=vertical?side>0?0:Math.PI:side>0?-Math.PI/2:Math.PI/2,busy=shops.some(b=>{const [x,z]=spot(30,18);return Math.abs(b.x-x)<24&&Math.abs(b.z-z)<24;});
  const hydrantAt=d(1)<.5?18.6+Math.floor(d(2)*4)*6.4:null;
  if(hydrantAt){const [x,z]=spot(hydrantAt,VERGE),h=put('hydrant',x,z,yaw);if(h){const [a,b]=spot(hydrantAt,PARK);curbs.push({x:a,z:b,r:2.2});}}
  const run=Math.floor(d(3)*5),many=d(4)<.30?3:d(4)<.65?2:d(4)<.90?1:0;
  for(let k=0;k<5;k++){const s=17+k*6.5,[x,z]=spot(s,PARK),wanted=k>=run&&k<run+many||run+many>5&&k<run+many-5;
   if(wanted&&!near(x,z,3.4,curbs))park(x,z,lane,k+road);
   if(busy&&!near(x,z,3,curbs)&&d(k,5)<.42){const [a,b]=spot(s+2.7,VERGE);put('meter',a,b,yaw+Math.PI);}}
  const verge=(model,s,turn=0,extra)=>{const [x,z]=spot(s,VERGE+(SOLID[model][1]-.2)*(turn?0:1));return put(model,x,z,yaw+turn,extra);};
  if(d(6)<.34)verge('mailbox',14.6);
  if(d(7)<.38){verge('newsred',46.6);if(d(8)<.7)verge('newsblue',45.95,0,{margin:.02});}
  if(d(9)<.30)verge('planter',21.5+d(10)*16);
  if(busy&&d(11)<.30)verge(d(12)<.75?'bikes':'bikerack',24+d(13)*14);
  if(d(14)<.22)verge('cabinet',40+d(15)*4);
  if(d(16)<.55){const kind=d(17)<.4?'parking':d(17)<.72?'nopark':'speed',s=15.7+d(18)*28,[x,z]=spot(s,VERGE);post(kind,x,z,kind==='speed'?lane+Math.PI:yaw+Math.PI);}
  if(d(19)<.28){const [x,z]=spot(43+d(20)*2,VERGE+.55);put(d(21)<.6?'cartons':'can',x,z,yaw);}
 }
 // ---- Shop fronts and side walls
 for(const [i,b] of shops.entries()){if(!b.mapleBlock)continue;
  for(const side of [-1,1]){const z=b.z+side*b.d/2,yaw=side>0?0:Math.PI;
   for(const e of [-1,1])if(dice(i,side,e,31)<.55)put('boxplanter',b.x+e*(b.w/2-1.9),z+side*.86,yaw,{margin:.04});
   if(dice(i,side,32)<.5)put('board',b.x+(dice(i,side,33)<.5?-1:1)*1.75,z+side*2.7,yaw+(dice(i,34)-.5)*.5);
   if(/DINER|DELI|KETTLE|CRUST|CAFE/.test(b.shopName||'')||dice(i,side,35)<.16)for(const e of [-1,1])put('table',b.x+e*(b.w/2-2.7),z+side*2.5,yaw);}
  const e=dice(i,36)<.5?-1:1,x=b.x+e*(b.w/2+1.25);
  if(dice(i,37)<.62)put('dumpster',x,b.z+(dice(i,38)-.5)*4,e*Math.PI/2);
  if(dice(i,39)<.6)put('cartons',b.x+e*(b.w/2+.62),b.z+3.4+dice(i,40),e*Math.PI/2);
  if(dice(i,41)<.6)for(const k of [0,1])put(k?'recycling':'bin',b.x-e*(b.w/2+.8),b.z-2.6+k*.8,-e*Math.PI/2,{margin:.04});
 }
 return {items,signs,wires,curbs,dropped};
}

// ---------------------------------------------------------------- the kit file
export function decodeStreetKit(buffer){
 const view=new DataView(buffer);if(buffer.byteLength<16||view.getUint32(0,false)!==0x4b495431)throw Error('Not a street kit');
 const size=view.getUint32(4,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,size))),base=8+size;if(head.version!==1)throw Error('Unknown street kit version');
 const colour=new THREE.Color(),palette=head.palette.map(p=>{colour.setHex(p.color,THREE.LinearSRGBColorSpace);return {rgb:[colour.r,colour.g,colour.b].map(v=>Math.round(v*255)),surface:[Math.round(p.roughness*255),Math.round(p.metalness*255),p.kind]};});
 const geometry=e=>{
  const n=e.points;let at=base+e.offset;const raw=new Uint16Array(buffer,at,n*3);at+=n*6;at+=(4-(at-base)%4)%4;const tail=new Uint8Array(buffer,at,n*4);at+=n*4;const index=e.wide?new Uint32Array(buffer,at,e.triangles*3):new Uint16Array(buffer,at,e.triangles*3);
  const position=new Float32Array(n*3),normal=new Int8Array(n*3),color=new Uint8Array(n*3),surface=new Uint8Array(n*3);
  for(let i=0;i<n;i++){const p=palette[tail[i*4+3]];if(!p)throw Error('Bad street kit colour');for(let k=0;k<3;k++){position[i*3+k]=e.min[k]+raw[i*3+k]/65535*e.span[k];normal[i*3+k]=tail[i*4+k]<<24>>24;color[i*3+k]=p.rgb[k];surface[i*3+k]=p.surface[k];}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));g.setAttribute('color',new THREE.BufferAttribute(color,3,true));g.setAttribute('surface',new THREE.BufferAttribute(surface,3));g.setIndex(new THREE.BufferAttribute(new Uint32Array(index),1));return g;
 };
 return Object.fromEntries(Object.entries(head.models).map(([name,m])=>[name,{...m,near:geometry(m.near),far:geometry(m.far),...(m.mid&&{mid:geometry(m.mid)})}]));
}
// Without the car file the streets keep their props and the kerbs stay empty.
export async function loadStreetModels(){const [props,cars]=await Promise.all([loadStreetKit(),loadStreetKit(PARKED_CARS_URL).catch(error=>{console.warn('Parked cars unavailable.',error);return {};})]);return {...props,...cars};}
export async function loadStreetKit(url=STREET_KIT_URL){const r=await fetch(url);if(!r.ok)throw Error('Street kit unavailable');return decodeStreetKit(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());}

export function createKitMaterial({car=false}={}){
 const m=new THREE.MeshPhysicalMaterial({name:'Street kit',vertexColors:true,roughness:1,metalness:1,clearcoat:1,clearcoatRoughness:.09,envMapIntensity:1});
 m.customProgramCacheKey=()=>car?'street-car-v1':'street-kit-v1';if(car){m.name='Parked cars';m.userData.vehicleReflect=1.3;}
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 surface;\nvarying vec3 vKit;varying vec3 vKitPlace;\n'+s.vertexShader.replace('#include <color_vertex>',`vKit=vec3(surface.xy/255.0,surface.z);
// Colours are stored as seen on screen, which keeps dark ones smooth in eight bits.
vColor=vec4(pow(color,vec3(2.2)),1.0);
#ifdef USE_BATCHING_COLOR
if(surface.z>.5&&surface.z<1.5)vColor.rgb=getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
#endif`).replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
vec4 kitPlace=vec4(transformed,1.0);
#ifdef USE_BATCHING
kitPlace=batchingMatrix*kitPlace;
#endif
vKitPlace=vec3((modelMatrix*kitPlace).xz,position.y);`);
  s.fragmentShader='varying vec3 vKit;varying vec3 vKitPlace;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
// Road dust near the ground, and slow uneven fading, so nothing looks fresh from the box.
float kitGloss=step(.5,vKit.z),kitDust=(1.0-smoothstep(.05,.62,vKitPlace.z))*(.55+.45*sin(vKitPlace.x*1.7+vKitPlace.y*2.3));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.18,.155),kitDust*.22);
diffuseColor.rgb*=1.0-.09*(1.0-kitGloss)*(.5+.5*sin(vKitPlace.x*5.1)*sin(vKitPlace.y*4.3+vKitPlace.z*6.0));`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vKit.x+kitDust*.25,.04,1.0);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vKit.y;')
   .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=kitGloss*(1.0-kitDust*.7);');
  // One material covers the whole car, so tyres and trim are told here to mirror less of the street than paint.
  if(car)s.fragmentShader=s.fragmentShader.replace('sin(vKitPlace.x*1.7+vKitPlace.y*2.3));','sin(vKitPlace.x*1.7+vKitPlace.y*2.3))*.3;').replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\nfloat carMirror=vKit.x>.8?.06:mix(.38+.5*vKit.y,vKit.z>1.5?.6:1.0,kitGloss);iblIrradiance*=carMirror;radiance*=carMirror;clearcoatRadiance*=carMirror;');
 };
 return m;
}

// ---------------------------------------------------------------- sign faces
const CELL=256,SHEET_W=4,SHEET_H=6;
export function signSheet(document,names){
 const c=document.createElement('canvas');c.width=CELL*SHEET_W;c.height=CELL*SHEET_H;const q=c.getContext('2d'),place=new Map();q.textAlign='center';q.textBaseline='middle';q.fillStyle='#8d9193';q.fillRect(0,0,c.width,c.height);
 const text=(s,x,y,size,colour,weight=800,width=200)=>{q.fillStyle=colour;q.font=`${weight} ${size}px Arial, sans-serif`;q.fillText(s,x,y,width);};
 const panel=(kind,col,x,y,w,h,draw)=>{place.set(kind,{u:col,x,y,w,h});q.save();draw(x,y,w,h);q.restore();};
 const plate=(x,y,w,h,back,edge)=>{q.fillStyle=back;q.fillRect(x,y,w,h);q.strokeStyle=edge;q.lineWidth=6;q.strokeRect(x+8,y+8,w-16,h-16);};
 panel('speed',0,0,0,205,256,(x,y,w,h)=>{plate(x,y,w,h,'#f1efe6','#17191b');text('SPEED',w/2,48,46,'#17191b');text('LIMIT',w/2,92,46,'#17191b');text('25',w/2,178,124,'#17191b');});
 panel('nopark',0,256,0,171,256,(x,y,w,h)=>{plate(x,y,w,h,'#f1efe6','#b3261e');text('NO',x+w/2,52,58,'#b3261e');text('PARKING',x+w/2,102,33,'#b3261e',800,140);text('CORNER',x+w/2,146,27,'#b3261e');text('TO HERE',x+w/2,178,27,'#b3261e');text('\u2190',x+w/2,220,48,'#b3261e');});
 panel('parking',0,512,0,171,256,(x,y,w,h)=>{plate(x,y,w,h,'#f1efe6','#1f6b45');text('2 HOUR',x+w/2,52,40,'#1f6b45',800,140);text('PARKING',x+w/2,98,33,'#1f6b45',800,140);text('9AM TO 6PM',x+w/2,144,24,'#1f6b45',700,140);text('MON TO SAT',x+w/2,174,22,'#1f6b45',700,140);text('\u2194',x+w/2,218,48,'#1f6b45');});
 panel('children',0,768,0,256,256,(x,y,w,h)=>{q.fillStyle='#e0b020';q.fillRect(x,y,w,h);q.strokeStyle='#17191b';q.lineWidth=7;q.strokeRect(x+12,y+12,w-24,h-24);
  // Drawn turned by an eighth, because the plate hangs as a diamond.
  q.translate(x+w/2,y+h/2);q.rotate(Math.PI/4);q.fillStyle='#17191b';for(const [px,s] of [[-34,1],[30,.82]]){q.beginPath();q.arc(px,-44*s+(1-s)*30,13*s,0,7);q.fill();q.lineWidth=13*s;q.lineCap='round';q.strokeStyle='#17191b';const g=(...p)=>{q.beginPath();p.forEach(([a,b],i)=>q[i?'lineTo':'moveTo'](px+a*s,b*s+(1-s)*30));q.stroke();};g([0,-24],[2,14]);g([2,14],[-16,50]);g([2,14],[20,46]);g([0,-18],[-22,4]);g([0,-18],[22,0]);}});
 [...names].forEach((name,i)=>panel(name,0,i%2*512,CELL+Math.floor(i/2)*96,512,96,(x,y,w,h)=>{q.fillStyle='#1c6146';q.fillRect(x,y,w,h);q.strokeStyle='#e9ece6';q.lineWidth=4;q.strokeRect(x+7,y+7,w-14,h-14);text(name,x+w/2,y+h/2+3,58,'#eef0ea',700,w-50);}));
 // Plain metal for the backs.
 place.set('back',{x:1000,y:c.height-24,w:16,h:16});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return {texture:t,place,width:c.width,height:c.height};
}
const PLATES=Object.freeze({speed:[.61,.762],nopark:[.32,.48],parking:[.32,.48],children:[.66,.66]});
function signGeometry(signs,sheet,ground){
 const position=[],normal=[],uv=[],index=[];
 for(const s of signs){const [w,h]=PLATES[s.kind]||[.98,.184],named=!PLATES[s.kind],turn=s.kind==='children'?Math.PI/4:0,c=Math.cos(s.yaw),n=Math.sin(s.yaw),y0=ground(s.x,s.z)+s.y,p=sheet.place.get(s.kind);if(!p)continue;
  for(const face of [1,-1]){const back=face<0&&!named,q=back?sheet.place.get('back'):p,base=position.length/3,out=face*(named?.016:.012)+(named?0:.012);
   for(const [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){const lx=a*w*face,ly=b*h,rx=lx*Math.cos(turn)-ly*Math.sin(turn),ry=lx*Math.sin(turn)+ly*Math.cos(turn);position.push(s.x+c*rx+n*out,y0+ry,s.z-n*rx+c*out);normal.push(n*face,0,c*face);uv.push((q.x+(a+.5)*q.w)/sheet.width,1-(q.y+(.5-b)*q.h)/sheet.height);}
   index.push(base,base+1,base+2,base,base+2,base+3);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);return g;
}
// ---------------------------------------------------------------- wires
const WIRE_STEPS=12;
export function wireGeometry(wires,ground){
 const position=[],offset=[],index=[],a=new THREE.Vector3(),b=new THREE.Vector3(),side=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
 for(const w of wires){a.set(...w.a);b.set(...w.b);const ga=ground(a.x,a.z),gb=ground(b.x,b.z);side.subVectors(b,a).setY(0).normalize().cross(up);
  for(let i=0;i<=WIRE_STEPS;i++){const t=i/WIRE_STEPS,base=position.length/3,x=a.x+(b.x-a.x)*t,y=a.y+ga+(b.y+gb-a.y-ga)*t-4*w.sag*t*(1-t),z=a.z+(b.z-a.z)*t;
   for(let k=0;k<3;k++){const q=k*Math.PI*2/3+.5;position.push(x,y,z);offset.push(side.x*Math.cos(q)*w.r,Math.sin(q)*w.r,side.z*Math.cos(q)*w.r,w.r);if(i<WIRE_STEPS){const n=(k+1)%3;index.push(base+k,base+3+k,base+n,base+n,base+3+k,base+3+n);}}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('offset',new THREE.Float32BufferAttribute(offset,4));g.setIndex(index);g.computeBoundingSphere();return g;
}
export function createWireMaterial(){
 const size={value:.0011},m=new THREE.MeshBasicMaterial({name:'Overhead wires',color:0x1b1e20,transparent:true,depthWrite:false,side:THREE.DoubleSide});m.userData.pixel=size;m.customProgramCacheKey=()=>'street-wire-v1';
 // A far wire is thinner than a pixel and would break into dots. Draw it a pixel wide and fainter instead.
 m.onBeforeCompile=s=>{s.uniforms.wirePixel=size;s.vertexShader='attribute vec4 offset;uniform float wirePixel;varying float vWire;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{float away=distance((modelMatrix*vec4(position,1.0)).xyz,cameraPosition),wide=max(offset.w,away*wirePixel*1.05);vWire=clamp(offset.w/wide,.0,1.0);transformed+=offset.xyz*(wide/offset.w);}');s.fragmentShader='varying float vWire;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vWire*.92;');};
 return m;
}

// ---------------------------------------------------------------- in the city
export const DETAIL_RANGE=Object.freeze({carNear:15,car:46,prop:26});
export function createStreetLife({scene,obstacles,groundHeight,document=globalThis.document,contactShadow=null,plan,loadKit=loadStreetModels,onCarMaterial=()=>{},onChange=()=>{},occupied=()=>[]}){
 let group=null,on=false,loading=null,failed=false,batches=[],entries=[],last=null,wireMaterial=null;const matrix=new THREE.Matrix4(),turn=new THREE.Matrix4(),paint=new THREE.Color();
 function build(kit){
  const layout=plan(),items=layout.items.filter(i=>!i.car||kit[i.model]);
  group=new THREE.Group();group.name='Street life';group.userData.cameraIgnore=true;
  const ids=new Map(),stock=(list,name,material)=>{
   if(!list.length)return null;const models=[...new Set(list.map(i=>i.model))];let points=0,corners=0;for(const m of models){if(!kit[m])throw Error('Missing street model '+m);for(const g of [kit[m].near,kit[m].mid,kit[m].far])if(g){points+=g.attributes.position.count;corners+=g.index.count;}}
   const batch=new THREE.BatchedMesh(list.length,points,corners,material);batch.name=name;batch.castShadow=batch.receiveShadow=true;batch.sortObjects=false;
   for(const m of models)ids.set(m,Object.fromEntries(['near','mid','far'].filter(l=>kit[m][l]).map(l=>[l,batch.addGeometry(kit[m][l])])));batches.push(batch);return batch;
  };
  const paintwork=createKitMaterial({car:true}),props=stock(items.filter(i=>!i.car),'Street props',createKitMaterial()),parked=stock(items.filter(i=>i.car),'Parked cars',paintwork);if(parked)onCarMaterial(paintwork);
  entries=items.map(item=>{const batch=item.car?parked:props,id=batch.addInstance(ids.get(item.model).far),y=item.car&&!item.drive||item.road?.06:groundHeight(item.x,item.z);matrix.makeRotationY(item.yaw).setPosition(item.x,y,item.z);batch.setMatrixAt(id,matrix);batch.setColorAt(id,paint.setHex(item.paint??0xffffff));
   const s=SOLID[item.model],tall=item.car?1.9:s?.[2],obstacle=item.car||s?{...footprint(item),minY:y-.1,maxY:y+tall,kind:item.car?'street-car':'street-prop'}:null;return {item,batch,id,y,obstacle,ids:ids.get(item.model),level:'far',hidden:false};});
  for(const batch of batches){batch.computeBoundingSphere();group.add(batch);}
  const sample=contactShadow?.(2.35,5.1,0),cars=entries.filter(e=>e.item.car);
  if(sample){const shade=new THREE.InstancedMesh(sample.geometry,sample.material,cars.length);cars.forEach((e,i)=>{sample.position.set(e.item.x,e.y+.012,e.item.z);sample.rotation.set(-Math.PI/2,0,0);sample.updateMatrix();turn.makeRotationY(e.item.yaw);matrix.makeTranslation(e.item.x,e.y+.012,e.item.z).multiply(turn).multiply(turn.makeRotationX(-Math.PI/2)).scale(sample.scale);shade.setMatrixAt(i,matrix);e.shade=i;});shade.name='Shade under parked cars';shade.renderOrder=sample.renderOrder;shade.userData.grassIgnore=true;group.userData.shade=shade;group.add(shade);}
  const sheet=signSheet(document,new Set(layout.signs.map(s=>s.kind).filter(k=>!PLATES[k]))),signs=new THREE.Mesh(signGeometry(layout.signs,sheet,groundHeight),new THREE.MeshStandardMaterial({name:'Street signs',map:sheet.texture,roughness:.42,metalness:.1}));signs.name='Street signs';signs.castShadow=signs.receiveShadow=true;group.add(signs);
  wireMaterial=createWireMaterial();const wires=new THREE.Mesh(wireGeometry(layout.wires,groundHeight),wireMaterial);wires.name='Overhead wires';wires.userData.grassIgnore=true;group.add(wires);
  scene.add(group);group.visible=false;
 }
 function show(e,visible){if(e.hidden===!visible)return;e.hidden=!visible;e.batch.setVisibleAt(e.id,visible);const shade=group.userData.shade;if(shade&&e.shade!=null&&!visible){shade.setMatrixAt(e.shade,matrix.makeScale(0,0,0));shade.instanceMatrix.needsUpdate=true;}}
 const solid=e=>{if(!e.obstacle)return;const i=obstacles.indexOf(e.obstacle),want=on&&!e.hidden;if(want&&i<0)obstacles.push(e.obstacle);else if(!want&&i>=0)obstacles.splice(i,1);};
 // Takes away anything standing where a person or car already is, so nobody is ever walled in.
 function makeRoom(places){if(!batches.length)return 0;let n=0;for(const e of entries){if(e.hidden||!e.obstacle)continue;const f=footprint(e.item);if(places.some(p=>p.x>f.minX-p.r&&p.x<f.maxX+p.r&&p.z>f.minZ-p.r&&p.z<f.maxZ+p.r)){show(e,false);solid(e);n++;}}if(n)onChange();return n;}
 function apply(){if(!group)return;group.visible=on;if(on)makeRoom(occupied());for(const e of entries)solid(e);onChange();last=null;}
 function set(value){value=!!value&&!failed;if(value===on)return on;on=value;if(on&&!group&&!loading)loading=Promise.resolve().then(()=>loadKit()).then(kit=>{build(kit);apply();}).catch(error=>{failed=true;on=false;group?.removeFromParent();group=null;batches=[];entries=[];console.warn('Street props unavailable.',error);});else apply();return on;}
 function update(p,{height=1000,fov=60}={}){if(!on||!batches.length)return;wireMaterial.userData.pixel.value=2*Math.tan(fov*Math.PI/360)/height;if(last&&Math.hypot(p.x-last.x,p.z-last.z)<3)return;last={x:p.x,z:p.z};
  for(const e of entries){const d=Math.hypot(e.item.x-p.x,e.item.z-p.z),hold=l=>e.level===l?1.15:1,level=!e.item.car?d<DETAIL_RANGE.prop*hold('near')?'near':'far':d<DETAIL_RANGE.carNear*hold('near')?'near':d<DETAIL_RANGE.car*(e.level==='far'?1:1.15)?'mid':'far';if(level!==e.level){e.level=level;e.batch.setGeometryIdAt(e.id,e.ids[level]);}}}
 return {set,update,makeRoom,get ready(){return loading??Promise.resolve();},get active(){return on;},get group(){return group;},get entries(){return entries;}};
}
