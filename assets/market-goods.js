// Everything on the shelves of Maple Market: one small model per product, drawn many times over, with its own label,
// and the price cards above them. The same models travel to the basket, the belt and the bag.
import * as THREE from 'three';
import {sculpt,foodMaterial} from './cafe-food.js';
import {GOODS,SHELVES,good} from './market-rules.js';
const F=.21;
// [background, band, ink, words] of each printed pack.
const PRINT={bread:['#d9a55e','#7a3f1c','#fff6e3','BREAD'],cereal:['#e8742c','#fff2d6','#7a2a0c','O-RINGS'],cerealbig:['#2f6fb0','#fff2d6','#173a63','O-RINGS\nFAMILY'],pasta:['#274f86','#f4d35a','#1d2f55','PASTA'],rice:['#f2ead6','#b4382c','#fff6e3','RICE'],soup:['#c4302b','#f7efe0','#8d1d19','TOMATO\nSOUP'],cookies:['#6b3f9c','#f4c9dc','#47256e','COOKIES'],juice:['#f39a26','#fff6e3','#a65008','ORANGE\nJUICE'],juicebig:['#ee7f14','#fff6e3','#8f3f04','ORANGE\nJUICE XL'],towels:['#f4f5f1','#5c98b8','#ffffff','TOWELS'],soap:['#3aa27a','#f2fbf5','#16523b','SOAP'],milk:['#f7f8f4','#3b78b4','#ffffff','MILK'],eggs:['#cdb78e','#5d7a46','#fff6e3','EGGS'],cheese:['#f2c43d','#b4382c','#fff6e3','CHEESE'],yogurt:['#f6eef2','#c0527a','#ffffff','YOGURT'],apples:['#a53027','#f6ecd2','#4a1410','APPLES'],bananas:['#e6c02f','#fff8dd','#6a4f12','BANANAS'],carrots:['#e07a24','#fff1dc','#6e340a','CARROTS']};
const maps=new Map();
function label(id,document=globalThis.document){
 if(maps.has(id))return maps.get(id);const [back,band,ink,words]=PRINT[id],c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');q.fillStyle=back;q.fillRect(0,0,256,256);q.fillStyle='#ffffff22';for(let k=0;k<7;k++)q.fillRect(k*40-8,0,14,256);
 q.fillStyle=band;q.fillRect(0,76,256,92);q.fillStyle='#00000018';q.fillRect(0,164,256,5);q.beginPath();q.arc(128,214,26,0,7);q.fillStyle=band;q.fill();q.beginPath();q.arc(128,214,15,0,7);q.fillStyle=back;q.fill();q.fillStyle=ink;q.textAlign='center';q.textBaseline='middle';const lines=words.split('\n');lines.forEach((t,i)=>{let size=lines.length>1?38:50;q.font='900 '+size+'px Arial';const w=q.measureText(t).width;if(w>236)q.font='900 '+Math.floor(size*236/w)+'px Arial';q.fillText(t,128,122+(i-(lines.length-1)/2)*40);});
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;maps.set(id,map);return map;
}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d).translate(0,h/2,0),can=(r,h,top=r)=>{const g=new THREE.CylinderGeometry(top,r,h,16).translate(0,h/2,0),uv=g.attributes.uv,n=g.attributes.normal;for(let i=0;i<uv.count;i++)Math.abs(n.getY(i))>.9?uv.setXY(i,.1,.95):uv.setX(i,uv.getX(i)*2%1.0001);return g;};
// Shape of each pack: width along the shelf, height, depth.
const SHAPES={bread:()=>{const g=new THREE.CapsuleGeometry(.062,.13,4,10).rotateZ(Math.PI/2).scale(1,.95,1).translate(0,.06,0);return g;},cereal:()=>box(.17,.25,.06),cerealbig:()=>box(.24,.33,.08),pasta:()=>box(.1,.24,.05),rice:()=>box(.16,.22,.09),soup:()=>can(.042,.11),cookies:()=>box(.2,.13,.06),juice:()=>can(.046,.23,.03),juicebig:()=>can(.07,.3,.045),towels:()=>can(.075,.26),soap:()=>can(.038,.22,.02),milk:()=>box(.095,.25,.095),eggs:()=>box(.25,.07,.11),cheese:()=>box(.15,.06,.09),yogurt:()=>can(.034,.085,.042)};
const LOOSE={
 apples:t=>{const g=new THREE.SphereGeometry(.043,12,9).scale(1,.9,1).translate(0,.039,0);t.add(g,0xb4302b);t.add(new THREE.CylinderGeometry(.003,.003,.02,5),0x4a3320,0,.082,0);},
 bananas:t=>{for(let k=-1;k<2;k++){const g=new THREE.TorusGeometry(.085,.017,6,10,1.9).rotateZ(.62).rotateY(k*.3);t.add(g,k?0xf2cf3e:0xe9bf2e,0,-.03,k*.03);}t.add(new THREE.CylinderGeometry(.012,.016,.03,7),0x6a5526,0,.055,0);},
 carrots:t=>{for(let k=-1;k<2;k++){const g=new THREE.ConeGeometry(.02,.19,9).rotateZ(Math.PI/2).rotateY(k*.16);t.add(g,0xee7a22,0,.022,k*.036);for(let i=0;i<3;i++){const l=new THREE.ConeGeometry(.008,.08,5).rotateZ(-Math.PI/2+(i-1)*.3);t.add(l,0x4f8a3a,.125,.026,k*.04);}}},
};
const shapes=new Map(),materials=new Map();
const shapeOf=id=>{if(!shapes.has(id)){const g=LOOSE[id]?sculpt(LOOSE[id]):SHAPES[id]();g.computeBoundingBox();shapes.set(id,g);}return shapes.get(id);};
const materialOf=id=>{if(LOOSE[id])return foodMaterial;if(!materials.has(id))materials.set(id,new THREE.MeshStandardMaterial({name:'Market '+id,map:label(id),roughness:['soup','juice','juicebig','soap','honey'].includes(id)?.35:.75}));return materials.get(id);};
export function goodModel(id){const m=new THREE.Mesh(shapeOf(id),materialOf(id));m.name='Good: '+id;m.castShadow=m.receiveShadow=true;return m;}
export const goodSize=id=>{const b=shapeOf(id).boundingBox;return [b.max.x-b.min.x,b.max.y-Math.min(0,b.min.y),b.max.z-b.min.z];};
// Fills the shelves. `show(id, missing)` leaves gaps at the front of the two middle boards, where a child looks.
const FULL=24;
export function createGoods(root,{lite=false}={}){
 const group=new THREE.Group();group.name='Maple Market goods';root.add(group);const stacks={},m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),one=new THREE.Vector3(1,1,1);
 for(const g of GOODS){
  const [w,h,d]=goodSize(g.id),s=SHELVES[g.shelf],list=[];
  if(g.shelf==='produce'){let n=7;const rnd=()=>(n=(n*16807)%2147483647)/2147483647,step=g.id==='apples'?.088:g.id==='bananas'?.17:.15,dz=g.id==='apples'?.088:.14;for(let layer=0;layer<(lite?1:2);layer++)for(let x=-.46+layer*step/2;x<=.46;x+=step)for(let z=-.43+layer*dz/2;z<=.43;z+=dz)list.push({x:g.x+x,y:F+.745+layer*.06+(z+.43)*.1,z:g.z+z,turn:rnd()*(g.id==='carrots'?.5:6),rank:layer*10-z});}
  else{const fridge=g.shelf==='fridge',boards=fridge?[.32,.72,1.12,1.52]:[.17,.58,.99,1.4],gap=fridge?.34:.36,depth=fridge?.5:.36,turn=s.face>0?Math.PI/2:-Math.PI/2,cols=Math.floor(s.long/(w+.022)),rows=Math.max(1,Math.min(lite?1:3,Math.floor(depth/(d+.02)))),high=h<.13?Math.floor(gap/(h+.004)):1;
   boards.forEach((b,level)=>{for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)for(let k=0;k<Math.min(high,g.id==='soup'||g.id==='eggs'||g.id==='cheese'?2:1);k++){if(h>gap+.02)continue;const along=(c-(cols-1)/2)*(w+.022);list.push({x:s.x-s.face*(.045+d/2+r*(d+.02)),y:F+b+.004+k*(h+.002),z:g.z+along,turn:turn+((c*7+r*3+level)%5-2)*.018,rank:(level===2?20:level===1?10:0)-r*4+k-Math.abs(along)});}});}
  // The easiest ones to reach are last, so taking some away leaves a gap right there.
  list.sort((a,b)=>a.rank-b.rank);const mesh=new THREE.InstancedMesh(shapeOf(g.id),materialOf(g.id),list.length);mesh.name='Shelf of '+g.id;list.forEach((p,i)=>mesh.setMatrixAt(i,m.compose(new THREE.Vector3(p.x,p.y,p.z),q.setFromAxisAngle(up,p.turn),one)));mesh.castShadow=false;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);stacks[g.id]={mesh,list};
 }
 // An owned store shows its real stock: two packs make a full shelf, and a half empty one looks half empty.
 const size=id=>stacks[id].list.length,part=(id,n)=>Math.min(size(id),Math.ceil(n/FULL*size(id))),show=(id,n)=>{stacks[id].mesh.count=Math.max(0,Math.min(size(id),n));};
 return {group,stacks,size,show,take(id,n){show(id,size(id)-n);},stocked(id,n){show(id,part(id,n));},fill(stock){for(const id in stacks)show(id,stock?part(id,stock[id]||0):size(id));},at(id,n=stacks[id].mesh.count){const s=stacks[id],p=s.list[Math.max(0,Math.min(size(id)-1,n))];return [p.x,p.y+.05,p.z];}};
}
// A card above each product with its name and price, redrawn when the owner changes a price.
export function createPriceCards(root,money,document=globalThis.document){
 const cards=[];for(const g of GOODS){const c=document.createElement('canvas');c.width=512;c.height=160;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(1.12,.35),new THREE.MeshStandardMaterial({name:'Market price card',map,roughness:.85})),s=SHELVES[g.shelf];
  if(g.shelf==='produce'){m.position.set(g.x,F+1.28,g.z+.56);m.rotation.y=Math.PI;m.scale.setScalar(.82);}else{m.position.set(s.x+s.face*(g.shelf==='fridge'?.045:.01),F+(g.shelf==='fridge'?2.02:1.94),g.z);m.rotation.y=s.face>0?Math.PI/2:-Math.PI/2;if(g.shelf==='fridge')m.scale.setScalar(.9);}
  m.name='Price card '+g.id;root.add(m);if(g.shelf==='produce'){const back=m.clone();back.rotation.y=0;back.position.z+=.012;root.add(back);}cards.push({g,c,map});}
 const drawn={};
 return {update(price){for(const {g,c,map} of cards){if(drawn[g.id]===price(g.id))continue;drawn[g.id]=price(g.id);const q=c.getContext('2d');q.fillStyle='#f7f1de';q.fillRect(0,0,512,160);q.fillStyle='#2a4b3a';q.fillRect(0,0,512,g.size?64:72);q.fillRect(0,152,512,8);q.textBaseline='middle';q.textAlign='left';q.fillStyle='#f7f1de';q.font='bold 46px Arial';const w=q.measureText(g.name).width;if(w>480)q.font='bold '+Math.floor(46*480/w)+'px Arial';q.fillText(g.name,18,37);q.fillStyle='#22302a';q.font='bold 64px Arial';q.textAlign='right';q.fillText(money(price(g.id)),494,112);if(g.size){q.textAlign='left';q.font='bold 34px Arial';q.fillText(g.size+' '+g.unit,18,112);}map.needsUpdate=true;}}};
}
export const cardboard=new THREE.MeshStandardMaterial({name:'Market cardboard',color:0xb98a55,roughness:.95});
// A delivery box with a big label, open at the top once it is at the shelf.
export function deliveryBox(id){
 const g=new THREE.Group();g.name='Delivery box '+id;const body=new THREE.Mesh(new THREE.BoxGeometry(.5,.36,.38).translate(0,.18,0),cardboard),tape=new THREE.Mesh(new THREE.BoxGeometry(.07,.004,.382).translate(0,.361,0),new THREE.MeshStandardMaterial({name:'Market tape',color:0xe6d6ac,roughness:.5}));body.castShadow=body.receiveShadow=true;g.add(body,tape);
 for(const e of [-1,1]){const p=new THREE.Mesh(new THREE.PlaneGeometry(.24,.24),new THREE.MeshStandardMaterial({name:'Market box label',map:label(id),roughness:.8}));p.position.set(0,.18,e*.192);if(e<0)p.rotation.y=Math.PI;g.add(p);}
 g.userData={foot:0};return g;
}
export {label as goodLabel,good};
