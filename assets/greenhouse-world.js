// The glasshouse next to Maple Cafe: frame, glass, six beds, blinds and plants that are as big as they have grown.
// What is in the beds comes from greenhouse-rules.js through show(); nothing here decides anything.
import * as THREE from 'three';
import {sculpt} from './cafe-food.js';
import {cropOf,ready,dead,FULL} from './greenhouse-rules.js';
export const SITE=Object.freeze({x:32,z:-36,minX:26,maxX:38,minZ:-40.5,maxZ:-31.5,floor:.21,door:Object.freeze({x:32,z:-29.6}),inside:Object.freeze({x:32,z:-33.6})});
export const BED_AT=Object.freeze([[28.4,-36.3],[32,-36.3],[35.6,-36.3],[28.4,-39.1],[32,-39.1],[35.6,-39.1]]);
const R=(minX,maxX,minZ,maxZ)=>Object.freeze({minX,maxX,minZ,maxZ});
export const GREENHOUSE_FLOOR=Object.freeze([R(26.5,37.5,-38.2,-37.2),R(26.5,37.5,-35.4,-33),R(26.5,26.9,-38.2,-33),R(37.1,37.5,-38.2,-33),R(30.8,33.2,-35.4,-32)]);
export const TABLE=Object.freeze({x:28.1,z:-32.3,top:1.07,can:27.15,food:27.8,seeds:28.45,meter:29.05});
const Y=SITE.floor,W=2.4,D=1.2,SOIL=Y+.5,ROOF=Y+2.14,EAVES=2.95,RIDGE=4.25;
const paint=(name,more={})=>new THREE.MeshStandardMaterial({name,color:0xffffff,vertexColors:true,roughness:.75,...more});
const box=(t,c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);
const DRY=new THREE.Color(0x8a6a4a),WET=new THREE.Color(0x3d2a1c),SICK=new THREE.Color(0xb9a25a),FINE=new THREE.Color(0xffffff),GONE=new THREE.Color(0x6b5636);
const leaf=(t,c,x,y,z,len,w,lean,turn)=>{const g=new THREE.SphereGeometry(1,7,5);g.scale(w,len/2,w*.28);g.translate(0,len/2,0);g.rotateX(lean);g.rotateY(turn);t.add(g,c,x,y,z);};
// One full-grown plant of each kind, one unit tall, and what hangs on it when it is ripe.
const PLANTS={
 carrots:{n:10,leaves(t,x,z,k){for(let i=0;i<7;i++)leaf(t,i%2?0x4f8f3a:0x66a548,x,0,z,.85+.15*(i%3),.1,.35+.12*(i%3),i*.9+k);},fruit(t,x,z){const g=new THREE.CylinderGeometry(.11,.08,.16,9);t.add(g,0xee7a22,x,.03,z);}},
 strawberries:{n:8,leaves(t,x,z,k){for(let i=0;i<9;i++)leaf(t,i%2?0x3d7d35:0x559a45,x,0,z,.7+.3*(i%2),.24,.75+.1*(i%3),i*.72+k);},fruit(t,x,z,k){for(let i=0;i<4;i++){const a=i*1.57+k,g=new THREE.ConeGeometry(.12,.24,8);g.rotateX(Math.PI);t.add(g,0xcf2530,x+Math.cos(a)*.42,.3,z+Math.sin(a)*.42);}}},
 blueberries:{n:4,leaves(t,x,z,k){for(let i=0;i<9;i++){const a=i*2.4+k,r=.3*Math.sqrt(i/9);t.ball(i%3?0x3f7a46:0x58935a,x+Math.cos(a)*r,.42+.38*((i*7)%5)/5,z+Math.sin(a)*r,.2,.85);}const g=new THREE.CylinderGeometry(.03,.05,.45,6);t.add(g,0x6a4a30,x,.22,z);},fruit(t,x,z,k){for(let i=0;i<12;i++){const a=i*2.1+k,r=.4;t.ball(i%3?0x34406f:0x4a568a,x+Math.cos(a)*r,.4+.4*((i*5)%7)/7,z+Math.sin(a)*r,.055);}}},
 lettuce:{n:8,leaves(t,x,z,k){for(let ring=0;ring<3;ring++)for(let i=0;i<7;i++)leaf(t,[0x8fc257,0x79b548,0xa6d06b][ring],x,0,z,.95-ring*.12,.34-ring*.05,1-ring*.32,i*.9+ring*.45+k);},fruit:null},
};
const shapes=new Map();
// One shape per plant; each bed places as many of them as fit, so that small plants stay in their rows.
const plantShape=(id,part)=>{const key=id+part;if(!shapes.has(key)){const f=PLANTS[id][part];shapes.set(key,f?sculpt(t=>f(t,0,0,0)):null);}return shapes.get(key);};
const spots=id=>{const n=PLANTS[id].n,cols=n/2;return Array.from({length:n},(_,i)=>[((i%cols)-(cols-1)/2)*(W-.35)/cols,i<cols?-.27:.27,i*1.3]);};
const place=new THREE.Object3D();
function rows(id,part,material){const g=plantShape(id,part);if(!g)return null;const m=new THREE.InstancedMesh(g,material,PLANTS[id].n);m.name='Plants: '+id;m.frustumCulled=false;return m;}
function grow(m,id,k,tall=k){spots(id).forEach(([x,z,turn],i)=>{place.position.set(x,0,z);place.rotation.set(0,turn,0);place.scale.set(k,tall,k);place.updateMatrix();m.setMatrixAt(i,place.matrix);});m.instanceMatrix.needsUpdate=true;}
export function createGreenhouseWorld({scene,visualKit,obstacles,groundSurfaces,document=globalThis.document,mobile=false}){
 const root=new THREE.Group();root.name='Maple Greenhouse';root.userData.cameraIgnore=true;scene.add(root);const S=SITE;
 // Ground: a slab, and a path to the plaza in front.
 for(const [x,z,w,d] of [[S.x,S.z,12.4,9.4],[S.x,-30.1,3.2,2.8]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.13,d),visualKit.concrete);m.position.set(x,.145,z);m.receiveShadow=true;root.add(m);groundSurfaces.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top:Y});}
 // White frame, brick foot, beds and the work table in one mesh.
 const solid=new THREE.Mesh(sculpt(t=>{
  const F=0xf1f2ec,wall=(x,z,w,d)=>box(t,0x9a5b44,x,Y,z,w,.42,d);wall(S.x,S.minZ,12,.14);wall(S.minX,S.z,.14,9);wall(S.maxX,S.z,.14,9);wall(28.4,S.maxZ,4.8,.14);wall(35.6,S.maxZ,4.8,.14);
  for(let x=S.minX;x<=S.maxX+.01;x+=2)for(const z of [S.minZ,S.maxZ])if(!(z===S.maxZ&&x===S.x))box(t,F,x,Y,z,.07,EAVES-Y,.07);for(let z=S.minZ+2.25;z<S.maxZ-.1;z+=2.25)for(const x of [S.minX,S.maxX])box(t,F,x,Y,z,.07,EAVES-Y,.07);
  for(const z of [S.minZ,S.maxZ]){box(t,F,S.x,EAVES-.04,z,12.1,.1,.1);box(t,F,S.x,1.55,z,z===S.maxZ?0.001:12,.04,.05);}for(const x of [S.minX,S.maxX])box(t,F,x,EAVES-.04,S.z,.1,.1,9.1);for(const e of [-1,1]){box(t,F,S.x+e*1.16,Y,S.maxZ,.09,2.35,.1);box(t,F,S.x+e*3.6,1.55,S.maxZ,4.8,.04,.05);}box(t,F,S.x,Y+2.35,S.maxZ,2.4,.09,.1);
  box(t,F,S.x,RIDGE-.05,S.z,12.2,.1,.1);const run=4.5,rise=RIDGE-EAVES,len=Math.hypot(run,rise);for(let x=S.minX;x<=S.maxX+.01;x+=2)for(const e of [-1,1]){const g=new THREE.BoxGeometry(.06,.07,len);g.rotateX(e*Math.atan2(rise,run));t.add(g,F,x,(RIDGE+EAVES)/2,S.z+e*run/2);}
  for(const [x,z] of BED_AT){for(const e of [-1,1]){box(t,0x9b7048,x,Y,z+e*(D/2-.03),W,.54,.06);box(t,0x8a623d,x+e*(W/2-.03),Y,z,.06,.54,D);}for(const a of [-1,1]){box(t,0xd9d6c8,x+a*(W/2+.03),Y,z-D/2-.02,.035,2.2,.035);}box(t,0xd9d6c8,x,ROOF,z-D/2-.02,W+.1,.035,.035);}
  const T=TABLE;box(t,0xa9794c,T.x,T.top-.05,T.z,2.7,.05,.72);for(const a of [-1,1])for(const b of [-1,1])box(t,0x7d5836,T.x+a*1.25,Y,T.z+b*.28,.07,T.top-Y-.05,.07);box(t,0x8a623d,T.x,Y+.25,T.z,2.5,.035,.6);for(let k=0;k<5;k++)t.add(new THREE.CylinderGeometry(.1,.07,.16,12),0xb9643c,T.x-1+k*.3,Y+.37,T.z);
 }),paint('Greenhouse frame'));solid.castShadow=solid.receiveShadow=true;solid.name='Greenhouse frame';root.add(solid);
 const glass=new THREE.Mesh(sculpt(t=>{const c=0xffffff,h=EAVES-Y-.42,y=Y+.42;box(t,c,S.x,y,S.minZ,12,h,.012);for(const x of [S.minX,S.maxX])box(t,c,x,y,S.z,.012,h,9);for(const x of [28.42,35.58])box(t,c,x,y,S.maxZ,4.75,h,.012);box(t,c,S.x,Y+2.44,S.maxZ,2.3,EAVES-Y-2.44,.012);
  const run=4.5,rise=RIDGE-EAVES,len=Math.hypot(run,rise);for(const e of [-1,1]){const g=new THREE.BoxGeometry(12,.012,len);g.rotateX(e*Math.atan2(rise,run));t.add(g,c,S.x,(RIDGE+EAVES)/2+.02,S.z+e*run/2);}for(const x of [S.minX,S.maxX]){const s=new THREE.Shape([new THREE.Vector2(-4.5,0),new THREE.Vector2(4.5,0),new THREE.Vector2(0,rise)]),g=new THREE.ExtrudeGeometry(s,{depth:.012,bevelEnabled:false});g.rotateY(Math.PI/2);t.add(g,c,x,EAVES,S.z);}
 }),new THREE.MeshStandardMaterial({name:'Greenhouse glass',color:0xdcefee,transparent:true,opacity:.17,roughness:.08,metalness:.05,depthWrite:false,side:THREE.DoubleSide}));glass.name='Greenhouse glass';glass.renderOrder=3;root.add(glass);
 // Rain stays outside.
 const roof=new THREE.Object3D();roof.userData.architectureBoxes=[{minX:S.minX,maxX:S.maxX,minY:EAVES,maxY:RIDGE,minZ:S.minZ,maxZ:S.maxZ}];scene.add(roof);
 if(document?.createElement){const c=document.createElement('canvas');c.width=768;c.height=128;const q=c.getContext('2d');q.fillStyle='#2f5a40';q.fillRect(0,0,768,128);q.fillStyle='#f6f1df';q.font='bold 70px Georgia';q.textAlign='center';q.textBaseline='middle';q.fillText('Maple Greenhouse',384,68);const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.BoxGeometry(3,.5,.05),new THREE.MeshStandardMaterial({name:'Greenhouse sign',map,roughness:.8}));sign.position.set(S.x,EAVES+.22,S.maxZ+.08);root.add(sign);}
 const wall=(minX,maxX,minZ,maxZ,maxY=4)=>obstacles.push({minX,maxX,minZ,maxZ,minY:0,maxY,kind:'greenhouse'});
 wall(25.9,38.1,-40.6,-40.4);wall(25.9,26.1,-40.6,-31.4);wall(37.9,38.1,-40.6,-31.4);wall(25.9,30.9,-31.6,-31.4);wall(33.1,38.1,-31.6,-31.4);for(const [x,z] of BED_AT)wall(x-W/2,x+W/2,z-D/2,z+D/2,.8);wall(26.75,29.45,-32.7,-31.9,1.1);
 // Beds: soil that darkens with water, a blind on a cord, and the plants.
 const onTable={},beds=BED_AT.map(([x,z],i)=>{
  const soil=new THREE.Mesh(new THREE.BoxGeometry(W-.1,.05,D-.1),new THREE.MeshStandardMaterial({name:'Soil',color:DRY,roughness:1}));soil.position.set(x,SOIL-.025,z);soil.receiveShadow=true;root.add(soil);
  const cloth=new THREE.Mesh(new THREE.BoxGeometry(W,.012,1),new THREE.MeshStandardMaterial({name:'Blind',color:0xe8dfc4,roughness:.95,side:THREE.DoubleSide}));cloth.castShadow=true;root.add(cloth);
  const cord=new THREE.Mesh(sculpt(t=>{box(t,0xf4f1e6,0,0,0,.012,.72,.012);t.ball(0xc9473a,0,-.02,0,.035);}),solid.material);cord.position.set(x+W/2+.03,1.55,z-D/2+.03);root.add(cord);
  return {x,z,soil,cloth,plants:null,fruit:null,crop:null,shade:0};
 });
 for(const [id,x] of [['can',TABLE.can],['food',TABLE.food],['seeds',TABLE.seeds],['meter',TABLE.meter]]){const m=tools[id]();m.position.set(x,TABLE.top+(id==='meter'?-.02:0),TABLE.z);m.rotation.y=Math.PI;root.add(m);onTable[id]=m;}
 const api={root,beds,bedTarget:i=>[BED_AT[i][0],SOIL+.18,BED_AT[i][1]],cordTarget:i=>[BED_AT[i][0]+W/2+.03,1.56,BED_AT[i][1]-D/2+.03],inside:p=>p.x>S.minX&&p.x<S.maxX&&p.z>S.minZ&&p.z<S.maxZ+.3,
  near:p=>p.x>S.minX-1&&p.x<S.maxX+1&&p.z>S.minZ-1&&p.z<S.door.z+1.5,
  // The tool she carries is not on the table.
  table(taken){for(const id in onTable)onTable[id].visible=id!==taken;},
  show(g){beds.forEach((b,i)=>{const q=g.beds[i];b.soil.material.color.copy(DRY).lerp(WET,q?Math.min(1,q.water/FULL*1.25):.2);b.to=q?.shade?1:0;
   if(b.crop!==(q?.crop||null)){b.plants?.removeFromParent();b.fruit?.removeFromParent();b.plants=b.fruit=null;b.crop=q?.crop||null;if(q){b.plants=rows(q.crop,'leaves',paint('Plants'));b.fruit=rows(q.crop,'fruit',paint('Fruit',{roughness:.45}));for(const m of [b.plants,b.fruit])if(m){m.position.set(b.x,SOIL,b.z);m.castShadow=!mobile;m.receiveShadow=true;root.add(m);}}}
   if(q){const k=cropOf(q.crop).tall/100*(.18+.82*Math.pow(q.grown,.8));grow(b.plants,q.crop,k,k*(dead(q)?.25:.75+.25*q.health));b.plants.material.color.copy(dead(q)?GONE:SICK.clone().lerp(FINE,Math.min(1,q.health*1.3)));if(b.fruit){b.fruit.visible=ready(q)&&!dead(q);if(b.fruit.visible)grow(b.fruit,q.crop,cropOf(q.crop).tall/100);}}});},
  update(dt,p){const d=Math.hypot(p.x-S.x,p.z-S.z);root.visible=d<170;if(!root.visible)return;for(const b of beds){b.shade+=((b.to||0)-b.shade)*Math.min(1,dt*4);const w=.06+b.shade*(D-.02);b.cloth.scale.z=w;b.cloth.position.set(b.x,ROOF+.03,b.z-D/2+w/2);}}};
 return api;
}
// Things to carry from the table.
const tool=(id,build)=>{const m=new THREE.Mesh(shapes.get('tool-'+id)||shapes.set('tool-'+id,sculpt(build)).get('tool-'+id),toolPaint);m.name='Tool: '+id;m.castShadow=true;return m;},toolPaint=paint('Garden tools',{roughness:.5});
export const tools={
 can:()=>tool('can',t=>{t.turned(0x3f7f6a,[[0,0],[.1,0],[.105,.02],[.095,.17],[.085,.17],[0,.15]]);const s=new THREE.CylinderGeometry(.012,.02,.24,8);s.rotateX(.95);t.add(s,0x3f7f6a,0,.13,.17);const r=new THREE.CylinderGeometry(.04,.014,.04,12);r.rotateX(.95);t.add(r,0xd9d6c8,0,.205,.275);t.ring(0x2f6252,0,.17,.085,.011);}),
 food:()=>tool('food',t=>{t.turned(0xb9643c,[[0,0],[.08,0],[.11,.15],[.1,.15],[.09,.11],[0,.11]]);t.disc(0x3a2617,.115,.095,.01);const g=new THREE.CylinderGeometry(.01,.01,.2,7);g.rotateZ(.7);t.add(g,0xc9ccc8,.07,.2,0);}),
 seeds:()=>tool('seeds',t=>{box(t,0x9b7048,0,0,0,.34,.1,.2);for(let k=0;k<4;k++){box(t,[0xee7a22,0xcf2530,0x4a568a,0x8fc257][k],-.12+k*.08,.05,0,.06,.13,.14);}}),
 meter:()=>tool('meter',t=>{box(t,0xe0b23a,0,.12,0,.09,.13,.035);box(t,0xf7f5ea,0,.165,.019,.07,.06,.004);const g=new THREE.CylinderGeometry(.006,.003,.13,7);t.add(g,0xc9ccc8,0,.06,0);}),
};
