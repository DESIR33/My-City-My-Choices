import * as THREE from 'three';
// Window glass with a room behind it. The room is worked out per pixel from the
// viewing angle, so hundreds of windows cost one flat pane each and no geometry.
// What a shop window shows. The number travels to the shader with each pane.
export const SHOP_KINDS=Object.freeze({goods:1,flowers:2,dining:3,workshop:4,office:5,fashion:6});
export function shopKind(name=''){
 if(/FLOR|FLOWER|FERN/.test(name))return 'flowers';
 if(/DINER|DELI|KETTLE|CRUST|CAFE/.test(name))return 'dining';
 if(/MOTORS|HARDWARE|REPAIR|CYCLE/.test(name))return 'workshop';
 if(/HOMES|OFFICES|HELP|MERIDIAN|ALDER|CEDAR|TRAVEL|STUDIO/.test(name))return 'office';
 if(/THREAD|NEEDLE|TAILOR/.test(name))return 'fashion';
 return 'goods';
}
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
   pane.set([u,b*p.height,p.width,p.height],o*4);room.set([p.seed,p.shop?(SHOP_KINDS[p.shop]||1):0,p.sill,(p.roomHeight>3?310:270)+p.depth],o*4);
  });
  index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
 g.setAttribute('pane',new THREE.BufferAttribute(pane,4));g.setAttribute('room',new THREE.BufferAttribute(room,4));g.setIndex(index);return g;
}
export function createRoomGlass(){
 const uniforms={roomDay:{value:1},roomNight:{value:0}};
 const material=new THREE.MeshPhysicalMaterial({name:'Glass with rooms behind',color:0x050607,roughness:.06,metalness:0,ior:1.9});
 material.customProgramCacheKey=()=>'room-glass-v2';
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
 float seed=vRoom.x,kind=vRoom.y,shop=min(kind,1.0),tall=vRoom.w>300.0?3.1:2.7,deep=mod(vRoom.w,10.0);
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
  if(kind<1.5){
   // Goods on three shelves just inside the glass.
   float s=.85/d.z;vec3 g=p+d*s;
   if(s<t){float row=floor((g.y-.35)/.62),inside=(g.y-.35)-row*.62,cell=floor(g.x/.24),r=roomHash2(vec2(cell,row+seed*17.0));
    if(row>=0.0&&row<3.0&&abs(g.x)<halfW-.25){
     if(inside<.035)col=vec3(.30,.20,.12);
     else if(r>.16&&inside<.2+.32*r&&abs(fract(g.x/.24)-.5)<.42)col=mix(mix(vec3(.62,.24,.16),vec3(.78,.62,.28),roomHash2(vec2(cell+5.0,row))),vec3(.22,.40,.36),step(.6,roomHash2(vec2(cell,row+9.0))))*(.75+.25*r);
    }}
  }else if(kind<2.5){
   // Two tiers of buckets with bunches of flowers.
   for(int k=1;k>=0;k--){float tier=float(k),s=(.55+tier*.5)/d.z;vec3 g=p+d*s;if(s>t||abs(g.x)>halfW-.2)continue;
    float wide=.36,cell=floor(g.x/wide+tier*.5),x=(fract(g.x/wide+tier*.5)-.5)*wide,base=.35+tier*.62,y=g.y-base,r=roomHash2(vec2(cell,tier+seed*7.0));
    if(y>-.06&&y<0.0)col=vec3(.27,.19,.12);
    if(y>=0.0&&y<.26&&abs(x)<.10+.08*y)col=mix(vec3(.34,.37,.38),vec3(.20,.31,.27),step(.5,r))*(1.0-abs(x)*3.0);
    vec2 q=vec2(x,y-.42)/vec2(.17,.19);float edge=dot(q,q)+(roomHash2(floor(g.xy*38.0))-.5)*.5;
    if(edge<1.0){vec2 c2=floor(g.xy*24.0);float n=roomHash2(c2+cell);vec3 bloom=r<.3?vec3(.80,.28,.36):r<.55?vec3(.85,.68,.22):r<.78?vec3(.84,.80,.74):vec3(.50,.34,.62);
     col=length(fract(g.xy*24.0)-.5)<.46&&n>.34?bloom*(.75+.4*n):vec3(.13,.24,.10)*(.7+n*.6);}
   }
  }else if(kind<3.5){
   // Tables and chairs with pendant lamps above them.
   float s=1.5/d.z;vec3 g=p+d*s;
   if(s<t&&abs(g.x)<halfW){float cell=floor(g.x/1.25),x=(fract(g.x/1.25)-.5)*1.25,ax=abs(x);
    if(ax<.30&&abs(g.y-.75)<.022)col=vec3(.44,.27,.15);
    else if(ax<.03&&g.y<.75)col=vec3(.09,.09,.09);
    else if(abs(ax-.45)<.035&&g.y<.95||abs(ax-.35)<.13&&abs(g.y-.46)<.025||abs(ax-.27)<.02&&g.y<.46)col=vec3(.21,.12,.07);
    else if(ax<.05&&g.y>.77&&g.y<.9)col=vec3(.75,.72,.62);
    else if(ax<.007&&g.y>2.2)col=vec3(.05);
    else if(g.y<2.22&&g.y>2.0&&ax<.05+(2.22-g.y)*.55)col=g.y<2.035?vec3(1.9,1.45,.85):vec3(.12,.23,.20);
   }
  }else if(kind<4.5){
   // Tool chests and parts on deep racking.
   float s=1.1/d.z;vec3 g=p+d*s;col*=.8;
   if(s<t&&abs(g.x)<halfW-.1){float row=floor((g.y-.15)/.78),inside=(g.y-.15)-row*.78,cell=floor(g.x/.55),x=fract(g.x/.55),r=roomHash2(vec2(cell,row+seed*3.0));
    if(row>=0.0&&row<3.0){if(inside<.05)col=vec3(.17,.20,.24);
     else if(r>.2&&x>.06&&x<.94&&inside<.24+.34*r){col=(r<.45?vec3(.55,.12,.08):r<.7?vec3(.62,.46,.10):vec3(.26,.30,.33))*(.8+.2*step(.12,fract(inside*7.0)));}}
    if(abs(x-.03)<.03)col=vec3(.15,.18,.22);}
  }else if(kind>5.5){
   // Dress forms in front of a clothes rail.
   float s=1.5/d.z;vec3 g=p+d*s;
   if(s<t&&abs(g.x)<halfW-.15){float cell=floor(g.x/.13),x=(fract(g.x/.13)-.5),r=roomHash2(vec2(cell,seed*11.0));
    if(abs(g.y-1.72)<.018)col=vec3(.10);else if(g.y<1.70&&g.y>.62+.4*roomHash2(vec2(floor(cell/3.0),seed))&&abs(x)<.44)col=mix(mix(vec3(.55,.30,.28),vec3(.24,.34,.44),step(.35,r)),vec3(.72,.66,.54),step(.7,r))*(.7+.5*(.5-abs(x)));}
   s=.75/d.z;g=p+d*s;
   if(s<t&&abs(g.x)<halfW-.2){float wide=1.15,cell=floor(g.x/wide),x=(fract(g.x/wide)-.5)*wide,r=roomHash2(vec2(cell+3.0,seed*5.0)),y=g.y-.35;
    float torso=.15+.05*smoothstep(.85,1.15,y)-.045*(1.0-abs(clamp((y-.8)/.12,-1.0,1.0))),skirt=.10+.17*smoothstep(.85,.25,y);
    if(y>1.24&&y<1.32&&abs(x)<.045)col=vec3(.70,.60,.46);else if(y>.8&&y<1.24&&abs(x)<torso*(1.0-.55*smoothstep(1.14,1.24,y)))col=(r<.34?vec3(.52,.20,.22):r<.67?vec3(.20,.36,.40):vec3(.74,.62,.36))*(1.0-abs(x)*1.8);
    else if(y>.25&&y<=.8&&abs(x)<skirt)col=(r<.34?vec3(.24,.25,.30):r<.67?vec3(.66,.58,.46):vec3(.28,.33,.26))*(.72+.28*step(.4,fract(x*16.0)));
    else if(y>0.0&&abs(x)<.018||y>-.02&&y<.03&&abs(x)<.17)col=vec3(.10);}
  }else{
   // Desks with screens and a framed picture.
   float s=2.0/d.z;vec3 g=p+d*s;
   if(s<t&&abs(g.x)<halfW){float x=(fract(g.x/1.9)-.5)*1.9,ax=abs(x);
    if(ax<.62&&abs(g.y-.74)<.025)col=vec3(.50,.38,.25);else if(abs(ax-.57)<.025&&g.y<.74||ax<.57&&g.y<.74&&g.y>.45)col=vec3(.36,.35,.33);
    else if(abs(x+.12)<.27&&abs(g.y-1.06)<.17)col=abs(x+.12)<.25&&abs(g.y-1.06)<.15?vec3(.20,.32,.42):vec3(.05);
    else if(abs(x+.12)<.03&&g.y>.74&&g.y<.9)col=vec3(.08);else if(abs(x-.36)<.09&&g.y>.76&&g.y<1.08)col=g.y<.86?vec3(.62,.58,.5):vec3(.16,.30,.14);}
  }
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
