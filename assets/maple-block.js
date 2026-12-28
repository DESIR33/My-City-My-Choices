import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createRoomGlass,roomPane,roomPanesGeometry} from './room-windows.js';

// New-look replacements for the four buildings facing 205 Maple Street. Same
// footprints and heights as the classic buildings, so collisions never change.
// Nothing at body height projects past the classic .35 m clearance.
export const BLOCK_STYLES=Object.freeze({
 '-102,30':{wall:['brick',0x94695a],trim:0xb9ae99,front:0x26382f,awning:[0x2f5a48,0xd9d2bf],sign:'LINDEN BOOKS'},
 '-78,30':{wall:['brick',0xb09a7a],trim:0xc9bfa9,front:0x2b2f36,awning:[0x7c2f2a,0xddd3bd],sign:'GREENLEAF MARKET'},
 '-42,30':{wall:['brick',0x7e5c50],trim:0xa79c89,front:0x3a2a22,awning:[0x8a6a2c,0xdcd2b8],sign:'WILLOW FLOWERS'},
 '-18,30':{wall:['stucco',0xc2b8a3],trim:0xd4ccba,front:0x23404a,awning:[0x2d4f6b,0xd8d3c4],sign:'HEARTH & HOME'},
});
export const isMapleBlock=(x,z)=>Object.hasOwn(BLOCK_STYLES,x+','+z);
// Muted, real-world masonry for the rest of downtown while the new look is on.
export const NATURAL_PALETTE=Object.freeze({0x874a36:0x7d4d3f,0x395e68:0x74787a,0xad7948:0xa58d70,0x63504a:0x6b5a52,0x3d6458:0x85806f,0x995438:0x8b6250,0x36566a:0x6d7479,0x94603e:0x937a62,0x40594f:0x7b7a6e,0x476154:0x827c6c,0x9a6748:0x9c8268,0x536d5b:0x8a8674});
const GROUND=4.1,WALL=.32;

export function blockLayout(b){
 const upper=Math.max(1,Math.round((b.height-GROUND)/3.1)),storey=(b.height-GROUND)/upper;
 return {upper,storey,front:Math.max(2,Math.round(b.w/3.5)),side:Math.max(2,Math.round(b.d/3.4))};
}
function signTexture(document,names){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const q=c.getContext('2d');q.textAlign='center';q.textBaseline='middle';
 names.forEach(([text,colour],i)=>{const y=i*100;q.fillStyle='#'+colour.toString(16).padStart(6,'0');q.fillRect(0,y,1024,100);q.strokeStyle='#c9b27a';q.lineWidth=4;q.strokeRect(10,y+10,1004,80);q.fillStyle='#ecdfbd';q.font='600 54px Georgia, serif';q.fillText(text.split('').join('\u200a'),512,y+53,960);});
 q.fillStyle='#efe6d0';q.fillRect(0,400,256,112);q.strokeStyle='#7a2a22';q.lineWidth=8;q.strokeRect(8,408,240,96);q.fillStyle='#7a2a22';q.font='700 50px Georgia, serif';q.fillText('CLOSED',128,458,210);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
export function buildMapleBlock({buildings,visualKit,groundY=.07,document=globalThis.document}){
 const group=new THREE.Group();group.name='New look Maple Street block';group.userData.cameraIgnore=true;
 const parts=new Map(),panes=[],signs=[],shade=new THREE.Color(),matrix=new THREE.Matrix4();let seed=1;
 const plain=(name,color,roughness,metalness=0)=>new THREE.MeshStandardMaterial({name,color,roughness,metalness,vertexColors:true});
 const paint=plain('Painted shopfront timber',0xffffff,.5),metal=plain('Rooftop and downpipe metal',0xffffff,.55,.45),cloth=plain('Awning canvas',0xffffff,.92);cloth.side=THREE.DoubleSide;
 const stone=visualKit.pbr.surface('stone',0xffffff,{weathered:true}),paving=visualKit.pbr.surface('concrete',0xa39c8f,{weathered:true}),roofing=visualKit.pbr.surface('roof',0x565653);
 const lamp=new THREE.MeshStandardMaterial({name:'Shopfront lamps',color:0xfff0cc,emissive:0xffc278,emissiveIntensity:.05,roughness:.4});visualKit.atmosphere.registerGlow(lamp,{day:.05,night:5,color:0xffc278});
 function put(material,geometry,{shadow=true}={}){const key=material.uuid+shadow;if(!parts.has(key))parts.set(key,{material,shadow,list:[]});const g=geometry.index?geometry.toNonIndexed():geometry;for(const a of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(a))g.deleteAttribute(a);parts.get(key).list.push(g);}
 // Colour runs from `low` at the foot of a piece to `high` at its top.
 function tint(g,colour,low=1,high=1){const p=g.attributes.position,c=new Float32Array(p.count*3);g.computeBoundingBox();const {min,max}=g.boundingBox;shade.set(colour);for(let i=0;i<p.count;i++){const k=low+(high-low)*(max.y>min.y?(p.getY(i)-min.y)/(max.y-min.y):0);c[i*3]=shade.r*k;c[i*3+1]=shade.g*k;c[i*3+2]=shade.b*k;}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;}
 for(const b of buildings){
  const style=BLOCK_STYLES[b.x+','+b.z],layout=blockLayout(b),wall=visualKit.pbr.surface(style.wall[0],style.wall[1],{weathered:true}),WHITE=0xffffff,top=b.height;
  // Faces: t runs left to right for someone looking at the wall, n points out.
  const faces=[{n:[0,-1],w:b.w,o:b.d/2,cols:layout.front,shop:true,home:true},{n:[0,1],w:b.w,o:b.d/2,cols:layout.front,shop:true},{n:[1,0],w:b.d,o:b.w/2,cols:layout.side},{n:[-1,0],w:b.d,o:b.w/2,cols:layout.side}];
  for(const f of faces){
   const [nx,nz]=f.n,tx=nz,tz=-nx;
   const at=(u,out)=>[b.x+tx*u+nx*(f.o+out),b.z+tz*u+nz*(f.o+out)];
   // u, base and depth are centre, foot and outward centre of a box on this face.
   const box=(material,colour,u,base,out,w,h,d,low=1,high=1,shadow=true)=>{if(w<=.001||h<=.001)return;const g=new THREE.BoxGeometry(nz?w:d,h,nz?d:w),[x,z]=at(u,out);g.applyMatrix4(matrix.makeTranslation(x,base+h/2,z));put(material,tint(g,colour,low,high),{shadow});};
   const pane=(u,base,out,w,h,o)=>{const [x,z]=at(u,out);panes.push(roomPane({centre:[x,base,z],normal:f.n,width:w,height:h,seed:seed++,...o}));};
   const bay=f.w/f.cols,winW=Math.min(1.45,bay*.44),winH=Math.min(1.85,layout.storey*.62),inset=nz?0:WALL,span=f.w-inset*2;
   for(let s=0;s<layout.upper;s++){
    const y=GROUND+s*layout.storey,sill=y+.72,head=sill+winH;
    box(wall,WHITE,0,y,-WALL/2,span,.72,WALL,1,.8);box(wall,WHITE,0,head,-WALL/2,span,y+layout.storey-head,WALL,.94,1);
    for(let c=0;c<=f.cols;c++){const left=c?-f.w/2+(c-.5)*bay+winW/2:-span/2,right=c<f.cols?-f.w/2+(c+.5)*bay-winW/2:span/2;box(wall,WHITE,(left+right)/2,sill,-WALL/2,right-left,winH,WALL);}
    for(let c=0;c<f.cols;c++){const u=-f.w/2+(c+.5)*bay;
     pane(u,sill,-.2,winW,winH,{roomHeight:2.7,depth:3+(seed*7%5)*.5});
     for(const e of [-1,1])box(paint,style.trim,u+e*(winW/2-.035),sill,-.17,.07,winH,.08,1,1,false);
     box(paint,style.trim,u,head-.07,-.17,winW,.07,.08,1,1,false);box(paint,style.trim,u,sill,-.17,winW,.07,.08,1,1,false);box(paint,style.trim,u,sill+winH*.5-.03,-.165,winW,.06,.09,1,1,false);
     box(stone,style.trim,u,sill-.13,.03,winW+.34,.13,.24,.82,1);box(stone,style.trim,u,head,-.02,winW+.3,.26,.12,.95,1);
    }
   }
   // Ground floor
   if(f.shop){
    const end=.62,mid=.5,door=1.15,half=f.w/2,win=(f.w-end*2-mid*2-door)/2,fascia=3.18;
    for(const e of [-1,1]){box(wall,WHITE,e*(half-end/2),0,-WALL/2,end,GROUND,WALL,.66,1);box(stone,style.trim,e*(half-end/2),0,-.06,end+.04,.55,.26,.7,.95);
     box(paint,style.front,e*(door/2+mid/2),.1,-.14,mid,fascia-.1,.2);const u=e*(door/2+mid+win/2);
     box(paint,style.front,u,.1,-.12,win,.6,.22,.75,1);pane(u,.7,-.2,win,fascia-.78,{sill:.55,roomHeight:3.1,depth:5,shop:true});
     box(paint,style.front,u,2.55,-.16,win,.07,.12,1,1,false);for(const k of [-1,0,1])box(paint,style.front,u+k*(win/2-.03),.7,-.16,.06,fascia-.78,.12,1,1,false);
     box(lamp,WHITE,e*(door/2+mid/2),2.35,.02,.14,.26,.12,1,1,false);}
    pane(0,.25,-.3,door-.12,2.2,{sill:.1,roomHeight:3.1,depth:5,shop:true});for(const e of [-1,1])box(paint,style.front,e*(door/2-.05),.1,-.26,.1,2.4,.1,1,1,false);
    box(paint,style.front,0,.1,-.26,door,.3,.1,1,1,false);box(paint,style.front,0,2.4,-.24,door,.12,.12,1,1,false);pane(0,2.52,-.3,door,fascia-2.6,{sill:2.3,roomHeight:3.1,depth:5,shop:true});
    box(metal,0xc9a95a,.38,1.05,-.19,.035,.34,.05,1,1,false);
    box(paint,style.front,0,fascia-.08,-.1,f.w-end*2,.72,.24);box(stone,style.trim,0,fascia+.64,0,f.w+.06,.28,.3,.86,1);
    if(f.home){
     const [sx,sz]=at(0,.035),sign=new THREE.PlaneGeometry(f.w*.52,.52),i=Object.values(BLOCK_STYLES).indexOf(style),uv=sign.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k),1-(i*100+(1-uv.getY(k))*100)/512);
     sign.rotateY(Math.atan2(nx,nz));sign.translate(sx,fascia+.28,sz);signs.push(sign);
     const [hx,hz]=at(0,-.18),hanger=new THREE.PlaneGeometry(.42,.18),hu=hanger.attributes.uv;for(let k=0;k<hu.count;k++)hu.setXY(k,hu.getX(k)*.25,hu.getY(k)*112/512);hanger.rotateY(Math.atan2(nx,nz));hanger.translate(hx,1.62,hz);signs.push(hanger);
     // Striped canvas awnings start above head height.
     for(const e of [-1,1]){const u=e*(door/2+mid+win/2),stripes=Math.round(win/.42),sw=win/stripes;for(let k=0;k<stripes;k++){const g=new THREE.BufferGeometry(),l=u-win/2+k*sw,r=l+sw,P=(a,y,o)=>{const [x,z]=at(a,o);return [x,y,z];},A=P(l,3.12,.03),B=P(r,3.12,.03),C=P(r,2.62,1.15),D=P(l,2.62,1.15),E=P(r,2.42,1.15),F=P(l,2.42,1.15);
      g.setAttribute('position',new THREE.Float32BufferAttribute([...D,...C,...B,...D,...B,...A,...F,...E,...C,...F,...C,...D],3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(24),2));g.computeVertexNormals();put(cloth,tint(g,style.awning[k%2],.9,1));}}
     const slab=new THREE.BoxGeometry(f.w+1.6,.05,9.1);slab.translate(b.x,groundY-.005,b.z+nz*(f.o+4.7));put(paving,tint(slab,WHITE),{shadow:false});
    }
   }else{
    box(wall,WHITE,0,0,-WALL/2,span,GROUND,WALL,.64,1);box(stone,style.trim,0,0,-.04,f.w,.55,.24,.7,.95);box(stone,style.trim,0,GROUND-.28,0,f.w+.06,.28,.3,.86,1);
    // One display window turns the corner toward each shopfront.
    for(const e of [-1,1]){const u=e*(f.w/2-2.3);pane(u,.95,.012,2.3,2.1,{sill:.7,roomHeight:3.1,depth:4,shop:true});for(const k of [-1,1])box(paint,style.front,u+k*1.18,.88,.01,.1,2.24,.1,1,1,false);box(paint,style.front,u,3.02,.01,2.46,.1,.1,1,1,false);box(paint,style.front,u,.86,.03,2.5,.1,.14,1,1,false);}
    box(metal,0x4e5452,f.w/2-.5,.2,.1,.11,top-.3,.11,.9,1);
   }
   // Cornice with dentils and a capped parapet.
   box(stone,style.trim,0,top-.34,.06,f.w+.12,.16,.36,.85,1);const dentils=Math.floor(f.w/.5);for(let k=0;k<dentils;k++)box(stone,style.trim,-f.w/2+(k+.5)*f.w/dentils,top-.18,.09,.2,.16,.28,.8,.95,false);
   box(stone,style.trim,0,top-.02,.12,f.w+.24,.2,.5,.9,1);box(wall,WHITE,0,top+.18,-WALL/2,span,.55,WALL,.85,1);box(stone,style.trim,0,top+.73,-WALL/2,f.w+.05,.1,WALL+.12);
  }
  const flat=(m,c,x,y,z,w,h,d,low=1)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(b.x+x,y+h/2,b.z+z);put(m,tint(g,c,low,1));};
  flat(roofing,WHITE,0,top-.05,0,b.w-WALL*2,.16,b.d-WALL*2);
  flat(metal,0x8b9190,-2.6,top+.1,3.4,2.1,1.25,1.6,.8);flat(metal,0x7b8180,1.4,top+.1,5.6,1.5,.95,1.4,.8);flat(wall,WHITE,3.4,top+.1,-2.2,2.6,2.3,3.2,.8);flat(stone,style.trim,3.4,top+2.4,-2.2,2.8,.12,3.4);
  for(const [x,z] of [[-4.6,-4],[-4.2,6.6]]){const g=new THREE.CylinderGeometry(.14,.14,1.1,10);g.translate(b.x+x,top+.65,b.z+z);put(metal,tint(g,0x6d7371,.8,1));}
 }
 for(const {material,shadow,list} of parts.values()){const mesh=new THREE.Mesh(mergeGeometries(list,false),material);list.forEach(g=>g.dispose());mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.name='New look block: '+(material.name||'surface');group.add(mesh);}
 const glass=createRoomGlass(),glazing=new THREE.Mesh(roomPanesGeometry(panes),glass.material);glazing.name='New look block: windows';// Panes block sun, or light would cross the hollow building.
 glass.material.shadowSide=THREE.DoubleSide;glazing.castShadow=glazing.receiveShadow=true;group.add(glazing);
 const board=new THREE.Mesh(mergeGeometries(signs.map(g=>g.toNonIndexed()),false),new THREE.MeshStandardMaterial({name:'Shop signs',map:signTexture(document,Object.values(BLOCK_STYLES).map(s=>[s.sign,s.front])),roughness:.6}));board.receiveShadow=true;group.add(board);
 return {group,panes,setNight:glass.setNight};
}
// Swaps the classic buildings for the new ones. Built on first use only.
export function createMapleBlock({scene,buildings,visualKit,detail,ledge,groundY,document}){
 const list=buildings.filter(b=>b.mapleBlock);let built=null,on=false,failed=false,night=-1;
 function show(value){
  for(const o of scene.children)if(o.userData.classicSkin)o.visible=!value;detail?.hideClassic?.(value);if(built)built.group.visible=value;
  for(const [from,to] of Object.entries(NATURAL_PALETTE)){const hex=Number(from);visualKit.masonry(hex).color.setHex(value?to:hex);ledge?.(hex).color.setHex(value?to:hex).multiplyScalar(.74);}
 }
 function set(value){
  value=!!value&&!failed&&list.length>0;if(value===on)return on;
  if(value&&!built){try{built=buildMapleBlock({buildings:list,visualKit,groundY,document});scene.add(built.group);}catch(error){failed=true;console.warn('New look buildings unavailable; keeping the classic ones.',error);return on;}}
  on=value;show(on);return on;
 }
 return {set,update(value){if(on&&value!==night){night=value;built.setNight(value);}},get active(){return on;},get built(){return built;}};
}
