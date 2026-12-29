import * as THREE from 'three';
import {BLOCK_STYLES} from './downtown-styles.js';
import {CIVIC_SHOPS} from './civic-exteriors.js';
import {HOME_PALETTES} from './home-exteriors.js';
import {COMMUNITY_ROADS} from './world-rules.js';
// New look only: a stand-in for the street, drawn into the sky capture so shade picks up colour from nearby
// walls and windows reflect a street instead of open sky. Every building is one plain block with its real
// position, height and wall colour. The whole stand-in is a single draw call and is never shown directly.
export const REACH=130,CLEARANCE=5,EYE=3,LIMIT=220;
const LAWN=0x676b4e,ASPHALT=0x4c4d4f,PAVING=0xb3aea2,STREETS=[-120,-60,0,60,120],OTHER=0xa39c8f,TOWER=0x7d8f98;
export function wallColour(b){
 const style=BLOCK_STYLES[b.x+','+b.z];if(style)return style.wall[1];
 const shop=CIVIC_SHOPS.find(s=>Math.abs(s.x-b.x)<2&&Math.abs(s.front-b.z)<14);if(shop)return shop.wall[1];
 if(b.residential)return HOME_PALETTES[b.palette]?.siding??OTHER;return b.skyscraper?TOWER:OTHER;
}
// Lawns, roads and pavements around downtown and Maple Grove as flat boxes: [x,z,width,depth,top,colour].
// Tops are stepped further apart than in the city so distant layers never flicker in the capture.
export function groundPlan(){
 const list=[[0,0,340,340,0,LAWN],[-228,-90,170,300,0,LAWN]];
 for(const s of STREETS){list.push([0,s,340,21,.08,PAVING],[s,0,21,340,.08,PAVING]);}
 for(const s of STREETS){list.push([0,s,340,15,.16,ASPHALT],[s,0,15,340,.16,ASPHALT]);}
 for(const r of COMMUNITY_ROADS){const x=(r.x1+r.x2)/2,z=(r.z1+r.z2)/2,w=Math.abs(r.x1-r.x2),d=Math.abs(r.z1-r.z2),n=(r.halfWidth??4.5)*2;for(const [extra,top,colour] of [[5,.12,PAVING],[0,.2,ASPHALT]])list.push([x,z,(w||n)+(w?0:extra),(d||n)+(d?0:extra),top,colour]);}
 return list;
}
// Standing against a wall must not turn half the city's light into that wall.
export function captureSpot(position,buildings){
 let {x,z}=position;for(const b of buildings){const dx=x-b.x,dz=z-b.z,ox=b.w/2+CLEARANCE-Math.abs(dx),oz=b.d/2+CLEARANCE-Math.abs(dz);if(ox>0&&oz>0){if(ox<oz)x+=ox*(dx<0?-1:1);else z+=oz*(dz<0?-1:1);}}
 return {x,z};
}
export function createStreetReflection(buildings){
 const geometry=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),kind=new THREE.InstancedBufferAttribute(new Float32Array(LIMIT),1);geometry.setAttribute('kind',kind);
 const uniforms={sunDirection:{value:new THREE.Vector3(0,1,0)},sunLight:{value:new THREE.Color()},skyLight:{value:new THREE.Color()},night:{value:0}};
 const material=new THREE.ShaderMaterial({name:'Street stand-in for reflections',uniforms,vertexShader:`attribute float kind;varying vec3 vPlace,vNormalW,vColour;varying float vKind;
void main(){vec4 place=instanceMatrix*vec4(position,1.);vPlace=place.xyz;vNormalW=normal;vColour=instanceColor;vKind=kind;gl_Position=projectionMatrix*viewMatrix*modelMatrix*place;}`,
 fragmentShader:`uniform vec3 sunDirection,sunLight,skyLight;uniform float night;varying vec3 vPlace,vNormalW,vColour;varying float vKind;
void main(){vec3 n=normalize(vNormalW);float open=.55+.45*n.y;vec3 light=sunLight*max(0.,dot(n,sunDirection))+skyLight*open;vec3 colour=vColour*light;
 if(vKind>.5&&abs(n.y)<.5){vec2 cell=vec2((abs(n.x)>.5?vPlace.z:vPlace.x)/3.4,vPlace.y/3.3),f=fract(cell);float pane=step(.28,f.x)*step(f.x,.72)*step(.25,f.y)*step(f.y,.75);
  float lit=step(.6,fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.5453));
  colour=mix(colour,skyLight*.32+vec3(1.,.66,.33)*lit*night*.35,pane);}
 gl_FragColor=vec4(colour,1.);}`});
 const mesh=new THREE.InstancedMesh(geometry,material,LIMIT);mesh.name='Street stand-in for reflections';mesh.frustumCulled=false;
 const matrix=new THREE.Matrix4(),colour=new THREE.Color(),plan=groundPlan(),spot=new THREE.Vector3(Infinity,0,Infinity);
 const put=(i,x,y,z,w,h,d,c,k)=>{matrix.makeScale(w,h,d).setPosition(x,y,z);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colour.setHex(c));kind.setX(i,k);};
 function place(position){
  const near=buildings.filter(b=>b.height>0&&Math.hypot(b.x-position.x,b.z-position.z)<REACH+Math.max(b.w,b.d)/2).sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z)),at=captureSpot(position,near);
  let n=0;for(const [x,z,w,d,top,c] of plan)if(Math.abs(x-at.x)<w/2+400&&Math.abs(z-at.z)<d/2+400)put(n++,x,top-1,z,w,1,d,c,0);
  for(const b of near.slice(0,LIMIT-n))put(n++,b.x,0,b.z,b.w,b.residential?7.4:b.height,b.d,wallColour(b),1);
  mesh.count=n;mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=kind.needsUpdate=true;mesh.position.set(-at.x,-EYE,-at.z);mesh.updateMatrixWorld();spot.set(position.x,0,position.z);
 }
 // Light is divided by the environment's own strength, so a captured wall matches the real one beside it.
 function light({direction,sun,environmentIntensity,night}){const k=1/Math.max(.2,environmentIntensity);uniforms.sunDirection.value.copy(direction);uniforms.sunLight.value.copy(sun.color).multiplyScalar(sun.intensity*k/Math.PI);
  uniforms.skyLight.value.setRGB(.72,.8,.96).multiplyScalar(Math.max(.03,.95*(1-night)*Math.min(1,.15+sun.intensity/4)));uniforms.night.value=night;}
 return {mesh,place,light,uniforms,moved:p=>Math.hypot(p.x-spot.x,p.z-spot.z)};
}

// Eases the light from one capture to the next, so walking past a building never makes the light jump. The
// newer capture is drawn over the one on show, a little more each frame, at every roughness level.
const FADE=.4,SETTLED=6;
export function createEnvironmentFade(renderer){
 let shown=null,next=null,elapsed=0;
 const material=new THREE.ShaderMaterial({name:'Environment fade',uniforms:{map:{value:null},level:{value:0},amount:{value:0}},side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec3 vWay;void main(){vWay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform samplerCube map;uniform float level,amount;varying vec3 vWay;void main(){gl_FragColor=vec4(textureLod(map,vWay,level).rgb,amount);}'});
 const box=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material),room=new THREE.Scene(),camera=new THREE.CubeCamera(.1,10,null);room.add(box);
 function finish(){next?.dispose();next=null;}
 return {
  get texture(){return shown?.texture??null;},get fading(){return !!next;},
  // `snap` replaces the light at once, for the first capture and for jumps across the city.
  show(target,snap=false){finish();if(snap||!shown||shown.width!==target.width){shown?.dispose();shown=target;}else{next=target;elapsed=0;}},
  update(dt){
   if(!next||!(dt>0))return;elapsed+=dt;material.uniforms.map.value=next.texture;material.uniforms.amount.value=1-Math.exp(-dt/FADE);
   const clear=renderer.autoClear;renderer.autoClear=false;camera.renderTarget=shown;
   try{for(let level=0;level<shown.texture.mipmaps.length;level++){const size=shown.width>>level;material.uniforms.level.value=level;camera.activeMipmapLevel=level;shown.viewport.set(0,0,size,size);camera.update(renderer,room);}}
   finally{shown.viewport.set(0,0,shown.width,shown.width);renderer.autoClear=clear;}
   if(elapsed>FADE*SETTLED)finish();
  },
 };
}
