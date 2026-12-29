import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createRoomGlass,roomPane,roomPanesGeometry,shopKind} from './room-windows.js';

import {BLOCK_STYLES,isMapleBlock,blockChunk} from './downtown-styles.js';
export {BLOCK_STYLES,isMapleBlock};

// New-look replacements for downtown's shop buildings. Same footprints and heights as
// the classic buildings, so collisions never change. Nothing at body height projects
// past the classic .35 m clearance.
// Muted, real-world masonry for the rest of downtown while the new look is on.
export const NATURAL_PALETTE=Object.freeze({0x874a36:0x7d4d3f,0x395e68:0x74787a,0xad7948:0xa58d70,0x63504a:0x6b5a52,0x3d6458:0x85806f,0x995438:0x8b6250,0x36566a:0x6d7479,0x94603e:0x937a62,0x40594f:0x7b7a6e,0x476154:0x827c6c,0x9a6748:0x9c8268,0x536d5b:0x8a8674});
const GROUND=4.1,WALL=.32;

export function blockLayout(b){
 const upper=Math.max(1,Math.round((b.height-GROUND)/3.1)),storey=(b.height-GROUND)/upper;
 return {upper,storey,front:Math.max(2,Math.round(b.w/3.5)),side:Math.max(2,Math.round(b.d/3.4))};
}
// Shop names in two columns, with one CLOSED card in the last row.
function signSheet(document,names){
 const rows=Math.ceil(names.length/2),W=2048,H=rows*100+112,c=document.createElement('canvas');c.width=W;c.height=H;const q=c.getContext('2d');q.textAlign='center';q.textBaseline='middle';
 names.forEach(([text,colour],i)=>{const x=i%2*1024,y=Math.floor(i/2)*100;q.fillStyle='#'+colour.toString(16).padStart(6,'0');q.fillRect(x,y,1024,100);q.strokeStyle='#c9b27a';q.lineWidth=4;q.strokeRect(x+10,y+10,1004,80);q.fillStyle='#ecdfbd';q.font='600 54px Georgia, serif';q.fillText(text.split('').join('\u200a'),x+512,y+53,960);});
 const y=rows*100;q.fillStyle='#efe6d0';q.fillRect(0,y,256,112);q.strokeStyle='#7a2a22';q.lineWidth=8;q.strokeRect(8,y+8,240,96);q.fillStyle='#7a2a22';q.font='700 50px Georgia, serif';q.fillText('CLOSED',128,y+58,210);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
 const place=(g,x,y,w,h)=>{const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/W,1-(y+(1-uv.getY(i))*h)/H);return g;};
 return {texture:t,name:(g,i)=>place(g,i%2*1024,Math.floor(i/2)*100,1024,100),closed:g=>place(g,0,rows*100,256,112)};
}
// How far a forecourt can run from a wall before it meets the pavement.
export function forecourtDepth(b,side,streets){
 const face=b.z+side*b.d/2,gaps=streets.map(s=>(s-face)*side).filter(g=>g>0);return gaps.length?Math.max(0,Math.min(9.1,Math.min(...gaps)-10.9)):0;
}
// Collects flat-coloured pieces straight into arrays; thousands of small meshes would be slow to merge.
function pile(){
 const position=[],normal=[],uv=[],color=[],shade=new THREE.Color();
 const FACES=[[0,1,1],[0,1,-1],[1,2,1],[1,2,-1],[2,0,1],[2,0,-1]];
 return {position,
  box(x,y,z,w,h,d,colour,low,high){shade.set(colour);const c=[x,y,z],e=[w/2,h/2,d/2];
   for(const [a,b,s] of FACES){const n=3-a-b,put=(i,j)=>{const p=[0,0,0];p[a]=c[a]+i*e[a];p[b]=c[b]+j*e[b];p[n]=c[n]+s*e[n];position.push(...p);normal.push(n===0?s:0,n===1?s:0,n===2?s:0);uv.push((i+1)/2,(j+1)/2);const k=low+(high-low)*(p[1]-y+h/2)/h;color.push(shade.r*k,shade.g*k,shade.b*k);};
    if(s>0){put(-1,-1);put(1,-1);put(1,1);put(-1,-1);put(1,1);put(-1,1);}else{put(-1,-1);put(1,1);put(1,-1);put(-1,-1);put(-1,1);put(1,1);}}},
  add(g){const m=g.index?g.toNonIndexed():g,n=m.attributes.position.count;for(const [k,list] of [['position',position],['normal',normal],['uv',uv],['color',color]])for(let i=0;i<m.attributes[k].array.length;i++)list.push(m.attributes[k].array[i]);return n;},
  geometry(){const g=new THREE.BufferGeometry();for(const [k,list,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(list,size));return g;}};
}
export function buildMapleBlock({buildings,visualKit,groundY=.07,streets=[-120,-60,0,60,120],document=globalThis.document}){
 const group=new THREE.Group();group.name='New look downtown';group.userData.cameraIgnore=true;
 const parts=new Map(),panes=[],signs=new Map(),panesBy=new Map(),shade=new THREE.Color();let seed=1,chunk='';
 const sheet=signSheet(document,buildings.map(b=>{const s=BLOCK_STYLES[b.x+','+b.z];return [b.shopName||s.sign,s.front];}));
 const plain=(name,color,roughness,metalness=0)=>new THREE.MeshStandardMaterial({name,color,roughness,metalness,vertexColors:true});
 const paint=plain('Painted shopfront timber',0xffffff,.5),metal=plain('Rooftop and downpipe metal',0xffffff,.55,.45),cloth=plain('Awning canvas',0xffffff,.92);cloth.side=THREE.DoubleSide;
 const stone=visualKit.pbr.surface('stone',0xffffff,{weathered:true}),paving=visualKit.pbr.surface('concrete',0xa39c8f,{weathered:true}),roofing=visualKit.pbr.surface('roof',0x565653);
 const lamp=new THREE.MeshStandardMaterial({name:'Shopfront lamps',color:0xfff0cc,emissive:0xffc278,emissiveIntensity:.05,roughness:.4});visualKit.atmosphere.registerGlow(lamp,{day:.05,night:5,color:0xffc278});
 const pieces=(material,shadow)=>{const key=chunk+':'+material.uuid+':'+shadow;if(!parts.has(key))parts.set(key,{material,shadow,pile:pile()});return parts.get(key).pile;};
 function put(material,geometry,{shadow=true}={}){pieces(material,shadow).add(geometry);geometry.dispose();}
 const surfaces=new Map(),walls=kind=>{if(!surfaces.has(kind))surfaces.set(kind,visualKit.pbr.surface(kind,0xffffff,{weathered:true}));return surfaces.get(kind);};
 // Colour runs from `low` at the foot of a piece to `high` at its top.
 function tint(g,colour,low=1,high=1){const p=g.attributes.position,c=new Float32Array(p.count*3);g.computeBoundingBox();const {min,max}=g.boundingBox;shade.set(colour);for(let i=0;i<p.count;i++){const k=low+(high-low)*(max.y>min.y?(p.getY(i)-min.y)/(max.y-min.y):0);c[i*3]=shade.r*k;c[i*3+1]=shade.g*k;c[i*3+2]=shade.b*k;}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;}
 for(const [order,b] of buildings.entries()){
  chunk=blockChunk(b);if(!panesBy.has(chunk)){panesBy.set(chunk,[]);signs.set(chunk,[]);}
  const style=BLOCK_STYLES[b.x+','+b.z],layout=blockLayout(b),stock=shopKind(b.shopName||style.sign),wall=walls(style.wall[0]),WALLS=style.wall[1],WHITE=0xffffff,top=b.height,dice=n=>{const v=Math.sin(n*127.1+order*311.7)*43758.5453;return v-Math.floor(v);};
  // Faces: t runs left to right for someone looking at the wall, n points out.
  const faces=[{n:[0,-1],w:b.w,o:b.d/2,cols:layout.front,shop:true},{n:[0,1],w:b.w,o:b.d/2,cols:layout.front,shop:true,garage:style.garage},{n:[1,0],w:b.d,o:b.w/2,cols:layout.side},{n:[-1,0],w:b.d,o:b.w/2,cols:layout.side}];
  for(const f of faces){
   const [nx,nz]=f.n,tx=nz,tz=-nx;
   const at=(u,out)=>[b.x+tx*u+nx*(f.o+out),b.z+tz*u+nz*(f.o+out)];
   // u, base and depth are centre, foot and outward centre of a box on this face.
   const box=(material,colour,u,base,out,w,h,d,low=1,high=1,shadow=true)=>{if(w<=.001||h<=.001)return;const [x,z]=at(u,out);pieces(material,shadow).box(x,base+h/2,z,nz?w:d,h,nz?d:w,colour,low,high);};
   const pane=(u,base,out,w,h,o)=>{const [x,z]=at(u,out);const p=roomPane({centre:[x,base,z],normal:f.n,width:w,height:h,seed:seed++,...o});panes.push(p);panesBy.get(chunk).push(p);};
   // A projecting bay window, one storey at a time, clear of anyone walking below.
   const oriel=(u,y,s)=>{const w=Math.min(2.3,bay*.8),h=layout.storey,out=.62;box(wall,WALLS,u,y,-WALL/2,bay,h,WALL);box(paint,style.trim,u,y+(s?0:.12),out/2,w,.7,out,.82,1);box(paint,style.trim,u,y+h-.42,out/2,w,.42,out,.9,1);
    for(const e of [-1,0,1])box(paint,style.trim,u+e*(w/2-.05),y+.7,out-.05,.1,h-1.12,.1);for(const e of [-1,1])box(paint,style.trim,u+e*(w/2-.03),y+.7,out/2,.06,h-1.12,out,.86,.96,false);
    for(const e of [-1,1])pane(u+e*(w/4-.01),y+.7,out-.03,w/2-.1,h-1.12,{roomHeight:2.7,depth:3.5});if(!s)box(stone,style.trim,u,y-.06,out*.42,w*.86,.2,out*.8,.8,.95);if(s===layout.upper-1)box(metal,0x55605c,u,y+h,out/2+.03,w+.14,.12,out+.12);};
   // Two sectional workshop doors with a row of glazing.
   const garageDoor=(u,win,fascia)=>{const doors=Math.max(1,Math.round(win/4.4)),w=win/doors;for(let k=0;k<doors;k++){const m=u-win/2+(k+.5)*w;box(paint,style.front,m-w/2+.12,.1,-.1,.24,fascia-.1,.3);box(paint,style.front,m+w/2-.12,.1,-.1,.24,fascia-.1,.3);box(paint,0x15181a,m,0,-.42,w,fascia,.06,1,1);for(let r=0;r<5;r++){const y=.09+r*(fascia-.2)/5,h=(fascia-.2)/5-.03;if(r===3)for(let c=0;c<4;c++){const p=m+(c-1.5)*(w-.6)/4;pane(p,y+.09,-.215,(w-.6)/4-.14,h-.18,{sill:2,roomHeight:3.1,depth:5,shop:stock});}box(metal,0xb9bcb6,m,y,r===3?-.27:-.22,w-.5,h,.06,.86,1);}}};
   // Iron fire escape on one side wall, from the first upper floor to the last.
   const escape=()=>{const w=3.3,d=.95,iron=0x34393a;for(let s=0;s<layout.upper;s++){const y=GROUND+s*layout.storey+.34;box(metal,iron,0,y,d/2+.02,w,.06,d,1,1);box(metal,iron,0,y+.98,d,w,.05,.05,1,1,false);for(const e of [-1,1]){box(metal,iron,e*(w/2-.02),y+.98,d/2,.05,.05,d,1,1,false);box(metal,iron,e*(w/2-.1),y-.42,.2,.05,.42,.38,1,1,false);}
     for(let k=0;k<=12;k++)box(metal,iron,-w/2+k*w/12,y,d,.026,.98,.026,1,1,false);
     if(s<layout.upper-1)for(let k=0;k<9;k++)box(metal,iron,-w/2+.55+k*(w-1.1)/8,y+.06+k*(layout.storey-.06)/9,d*.62,.3,.045,.5,1,1,k%2===0);}};
   const bay=f.w/f.cols,winW=Math.min(1.45,bay*.44),winH=Math.min(1.85,layout.storey*.62),inset=nz?0:WALL,span=f.w-inset*2;
   for(let s=0;s<layout.upper;s++){
    const y=GROUND+s*layout.storey,sill=y+.72,head=sill+winH;
    box(wall,WALLS,0,y,-WALL/2,span,.72,WALL,1,.8);box(wall,WALLS,0,head,-WALL/2,span,y+layout.storey-head,WALL,.94,1);
    for(let c=0;c<=f.cols;c++){const left=c?-f.w/2+(c-.5)*bay+winW/2:-span/2,right=c<f.cols?-f.w/2+(c+.5)*bay-winW/2:span/2;box(wall,WALLS,(left+right)/2,sill,-WALL/2,right-left,winH,WALL);}
    for(let c=0;c<f.cols;c++){const u=-f.w/2+(c+.5)*bay;
     if(f.shop&&style.oriels?.includes(c)){oriel(u,y,s);continue;}
     if(!f.shop&&dice(seed)>.86){box(metal,0xa9aca8,u,sill+.02,.16,.62,.4,.46,.8,1);box(metal,0x5b605f,u,sill+.08,.395,.52,.28,.02,1,1,false);}
     pane(u,sill,-.2,winW,winH,{roomHeight:2.7,depth:3+(seed*7%5)*.5});
     for(const e of [-1,1])box(paint,style.trim,u+e*(winW/2-.035),sill,-.17,.07,winH,.08,1,1,false);
     box(paint,style.trim,u,head-.07,-.17,winW,.07,.08,1,1,false);box(paint,style.trim,u,sill,-.17,winW,.07,.08,1,1,false);box(paint,style.trim,u,sill+winH*.5-.03,-.165,winW,.06,.09,1,1,false);
     box(stone,style.trim,u,sill-.13,.03,winW+.34,.13,.24,.82,1);box(stone,style.trim,u,head,-.02,winW+.3,.26,.12,.95,1);
     if(style.keystones&&f.shop){box(stone,style.trim,u,head-.05,.03,.26,.42,.2,.95,1);for(const e of [-1,1])box(stone,style.trim,u+e*(winW/2+.14),sill,-.01,.16,winH,.1,.9,1,false);}
    }
    if(style.belts&&s&&s%3===0)box(stone,style.trim,0,y-.14,.05,f.w+.1,.26,.26,.86,1);
   }
   if(style.pilasters&&f.shop)for(let c=0;c<=f.cols;c++){const u=Math.max(-f.w/2+.28,Math.min(f.w/2-.28,-f.w/2+c*bay));box(wall,WALLS,u,GROUND,.06,.46,top-.34-GROUND,.16,.92,1.04);box(stone,style.trim,u,top-.62,.1,.56,.2,.24,.9,1);}
   if(style.escape&&nx===style.escape)escape();
   // Ground floor
   if(f.shop){
    const end=.62,mid=.5,door=1.15,half=f.w/2,win=(f.w-end*2-mid*2-door)/2,fascia=3.18;
    for(const e of [-1,1]){box(wall,WALLS,e*(half-end/2),0,-WALL/2,end,GROUND,WALL,.66,1);box(stone,style.trim,e*(half-end/2),0,-.06,end+.04,.55,.26,.7,.95);
     box(paint,style.front,e*(door/2+mid/2),.1,-.14,mid,fascia-.1,.2);const u=e*(door/2+mid+win/2);
     if(f.garage){garageDoor(u,win,fascia);continue;}
     box(paint,style.front,u,.1,-.12,win,.6,.22,.75,1);pane(u,.7,-.2,win,fascia-.78,{sill:.55,roomHeight:3.1,depth:5,shop:stock});
     box(paint,style.front,u,2.55,-.16,win,.07,.12,1,1,false);const lights=Math.max(2,Math.round(win/2.65));for(let k=0;k<=lights;k++)box(paint,style.front,u-win/2+.03+k*(win-.06)/lights,.7,-.16,.06,fascia-.78,.12,1,1,false);
     box(lamp,WHITE,e*(door/2+mid/2),2.35,.02,.14,.26,.12,1,1,false);}
    pane(0,.25,-.3,door-.12,2.2,{sill:.1,roomHeight:3.1,depth:5,shop:stock});for(const e of [-1,1])box(paint,style.front,e*(door/2-.05),.1,-.26,.1,2.4,.1,1,1,false);
    box(paint,style.front,0,.1,-.26,door,.3,.1,1,1,false);box(paint,style.front,0,2.4,-.24,door,.12,.12,1,1,false);pane(0,2.52,-.3,door,fascia-2.6,{sill:2.3,roomHeight:3.1,depth:5,shop:stock});
    box(metal,0xc9a95a,.38,1.05,-.19,.035,.34,.05,1,1,false);
    box(paint,style.front,0,fascia-.08,-.1,f.w-end*2,.72,.24);box(stone,style.trim,0,fascia+.64,0,f.w+.06,.28,.3,.86,1);
    {
     const turn=Math.atan2(nx,nz),board=(g,u,out,y)=>{const [x,z]=at(u,out);g.rotateY(turn);g.translate(x,y,z);signs.get(chunk).push(g);};
     board(sheet.name(new THREE.PlaneGeometry(6.4,.625),order),0,.035,fascia+.28);
     if(!f.garage)board(sheet.closed(new THREE.PlaneGeometry(.42,.18)),0,-.18,1.62);
     // Striped canvas awnings start above head height.
     if(!f.garage)for(const e of [-1,1]){const u=e*(door/2+mid+win/2),stripes=Math.round(win/.42),sw=win/stripes;for(let k=0;k<stripes;k++){const g=new THREE.BufferGeometry(),l=u-win/2+k*sw,r=l+sw,P=(a,y,o)=>{const [x,z]=at(a,o);return [x,y,z];},A=P(l,3.12,.03),B=P(r,3.12,.03),C=P(r,2.62,1.15),D=P(l,2.62,1.15),E=P(r,2.42,1.15),F=P(l,2.42,1.15);
      g.setAttribute('position',new THREE.Float32BufferAttribute([...D,...C,...B,...D,...B,...A,...F,...E,...C,...F,...C,...D],3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(24),2));g.computeVertexNormals();put(cloth,tint(g,style.awning[k%2],.9,1));}}
     // The paving tucks under the wall so no grass grows along it.
     const deep=forecourtDepth(b,nz,streets);if(deep>.5){const [x,z]=at(0,deep/2-.1);pieces(paving,false).box(x,groundY-.005,z,f.w+1.6,.05,deep+.5,WHITE,1,1);}
    }
   }else{
    box(wall,WALLS,0,0,-WALL/2,span,GROUND,WALL,.64,1);box(stone,style.trim,0,0,-.04,f.w,.55,.24,.7,.95);box(stone,style.trim,0,GROUND-.28,0,f.w+.06,.28,.3,.86,1);
    // One display window turns the corner toward each shopfront.
    for(const e of [-1,1]){const u=e*(f.w/2-2.3);pane(u,.95,.012,2.3,2.1,{sill:.7,roomHeight:3.1,depth:4,shop:stock});for(const k of [-1,1])box(paint,style.front,u+k*1.18,.88,.01,.1,2.24,.1,1,1,false);box(paint,style.front,u,3.02,.01,2.46,.1,.1,1,1,false);box(paint,style.front,u,.86,.03,2.5,.1,.14,1,1,false);}
    box(metal,0x4e5452,f.w/2-.5,.2,.1,.11,top-.3,.11,.9,1);
   }
   // Cornice with dentils and a capped parapet.
   box(stone,style.trim,0,top-.34,.06,f.w+.12,.16,.36,.85,1);const dentils=Math.floor(f.w/.5);for(let k=0;k<dentils;k++)box(stone,style.trim,-f.w/2+(k+.5)*f.w/dentils,top-.18,.09,.2,.16,.28,.8,.95,false);
   box(stone,style.trim,0,top-.02,.12,f.w+.24,.2,.5,.9,1);box(wall,WALLS,0,top+.18,-WALL/2,span,.55,WALL,.85,1);box(stone,style.trim,0,top+.73,-WALL/2,f.w+.05,.1,WALL+.12);
  }
  const flat=(m,c,x,y,z,w,h,d,low=1)=>pieces(m,true).box(b.x+x*b.w/14,y+h/2,b.z+z*b.d/20,w,h,d,c,low,1);
  flat(roofing,WHITE,0,top-.05,0,b.w-WALL*2,.16,b.d-WALL*2);
  if(style.tank){const x=b.x-b.w*.2,z=b.z-b.d*.24,y=top+.1;for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])pieces(metal,true).box(x+i*.72,y+.6,z+j*.72,.12,1.2,.12,0x3f4443,1,1);const barrel=new THREE.CylinderGeometry(1.15,1.2,1.9,18,1);barrel.translate(x,y+2.15,z);put(paint,tint(barrel,0x7a624a,.72,1));const cap=new THREE.ConeGeometry(1.28,.62,18);cap.translate(x,y+3.4,z);put(metal,tint(cap,0x5c605c,.85,1));for(const k of [.35,1,1.6]){const hoop=new THREE.CylinderGeometry(1.215,1.215,.05,18,1,true);hoop.translate(x,y+1.2+k,z);put(metal,tint(hoop,0x3a3e3e),{shadow:false});}}
  flat(metal,0x8b9190,-2.6,top+.1,3.4,2.1,1.25,1.6,.8);flat(metal,0x7b8180,1.4,top+.1,5.6,1.5,.95,1.4,.8);flat(wall,WALLS,3.4,top+.1,-2.2,2.6,2.3,3.2,.8);flat(stone,style.trim,3.4,top+2.4,-2.2,2.8,.12,3.4);
  for(const [x,z] of [[-4.6,-4],[-4.2,6.6]]){const g=new THREE.CylinderGeometry(.14,.14,1.1,10);g.translate(b.x+x*b.w/14,top+.65,b.z+z*b.d/20);put(metal,tint(g,0x6d7371,.8,1));}
 }
 for(const {material,shadow,pile:p} of parts.values()){const mesh=new THREE.Mesh(p.geometry(),material);mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.name='New look block: '+(material.name||'surface');group.add(mesh);}
 const glass=createRoomGlass(),lettering=new THREE.MeshStandardMaterial({name:'Shop signs',map:sheet.texture,roughness:.6});
 glass.material.shadowSide=THREE.DoubleSide; // Panes block sun, or light would cross the hollow building.
 for(const list of panesBy.values()){const glazing=new THREE.Mesh(roomPanesGeometry(list),glass.material);glazing.name='New look block: windows';glazing.castShadow=glazing.receiveShadow=true;group.add(glazing);}
 for(const list of signs.values()){const board=new THREE.Mesh(mergeGeometries(list.map(g=>g.toNonIndexed()),false),lettering);list.forEach(g=>g.dispose());board.name='New look block: signs';board.receiveShadow=true;group.add(board);}
 return {group,panes,setNight:glass.setNight};
}
// Swaps the classic buildings for the new ones. Built on first use only.
export function createMapleBlock({scene,buildings,visualKit,detail,ledge,groundY,streets,document}){
 const list=buildings.filter(b=>b.mapleBlock);let built=null,on=false,failed=false,night=-1;
 function show(value){
  for(const o of scene.children)if(o.userData.classicSkin)o.visible=!value;detail?.hideClassic?.(value);if(built)built.group.visible=value;
  for(const [from,to] of Object.entries(NATURAL_PALETTE)){const hex=Number(from);visualKit.masonry(hex).color.setHex(value?to:hex);ledge?.(hex).color.setHex(value?to:hex).multiplyScalar(.74);}
 }
 function set(value){
  value=!!value&&!failed&&list.length>0;if(value===on)return on;
  if(value&&!built){try{built=buildMapleBlock({buildings:list,visualKit,groundY,streets,document});scene.add(built.group);}catch(error){failed=true;console.warn('New look buildings unavailable; keeping the classic ones.',error);return on;}}
  on=value;show(on);return on;
 }
 return {set,update(value){if(on&&value!==night){night=value;built.setNight(value);}},get active(){return on;},get built(){return built;}};
}
