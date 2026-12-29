import {sneakers} from './shop-collection.js';
import {inscription} from './shop-type.js';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {display} from './boutique.js';

const gold=0xe6ba78,oak=0x5a3524,green=0x14382d;

// Full-length glass and its tube frame follow the same rounded outline.
function mirrorOutline(){
 const shape=new THREE.Shape(),w=.894,h=1.21,r=.173;
 shape.moveTo(-w+r,-h);
 shape.lineTo(w-r,-h);shape.absarc(w-r,-h+r,r,-Math.PI/2,0);
 shape.lineTo(w,h-r);shape.absarc(w-r,h-r,r,0,Math.PI/2);
 shape.lineTo(-w+r,h);shape.absarc(-w+r,h-r,r,Math.PI/2,Math.PI);
 shape.lineTo(-w,-h+r);shape.absarc(-w+r,-h+r,r,Math.PI,Math.PI*1.5);
 return shape;
}
export function mirrorGlass(){
 return new THREE.ShapeGeometry(mirrorOutline(),10);
}

// A curved brass rail and gathered fabric. The folds fan out at the hem,
// with a second harmonic in the weave to soften the regular pleat spacing.
function curtain(parts,brass,mid,amount){
 const radius=.607,top=3.31,centre=47.75;
 const line=new THREE.CatmullRomCurve3(Array.from({length:21},(_,i)=>{
  const a=Math.PI*(i/20-.5);
  return new THREE.Vector3(centre-radius*Math.cos(a),top,mid+radius*Math.sin(a));
 }));
 brass.add(new THREE.TubeGeometry(line,30,.029,8),gold,0,0,0);
 const g=new THREE.PlaneGeometry(1,1,112,9),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)+.5,t=.5-p.getY(i);
  const phase=2*Math.PI*(u*13+.078*Math.sin(u*26+3*t));
  const a=Math.PI*(u*amount-.5);
  const r=radius+.055*t+(.038+.017*t)*Math.sin(phase)+.012*Math.cos(2*phase);
  p.setXYZ(i,centre-r*Math.cos(a),top-.04-2.985*t+.016*Math.sin(phase)*t,mid+r*Math.sin(a));
 }
 g.computeVertexNormals();
 parts.add(g,0x696032,0,0,0);
}

export function fittingBay(group,obstacles){
 const join=display('Thread & Sole · dressing suites'),brass=display('Salon brass'),lamps=display('Opal wall lamps');
 const cloth=display('Pleated velvet'),soft=display('Saddle leather and wool');
 const frame=mirrorOutline().getPoints(10).map(v=>new THREE.Vector3(0,v.y,v.x));
 frame.pop();
 brass.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frame,true),112,.035,8,true),gold,48.478,1.7,31.51);
 for(const side of [-1,1]){
  const z=31.51+side*1.088;
  brass.rod(gold,48.47,1.797,z,.066,.873);
  for(const y of [1.422,2.172])brass.rod(gold,48.377,y,z,.081,.09);
  lamps.rod(0xffdfaa,48.377,1.797,z,.076,.67);
  for(let i=-6;i<=6;i++){
   const a=.237*i;lamps.rod(0xfff1c7,48.377-.074*Math.cos(a),1.797,z+.074*Math.sin(a),.006,.66);
  }
 }
 // Two alcoves replace the platform beside the mirror. Keep the open
 // fitting sightline and both transverse aisles free of wall-sized bounds.
 for(const z of [27.37,28.75,30.13]){
  join.box(oak,48.01,1.79,z,1.15,3.16,.095);
  join.box(0xa07448,47.424,1.79,z,.02,3.1,.024);
 }
 for(const [i,z] of [28.06,29.44].entries()){
  join.box(0xddcba7,48.435,1.77,z,.05,3.13,1.27);
  join.box(oak,47.94,3.373,z,1.21,.088,1.384);
  curtain(cloth,brass,z,i?.995:.61);
  soft.add(new THREE.CylinderGeometry(.291,.284,.436,26),0xd4bd98,47.956,.44,z);
 }
 // A garment hanging from the peg on the open partition.
 const garment=display('Cream overshirt');
 garment.jacket(0,1.448,0,0xeee1c5);
 const top=garment.finish();top.rotation.y=-Math.PI/2;top.position.set(46.965,0,28.75);
 top.userData.textile=true;top.userData.cameraIgnore=true;group.add(top);
 brass.rod(gold,47.163,2.207,28.75,.022,.561,Math.PI/2);
 group.add(greenery());
 // Stitched oval ottoman, two folded knits and a paper carrier.
 const x=47.32,z=30.61;
 soft.add(new THREE.LatheGeometry([[.01,0],[.39,0],[.456,.023],[.48,.074],[.481,.32],[.472,.381],[.43,.417],[.32,.43],[.001,.438]]
  .map(v=>new THREE.Vector2(...v)),44).scale(.813,1,1.34),0x9b512a,x,.236,z);
 for(const y of [.302,.597])soft.add(new THREE.TorusGeometry(.477,.006,5,48).rotateX(Math.PI/2).scale(.814,1,1.34),0x522f21,x,y,z);
 for(const i of [0,1])soft.add(new RoundedBoxGeometry(.37,.077,.468,2,.036).rotateY(.1-i*.18),i?0x75704e:0xf1e9d2,x,.709+i*.076,z-.123);
 const bagZ=z+.765;
 join.box(green,x,.46,bagZ,.192,.454,.39);
 for(const side of [-1,1]){
  join.box(0x285443,x+side*.099,.46,bagZ,.012,.47,.408);
  brass.add(new THREE.TorusGeometry(.096,.008,5,18,Math.PI).rotateY(Math.PI/2),0xead6af,x+side*.09,.681,bagZ);
 }
 for(const side of [-1,1]){
  inscription(join,'Thread & Sole',x+side*.106,.458,bagZ,.025,{yaw:side*Math.PI/2});
  inscription(join,'Maple Street',x+side*.106,.422,bagZ,.009,{yaw:side*Math.PI/2});
 }
 sneakers(soft,47.19,.232,31.831,-1.334);
 // The woven oval sits above both flooring variants.
 soft.add(new THREE.CylinderGeometry(1.02,1.023,.015,56).scale(1,1,1.42),0xddc6a4,47.29,.22,31.02);
 for(let i=0;i<9;i++)soft.add(new THREE.TorusGeometry(1.002-i*.027,.007,4,64).rotateX(Math.PI/2).scale(1,1,1.42),i%2?0xc5a983:0xeed7b7,47.29,.23,31.02);
 for(const [xmin,xmax,zmin,zmax,h] of [[46.85,48.63,27.32,30.18,3.42],[46.92,47.72,29.96,31.58,.85],[47.81,48.34,32.66,33.19,2.98]]){
  const b={minX:xmin,maxX:xmax,minZ:zmin,maxZ:zmax};
  obstacles.push(b);group.userData.architectureBoxes.push({...b,minY:.21,maxY:h});
 }
 for(const batch of [cloth,soft,join,brass,lamps]){
  const m=batch.finish();m.userData.cameraIgnore=true;
  if(batch===cloth||batch===soft)m.userData.textile=true;
  if(batch===cloth){
   m.material.dispose();
   m.material=new THREE.MeshPhysicalMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.93,sheen:.85,sheenColor:0xa08553});
  }
  if(batch===brass){m.material.metalness=.48;m.material.roughness=.26;}
  if(batch===lamps){m.material.dispose();m.material=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});m.castShadow=false;}
  group.add(m);
 }
}

// A bent midrib gives each leaf two lit faces. Use the same small cut for
// the taller olive and the shorter trailing vines above the cabinets.
function greenery(){
 const leaves=display('Olive tree and trailing vines');
 const leaf=new THREE.BufferGeometry();
 leaf.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.023,.057,0,0,.115,-.016,.023,.057,0,0,.054,.014],3));
 leaf.setIndex([4,0,3,4,3,2,4,2,1,4,1,0]);leaf.computeVertexNormals();
 const greens=[0x354420,0x737940,0x466337,0x536a38,0x253c23];
 function sprig(curve,r,n,seed,droop=false){
  const path=new THREE.CatmullRomCurve3(curve);
  leaves.add(new THREE.TubeGeometry(path,6,r,5),droop?0x494427:0x74533b,0,0,0);
  for(let j=0;j<n;j++){
   const q=path.getPoint(.27+.73*j/n),a=seed+j*2.4;
   const scale=(droop?1.45:1)+.25*Math.sin(j*6.84+seed);
   leaves.add(leaf.clone().scale(scale,scale,scale).rotateY(2.7*a).rotateZ(droop?2.45:.54+.89*Math.cos(j)).rotateY(a),greens[j%5],q.x,q.y,q.z);
  }
 }
 const x=48.075,y=.212,z=32.927;
 leaves.add(new THREE.LatheGeometry([[.003,0],[.147,0],[.214,.082],[.252,.3],[.204,.464],[.158,.501],[.161,.534],[.137,.534],[.134,.434]]
  .map(v=>new THREE.Vector2(...v)),28),0xb99e7a,x,y,z);
 leaves.rod(0x3d281c,x,y+.456,z,.152,.021);
 const trunk=new THREE.CatmullRomCurve3([[0,.42,0],[-.05,.81,.012],[.03,1.26,.041],[-.03,2.02,.012]].map(v=>new THREE.Vector3(...v)));
 leaves.add(new THREE.TubeGeometry(trunk,12,.029,7),0x67412a,x,y,z);
 for(let i=0;i<28;i++){
  const a=2.4*i,l=.22+.194*Math.abs(Math.sin(i*17)),v=.88+i*.037;
  const pt=(f,h)=>new THREE.Vector3(x+l*Math.sin(a)*f,y+v+h,z+l*Math.cos(a)*f);
  sprig([pt(0,0),pt(.43,.19),pt(.91,.52),pt(1,.65+.23*Math.sin(a))],.008,19,a);
 }
 for(const side of [-1,1])for(const bay of [24.7,35.7]){
  for(let i=0;i<10;i++){
   const z=bay+(i<5?-1:1)*(1.13+i%5*.185),x=42+side*6.32;
   const pt=(u,h,v)=>new THREE.Vector3(x-u*side,h,z+v);
   sprig([pt(-.09,3.79,0),pt(.11,3.74,.024),pt(.18,3.46,.047),pt(.16,3.29+.18*Math.cos(i*1.74),.15)],.007,12,i,true);
  }
 }
 const m=leaves.finish();m.material.side=THREE.DoubleSide;m.userData.cameraIgnore=true;return m;
}
