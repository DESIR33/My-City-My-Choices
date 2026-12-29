import * as THREE from 'three';
// Window glass with a room behind it. The room is worked out per pixel from the
// viewing angle, so hundreds of windows cost one flat pane each and no geometry.
export function roomPane({centre,normal,width,height,sill=.8,roomHeight=2.8,depth=4,seed=0,shop=false}){
 return {centre,normal,width,height,sill,roomHeight,depth,seed,shop};
}
export function roomPanesGeometry(panes){
 const n=panes.length,position=new Float32Array(n*12),normal=new Float32Array(n*12),pane=new Float32Array(n*16),room=new Float32Array(n*16),index=[];
 panes.forEach((p,i)=>{
  const nx=p.normal[0],nz=p.normal[1],tx=nz,tz=-nx;
  [[-1,0],[1,0],[1,1],[-1,1]].forEach(([a,b],k)=>{
   const o=i*4+k,u=a*p.width/2;
   position.set([p.centre[0]+tx*u,p.centre[1]+b*p.height,p.centre[2]+tz*u],o*3);normal.set([nx,0,nz],o*3);
   pane.set([u,b*p.height,p.width,p.height],o*4);room.set([p.seed,p.shop?1:0,p.sill,(p.roomHeight>3?310:270)+p.depth],o*4);
  });
  index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
 g.setAttribute('pane',new THREE.BufferAttribute(pane,4));g.setAttribute('room',new THREE.BufferAttribute(room,4));g.setIndex(index);return g;
}
export function createRoomGlass(){
 const uniforms={roomDay:{value:1},roomNight:{value:0}};
 const material=new THREE.MeshPhysicalMaterial({name:'Glass with rooms behind',color:0x050607,roughness:.06,metalness:0,ior:1.9});
 material.customProgramCacheKey=()=>'room-glass-v1';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='attribute vec4 pane;\nattribute vec4 room;\nvarying vec4 vPane;\nflat varying vec4 vRoom;\nvarying vec3 vRay;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
vec3 paneRay=(modelMatrix*vec4(transformed,1.0)).xyz-cameraPosition;
vRay=vec3(dot(paneRay,vec3(normal.z,0.0,-normal.x)),paneRay.y,-dot(paneRay,normal));vPane=pane;vRoom=room;`);
  shader.fragmentShader=`uniform float roomDay;uniform float roomNight;
// Flat: interpolated seeds round differently per pixel and speckle the rooms.
varying vec4 vPane;flat varying vec4 vRoom;varying vec3 vRay;
float roomHash(float n){return fract(sin(n*91.345)*47453.5453);}
float roomHash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 roomColour(){
 float seed=vRoom.x,shop=vRoom.y,tall=vRoom.w>300.0?3.1:2.7,deep=mod(vRoom.w,10.0);
 float a=roomHash(seed),b=roomHash(seed+3.7),c=roomHash(seed+9.1);
 vec3 d=normalize(vRay);d.z=max(d.z,.02);
 vec3 p=vec3(vPane.x,vPane.y+vRoom.z,0.0);
 float halfW=vPane.z*.5+.55+shop*.35;
 float tx=((d.x>0.0?halfW:-halfW)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.0?tall:0.0)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=deep/d.z,t=min(tz,min(tx,ty));
 vec3 h=p+d*t;
 vec3 wall=mix(mix(vec3(.62,.56,.47),vec3(.44,.50,.45),step(.45,a)),vec3(.46,.50,.56),step(.75,a));
 vec3 col;
 if(t==ty)col=d.y>0.0?vec3(.72,.70,.66):mix(vec3(.24,.15,.09),vec3(.34,.30,.26),shop)*(.85+.15*step(.5,fract(h.x*3.0)));
 else if(t==tx)col=wall*.82;
 else{
  col=wall;
  vec2 q=vec2(h.x-(b-.5)*halfW,h.y-1.65);
  if(shop<.5&&abs(q.x)<.42&&abs(q.y)<.3)col=mix(vec3(.10,.08,.07),mix(vec3(.55,.42,.25),vec3(.25,.38,.45),c),step(abs(q.x),.37)*step(abs(q.y),.25));
  if(shop<.5&&h.y<.95&&abs(h.x+(b-.5)*halfW)<.85)col=mix(vec3(.20,.24,.28),vec3(.33,.20,.15),step(.5,c))*(.7+.5*h.y);
 }
 col*=mix(1.0,.34,clamp(h.z/deep,0.0,1.0));
 if(shop>.5){
  // Goods on three shelves just inside the glass.
  float s=.85/d.z;vec3 g=p+d*s;
  if(s<t){float row=floor((g.y-.35)/.62),inside=(g.y-.35)-row*.62,cell=floor(g.x/.24),r=roomHash2(vec2(cell,row+seed*17.0));
   if(row>=0.0&&row<3.0&&abs(g.x)<halfW-.25){
    if(inside<.035)col=vec3(.30,.20,.12);
    else if(r>.16&&inside<.2+.32*r&&abs(fract(g.x/.24)-.5)<.42)col=mix(mix(vec3(.62,.24,.16),vec3(.78,.62,.28),roomHash2(vec2(cell+5.0,row))),vec3(.22,.40,.36),step(.6,roomHash2(vec2(cell,row+9.0))))*(.75+.25*r);
   }}
 }else{
  float drop=vPane.w*(b<.3?0.0:b*.62),top=vPane.w-vPane.y;
  if(top<drop)col=vec3(.66,.63,.56)*(.78+.22*smoothstep(.0,.35,fract(vPane.y*16.0)));
  else if(c>.42&&vPane.z*.5-abs(vPane.x)<.2+.1*a)col=mix(vec3(.58,.50,.42),vec3(.36,.42,.46),step(.7,c))*(.8+.2*sin(vPane.x*60.0));
 }
 float on=shop>.5?.75:step(.52,roomHash(seed+21.3));
 return col*(roomDay*.42+roomNight*(on*vec3(1.35,.98,.62)+.015));
}
`+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=roomColour();');
 };
 return {material,uniforms,setNight(night){uniforms.roomDay.value=1-night*.97;uniforms.roomNight.value=night;}};
}
