import * as THREE from 'three';
// Window glass with a room behind it. The room is worked out per pixel from the
// viewing angle, so hundreds of windows cost one flat pane each and no geometry.
//
// Rooms are pictures of modelled, properly lit interiors (tools/bake-window-rooms.py), wrapped onto the inside
// of a box, with furniture on see-through cards between the back wall and the glass. Until those pictures
// arrive, or if they never do, simple rooms are drawn in code instead.
// What a shop window shows. The number travels to the shader with each pane.
export const SHOP_KINDS=Object.freeze({goods:1,flowers:2,dining:3,workshop:4,office:5,fashion:6,books:7,market:8});
export const HOME_ROOMS=Object.freeze(['living','bedroom','kitchen','study','diningroom','lounge']);
const SHOPS=Object.keys(SHOP_KINDS),pairs=end=>[0,2,4].map(i=>[HOME_ROOMS[i]+end,HOME_ROOMS[i+1]+end]);
// Which baked pictures share a layer. The shader counts on this order.
export const ROOM_LAYERS=Object.freeze({backs:[...SHOPS.map(k=>[k+'-back']),...pairs('-back')],cards:[...SHOPS.map(k=>[k+'-mid']),...SHOPS.map(k=>[k+'-front']),...pairs('-mid')]});
// Room boxes in metres and the eye the pictures were taken from; the same numbers as the bake tool.
export const BAKED=Object.freeze({eye:10,shop:{w:12.8,h:3.1,d:5},home:{w:4.6,h:2.7,d:4}});
export function shopKind(name=''){
 if(/FLOR|FLOWER|FERN/.test(name))return 'flowers';
 if(/DINER|DELI|KETTLE|CRUST|CAFE/.test(name))return 'dining';
 if(/BOOK|PAPER/.test(name))return 'books';
 if(/MARKET|PICKS|GROCER/.test(name))return 'market';
 if(/MOTORS|HARDWARE|REPAIR|CYCLE/.test(name))return 'workshop';
 if(/HOMES|OFFICES|HELP|MERIDIAN|ALDER|CEDAR|TRAVEL|STUDIO/.test(name))return 'office';
 if(/THREAD|NEEDLE|TAILOR/.test(name))return 'fashion';
 return 'goods';
}
export function roomPane({centre,normal,width,height,sill=.8,roomHeight=2.8,depth=4,seed=0,shop=false,x=null,glass=null,light=null,cover=null,flip=null}){
 return {centre,normal,width,height,sill,roomHeight,depth,seed,shop,x,glass,light,cover,flip};
}
const dice=n=>{const v=Math.sin(n*91.345)*47453.5453;return v-Math.floor(v);};
// Every building gets its own glass: how strongly it mirrors, how sharp the mirror is, how far panes lean
// out of line, and a tint. `id` is any number that stays the same for the building.
export const GLASS_TINTS=Object.freeze([0xffffff,0xdcebe2,0xd3dde2,0xe8dfcf]);
export function buildingGlass(id){const r=k=>dice(id*7.13+k*3.31+1.7);return {mirror:.5+1.7*r(1)**1.4,blur:.02+.17*r(2)**2,lean:.25+.75*r(3),tint:Math.floor(r(4)*GLASS_TINTS.length)};}
// Shop lights: most shops are bright, some keep only a few lamps on and a few are shut for the day.
export function shopLight(id,mission=false){const v=dice(id*5.77+2.9);return mission||v<.6?1:v<.84?.4:.06;}
export const COVERS=Object.freeze({none:0,roller:1,slats:2,curtains:3,sheer:4});
const TALL={shop:BAKED.shop,home:BAKED.home},PLAIN_GLASS=buildingGlass(0);
// Everything about one window that is decided once, from its seed, unless the building says otherwise.
export function paneLook(p){
 const r=k=>dice(p.seed*1.37+k*17.3+.4),box=p.shop?TALL.shop:TALL.home,room=Math.max(0,box.w/2-p.width/2-.1);
 const x=p.shop?Math.max(-room,Math.min(room,p.x??(r(1)*2-1)*room)):(r(1)*2-1)*room;
 const light=p.light??(p.shop?1:r(2)<.55?.7+.3*r(3):0),v=r(4),kind=p.cover?.kind??(p.shop||v<.24?0:v<.45?1:v<.62?2:v<.86?3:4);
 // Drop for blinds, share of the width drawn across for curtains.
 return {x,light,kind,amount:p.cover?.amount??(.12+.75*r(5)**1.3),flip:p.flip??(!p.shop&&r(6)<.5),colour:r(7),room:Math.floor(r(8)*HOME_ROOMS.length),glass:p.glass??PLAIN_GLASS,lean:[r(9)-.5,r(10)-.5]};
}
export function roomPanesGeometry(panes){
 const n=panes.length,position=new Float32Array(n*12),normal=new Float32Array(n*12),pane=new Float32Array(n*16),room=new Float32Array(n*16),look=new Float32Array(n*16),cover=new Float32Array(n*16),glass=new Float32Array(n*16),index=[];
 panes.forEach((p,i)=>{
  const nx=p.normal[0],nz=p.normal[1],tx=nz,tz=-nx,l=paneLook(p),gl=l.glass;
  [[-1,0],[1,0],[1,1],[-1,1]].forEach(([a,b],k)=>{
   const o=i*4+k,u=a*p.width/2;
   position.set([p.centre[0]+tx*u,p.centre[1]+b*p.height,p.centre[2]+tz*u],o*3);normal.set([nx,0,nz],o*3);
   pane.set([u,b*p.height,p.width,p.height],o*4);room.set([p.seed,p.shop?(SHOP_KINDS[p.shop]||1):0,p.sill,(p.roomHeight>3?310:270)+p.depth],o*4);
   look.set([l.x,l.light,l.flip?-1:1,p.shop?SHOP_KINDS[p.shop]||1:-1-l.room],o*4);cover.set([l.kind,l.amount,l.colour,gl.tint],o*4);glass.set([gl.mirror,gl.blur,l.lean[0]*gl.lean,l.lean[1]*gl.lean],o*4);
  });
  index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
 g.setAttribute('pane',new THREE.BufferAttribute(pane,4));g.setAttribute('room',new THREE.BufferAttribute(room,4));
 for(const [name,data] of Object.entries({look,cover,glass}))g.setAttribute(name,new THREE.BufferAttribute(data,4));g.setIndex(index);return g;
}
// One set of pictures serves every building, so they are loaded once and shared.
const art={roomBacks:{value:null},roomCards:{value:null}},glasses=new Set();let loading=null;
export const ROOM_ART_URL='./assets/city/window-rooms/';
// Stacks single compressed pictures into one layered texture.
export function stackLayers(textures){
 const [first]=textures;if(textures.some(t=>t.format!==first.format||t.mipmaps.length!==first.mipmaps.length||t.image.width!==first.image.width||t.image.height!==first.image.height))throw Error('Window room pictures do not match');
 const mipmaps=first.mipmaps.map((m,i)=>{const size=m.data.length,data=new m.data.constructor(size*textures.length);textures.forEach((t,k)=>data.set(t.mipmaps[i].data,k*size));return {data,width:m.width,height:m.height};});
 const t=new THREE.CompressedArrayTexture(mipmaps,first.image.width,first.image.height,textures.length,first.format,first.type);
 t.colorSpace=first.colorSpace;t.minFilter=mipmaps.length>1?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
const furnish=m=>{m.defines.BAKED_ROOMS='';m.needsUpdate=true;};
// `load` turns an address into a texture. Runs once; if anything fails the drawn rooms stay.
export function loadWindowRooms(load){
 return loading||=(async()=>{
  const get=async set=>{const list=await Promise.all(ROOM_LAYERS[set].map((_,i)=>load(ROOM_ART_URL+set+'-'+i+'.ktx2'))),stack=stackLayers(list);list.forEach(t=>t.dispose());return stack;};
  const [backs,cards]=await Promise.all([get('backs'),get('cards')]);art.roomBacks.value=backs;art.roomCards.value=cards;for(const m of glasses)furnish(m);return true;
 })().catch(error=>{console.warn('Window rooms unavailable; keeping the simple ones.',error);return false;});
}
export function createRoomGlass(){
 const uniforms={roomDay:{value:1},roomNight:{value:0},...art};
 const material=new THREE.MeshPhysicalMaterial({name:'Glass with rooms behind',color:0x050607,roughness:.06,metalness:0,ior:1.9});
 material.customProgramCacheKey=()=>'room-glass-v3';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='attribute vec4 pane;\nattribute vec4 room;\nattribute vec4 look;\nattribute vec4 cover;\nattribute vec4 glass;\nvarying vec4 vPane;\nflat varying vec4 vRoom;\nflat varying vec4 vLook;\nflat varying vec4 vCover;\nflat varying vec4 vGlass;\nflat varying vec3 vAcross;\nvarying vec3 vRay;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
vec3 paneRay=(modelMatrix*vec4(transformed,1.0)).xyz-cameraPosition;
vRay=vec3(dot(paneRay,vec3(normal.z,0.0,-normal.x)),paneRay.y,-dot(paneRay,normal));vPane=pane;vRoom=room;vLook=look;vCover=cover;vGlass=glass;vAcross=(viewMatrix*vec4(normal.z,0.0,-normal.x,0.0)).xyz;`);
  shader.fragmentShader=`uniform float roomDay;uniform float roomNight;
// Flat: interpolated seeds round differently per pixel and speckle the rooms.
varying vec4 vPane;flat varying vec4 vRoom;flat varying vec4 vLook;flat varying vec4 vCover;flat varying vec4 vGlass;flat varying vec3 vAcross;varying vec3 vRay;
float roomHash(float n){return fract(sin(n*91.345)*47453.5453);}
float roomHash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
#ifdef BAKED_ROOMS
uniform highp sampler2DArray roomBacks;uniform highp sampler2DArray roomCards;
// The pictures were taken from one eye in front of the glass; this finds a point of the room in them.
vec3 roomSpot(vec3 h,vec2 size,float layer,float part){
 float k=${BAKED.eye.toFixed(1)}/(${BAKED.eye.toFixed(1)}+h.z);vec2 uv=clamp(vec2(.5+h.x*k/size.x,.5-(h.y-size.y*.5)*k/size.y),.003,.997);
 return vec3(part<0.0?uv.x:(uv.x+part)*.5,uv.y,layer);
}
// Returns the lit room; the blind or curtain in front of it comes back in drape, its cover in drape.a.
vec3 bakedRoom(out vec4 drape,out float glow){
 bool shop=vLook.w>0.0;vec3 size=shop?vec3(${BAKED.shop.w.toFixed(1)},${BAKED.shop.h},${BAKED.shop.d.toFixed(1)}):vec3(${BAKED.home.w},${BAKED.home.h},${BAKED.home.d.toFixed(1)});
 vec3 d=normalize(vRay);float spread=length(fwidth(d))*.7;d.z=max(d.z,.02);
 vec3 p=vec3(vPane.x+vLook.x,clamp(vPane.y+vRoom.z,.02,size.y-.04),0.0);
 p.x*=vLook.z;d.x*=vLook.z;
 float tx=((d.x>0.0?1.0:-1.0)*size.x*.5-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.0?size.y:0.0)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),t=min(size.z/d.z,min(tx,ty));
 float kind=shop?vLook.w-1.0:-1.0-vLook.w,part=shop?-1.0:mod(kind,2.0),away=length(vRay),fine=(shop?160.0:222.0)*spread;
 vec3 h=p+d*t;
 vec3 col=textureLod(roomBacks,roomSpot(h,size.xy,shop?kind:8.0+floor(kind*.5),part),log2(max(1.0,(away+t)*fine))).rgb;
 for(int i=0;i<2;i++){
  if(!shop&&i==1)break;
  float s=(shop?(i==0?2.3:.8):1.7)/d.z;if(s>t)continue;vec3 q=p+d*s;
  vec4 card=textureLod(roomCards,roomSpot(q,size.xy,shop?kind+float(i)*8.0:16.0+floor(kind*.5),part),log2(max(1.0,(away+s)*fine)));
  col=mix(col,card.rgb,card.a);
 }
 // Bare lamps are the brightest thing in the picture and should stay so.
 float bright=max(col.r,max(col.g,col.b)),on=vLook.y;col*=1.0+(shop?2.2:1.0)*smoothstep(.95,1.0,bright)*step(.1,on);
 // Rooms with the lamps off still get grey daylight, fading away from the window.
 vec3 unlit=mix(vec3(dot(col,vec3(.3,.55,.15))),col,.55)*vec3(.80,.92,1.05)*(1.0-.55*clamp(h.z/size.z,0.0,1.0));
 vec3 lit=col*on*(roomDay*(shop?1.0:.62)*vec3(.80,.76,.71)+roomNight*vec3(1.30,1.0,.68))+unlit*(roomDay*.16*(1.0-.6*on)+.006);
 // Blinds and curtains hang a hand's width behind the glass.
 drape=vec4(0.0);glow=0.0;vec2 c=(vPane.xy+normalize(vRay).xy*.07/max(.2,normalize(vRay).z))+vec2(vPane.z*.5,0.0);float w=vPane.z,tall=vPane.w,fall=tall-c.y,px=spread*away;
 if(vCover.x>.5){
  float tone=vCover.z;vec3 cloth=tone<.4?vec3(.70,.66,.57):tone<.62?vec3(.62,.63,.61):tone<.8?vec3(.38,.44,.45):vec3(.50,.36,.27);float held=0.0,fold=1.0,thin=.0;
  if(vCover.x<1.5){float drop=tall*vCover.y;held=1.0-smoothstep(drop-px,drop+px,fall);fold=.93+.07*sin(c.x*7.0+tone*20.0);if(abs(fall-drop+.025)<.02)fold=.62;thin=.5;}
  else if(vCover.x<2.5){float drop=tall*mix(.55,1.0,vCover.y),pitch=.052,far=smoothstep(.25,.7,px/pitch),v=fract(c.y/pitch);held=(1.0-smoothstep(drop-px,drop+px,fall))*mix(smoothstep(.0,.12,v)*(1.0-smoothstep(.62,.74,v)),.62,far);fold=mix(.70+.45*v,.92,far);cloth=mix(vec3(.74,.72,.66),vec3(.42,.28,.17),step(.72,tone));thin=.12;}
  else{float side=min(c.x,w-c.x),wide=vCover.x>3.5?w:w*(.14+.30*vCover.y);wide+=.02*sin(c.y*2.6+tone*9.0);float turn=c.x*(vCover.x>3.5?58.0:44.0)+sin(c.y*1.7+tone*7.0)*.6;held=1.0-smoothstep(wide-px,wide+px,side);
   fold=mix(.62+.38*(.5+.5*sin(turn)),.8,smoothstep(.02,.09,px));if(vCover.x>3.5){held*=.62+.16*sin(turn);cloth=vec3(.78,.77,.73);thin=.8;}else thin=.35;}
  drape=vec4(cloth*fold,clamp(held,0.0,1.0));glow=thin*on;
 }
 return lit;
}
#endif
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
  if(kind<1.5||kind>6.5){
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
`+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
#ifdef BAKED_ROOMS
vec4 drape;float drapeGlow;vec3 roomLight=bakedRoom(drape,drapeGlow);
vec3 glassTint=vCover.w<.5?vec3(1.0):vCover.w<1.5?vec3(.78,.90,.82):vCover.w<2.5?vec3(.74,.80,.85):vec3(.88,.80,.68);
diffuseColor.rgb=mix(diffuseColor.rgb,drape.rgb*.8*glassTint,drape.a);
roomLight=mix(roomLight,drape.rgb*drapeGlow*(roomNight*vec3(.85,.60,.36)+roomDay*.08),drape.a)*glassTint;
#endif`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
#ifdef BAKED_ROOMS
roughnessFactor=vGlass.y;
#endif`)
   // Real panes never sit quite flat, so each one mirrors a slightly different piece of street.
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#ifdef BAKED_ROOMS
{vec2 wave=.0035*vec2(sin(vPane.y*3.1+vRoom.x),cos(vPane.x*2.3+vRoom.x*1.7));normal=normalize(normal+vAcross*(vGlass.z*.05+wave.x)+(viewMatrix*vec4(0.0,vGlass.w*.05+wave.y,0.0,0.0)).xyz);}
#endif`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
#ifdef BAKED_ROOMS
material.specularColor*=vGlass.x;material.specularColorBlended*=vGlass.x;material.specularF90=min(1.0,.45+.5*vGlass.x);
#endif`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
#ifdef BAKED_ROOMS
totalEmissiveRadiance+=roomLight;
#else
totalEmissiveRadiance+=roomColour();
#endif`);
 };
 material.defines||={};glasses.add(material);if(art.roomBacks.value)furnish(material);
 return {material,uniforms,setNight(night){uniforms.roomDay.value=1-night*.97;uniforms.roomNight.value=night;}};
}
