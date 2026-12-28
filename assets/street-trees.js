import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {addFoliageWind} from './foliage-wind.js';
// Fuller trees for the new look. Every tree in the area shares a few models, so
// a street of them costs a handful of draws instead of two or three per tree.
export const TREE_NEAR=48;
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
export const TREE_KINDS=Object.freeze([
 {name:'Maple',height:5.9,trunk:.17,spread:2.6,crown:[2.55,1.95],centre:3.95,leaf:0x6f8f3e,fork:.36},
 {name:'Linden',height:7.7,trunk:.18,spread:1.7,crown:[1.75,2.75],centre:4.75,leaf:0x5d8440,fork:.3},
 {name:'Elm',height:6.1,trunk:.16,spread:2.7,crown:[2.75,1.75],centre:4.25,leaf:0x7d9a4c,fork:.42},
]);
function limb(a,b,r0,r1,sides){
 const length=a.distanceTo(b),g=new THREE.CylinderGeometry(r1,r0,length,sides,1,true),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());
 g.applyQuaternion(q);const mid=a.clone().add(b).multiplyScalar(.5);g.translate(mid.x,mid.y,mid.z);return g;
}
export function treeWood(kind,seed=3,far=false){
 const r=seeded(seed*977+11),parts=[],tips=[],levels=far?1:3;
 const grow=(from,dir,length,radius,level)=>{
  let at=from,d=dir.clone();const steps=level?2:3;
  for(let s=0;s<steps;s++){d.add(new THREE.Vector3(r()-.5,(r()-.2)*.35,r()-.5).multiplyScalar(level?.42:.12)).normalize();const to=at.clone().addScaledVector(d,length/steps),r0=radius*(1-s/steps*.42),r1=radius*(1-(s+1)/steps*.42);parts.push(limb(at,to,r0,r1,far?5:level?5:9));at=to;}
  if(level>=levels){tips.push(at);return;}
  const n=level?3:5,turn=r()*6.28;for(let i=0;i<n;i++){const a=turn+i*6.283/n+(r()-.5)*.6,out=level?.75:.95,next=new THREE.Vector3(Math.cos(a)*out,.72+r()*.45,Math.sin(a)*out).addScaledVector(d,.35).normalize();grow(at,next,length*(level?.62:kind.spread/kind.height/kind.fork*.52),radius*.52,level+1);}
 };
 grow(new THREE.Vector3(0,-.05,0),new THREE.Vector3(0,1,0),kind.height*kind.fork,kind.trunk,0);
 // Root flare
 parts.push(limb(new THREE.Vector3(0,-.06,0),new THREE.Vector3(0,.28,0),kind.trunk*1.65,kind.trunk*1.02,far?5:9));
 const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());return g;
}
export function treeCrown(kind,seed=3,far=false){
 const r=seeded(seed*613+5),cards=far?150:620,position=[],normal=[],uv=[],color=[],index=[],[rx,ry]=kind.crown,lumps=[];
 for(let i=0;i<9;i++){const a=i*2.399,h=-.55+i/8*1.2;lumps.push(new THREE.Vector3(Math.cos(a)*(1-h*h*.7)*.52,h*.62,Math.sin(a)*(1-h*h*.7)*.52));}
 const n=new THREE.Vector3(),at=new THREE.Vector3(),side=new THREE.Vector3(),up=new THREE.Vector3(),face=new THREE.Vector3();
 for(let i=0;i<cards;i++){
  const lump=lumps[i%lumps.length],theta=r()*6.283,c=1-2*r(),s=Math.sqrt(1-c*c),shell=.55+.45*Math.cbrt(r());
  n.set(Math.cos(theta)*s,c,Math.sin(theta)*s);at.copy(lump).addScaledVector(n,.5*shell);const depth=Math.min(1,at.length());
  at.set(at.x*rx,at.y*ry+kind.centre,at.z*rx);
  face.set(r()-.5,r()-.5,r()-.5).addScaledVector(n,.8).normalize();side.set(0,1,0).cross(face);if(side.lengthSq()<.01)side.set(1,0,0);side.normalize();up.crossVectors(face,side);
  const spin=r()*6.283,cs=Math.cos(spin),sn=Math.sin(spin),size=(far?.72:.36)*(.8+r()*.5),cell=Math.floor(r()*4),b=position.length/3,shade=.42+.58*depth*depth*(.8+.2*c)+(r()-.5)*.1;
  // Lighting follows the whole crown, not each card, so it reads as one mass.
  n.set(at.x/rx,(at.y-kind.centre)/ry+.35,at.z/rx).normalize();
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const u=(x*cs-y*sn)*size,v=(x*sn+y*cs)*size;position.push(at.x+side.x*u+up.x*v,at.y+side.y*u+up.y*v,at.z+side.z*u+up.z*v);normal.push(n.x,n.y,n.z);uv.push((cell%2+(x+1)/2)/2,(Math.floor(cell/2)+(y+1)/2)/2);color.push(shade,shade,shade*.92);}
  index.push(b,b+1,b+2,b,b+2,b+3);
 }
 const g=new THREE.BufferGeometry();for(const [k,a,s] of [['position',position,3],['normal',normal,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));g.setIndex(index);return g;
}
function leafAtlas(document){
 const c=document.createElement('canvas');c.width=c.height=512;const q=c.getContext('2d'),r=seeded(41);q.clearRect(0,0,512,512);
 for(let cell=0;cell<4;cell++){const ox=cell%2*256+128,oy=Math.floor(cell/2)*256+128;q.save();q.beginPath();q.rect(ox-126,oy-126,252,252);q.clip();
  q.strokeStyle='#6d5a40';q.lineWidth=3;for(let i=0;i<5;i++){const a=i*1.257+r();q.beginPath();q.moveTo(ox,oy);q.lineTo(ox+Math.cos(a)*90,oy+Math.sin(a)*90);q.stroke();}
  for(let i=0;i<64;i++){const a=r()*6.283,d=Math.sqrt(r())*96,l=17+r()*13,w=l*.46,g=150+r()*95;q.save();q.translate(ox+Math.cos(a)*d,oy+Math.sin(a)*d);q.rotate(a+(r()-.5)*1.6);q.fillStyle=`rgb(${g*.93|0},${g|0},${g*.72|0})`;q.beginPath();q.moveTo(-l*.2,0);q.quadraticCurveTo(l*.3,-w,l,0);q.quadraticCurveTo(l*.3,w,-l*.2,0);q.fill();q.strokeStyle='rgba(255,255,230,.35)';q.lineWidth=1;q.beginPath();q.moveTo(0,0);q.lineTo(l*.85,0);q.stroke();q.restore();}
  q.restore();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export function createStreetTrees({scene,trees,visualKit,sunDirection=new THREE.Vector3(0,1,0),sun=null,document=globalThis.document}){
 const group=new THREE.Group();group.name='New look trees';group.userData.cameraIgnore=true;group.userData.grassIgnore=true;
 const map=leafAtlas(document),bark=visualKit.pbr.surface('wood',0x6a5b4c),glow={leafSun:{value:sunDirection},leafSunColour:{value:new THREE.Color()}};
 const kinds=TREE_KINDS.map((kind,k)=>{
  const leaves=new THREE.MeshStandardMaterial({name:'Leaves '+kind.name,map,color:kind.leaf,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,roughness:.72});
  leaves.onBeforeCompile=shader=>{Object.assign(shader.uniforms,glow);shader.fragmentShader='uniform vec3 leafSun;uniform vec3 leafSunColour;\n'+shader.fragmentShader
   // Both sides of a leaf card take the crown's own normal.
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{vec3 toSun=normalize((viewMatrix*vec4(leafSun,0.0)).xyz);float through=pow(max(0.0,dot(normalize(-vViewPosition),toSun)),4.0);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.15,1.05,.45)*leafSunColour*through*.16;}`);};
  leaves.customProgramCacheKey=()=>'street-leaves-v1';addFoliageWind(leaves,{amplitude:.05});
  const mine=trees.filter(t=>t.species%TREE_KINDS.length===k),make=(far)=>{const pair=[[treeWood(kind,k+2,far),bark],[treeCrown(kind,k+2,far),leaves]].map(([g,m])=>{const mesh=new THREE.InstancedMesh(g,m,Math.max(1,mine.length));mesh.name=(far?'Far ':'Near ')+kind.name;mesh.castShadow=mesh.receiveShadow=true;mesh.count=0;group.add(mesh);return mesh;});return pair;};
  return {mine,near:make(false),far:make(true)};
 });
 const dummy=new THREE.Object3D(),tint=new THREE.Color();let last=null;
 function update(position){
  if(sun)glow.leafSunColour.value.copy(sun.color).multiplyScalar(sun.intensity);
  if(last&&Math.hypot(position.x-last.x,position.z-last.z)<6)return false;last={x:position.x,z:position.z};
  for(const k of kinds){const counts=[0,0];for(const t of k.mine){const far=Math.hypot(t.x-position.x,t.z-position.z)>TREE_NEAR?1:0,i=counts[far]++,r=seeded(Math.abs(Math.round(t.x*83+t.z*217))+19);
    dummy.position.set(t.x,t.y,t.z);dummy.rotation.set((r()-.5)*.05,r()*6.283,(r()-.5)*.05);dummy.scale.set(t.size*(.92+r()*.16),t.size*(.94+r()*.14),t.size*(.92+r()*.16));dummy.updateMatrix();tint.setHSL(.24,.1,.9).offsetHSL((r()-.5)*.05,0,(r()-.5)*.12);
    const pair=far?k.far:k.near;for(const m of pair)m.setMatrixAt(i,dummy.matrix);pair[1].setColorAt(i,tint);}
   [k.near,k.far].forEach((pair,f)=>pair.forEach(m=>{m.count=counts[f];m.visible=counts[f]>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(counts[f])m.computeBoundingSphere();}));
  }return true;
 }
 scene.add(group);return {group,update,kinds};
}
