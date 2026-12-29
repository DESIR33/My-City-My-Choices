import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {gownMotion} from './gown-motion.js';
import {gownTrim} from './gown-trim.js';
import {gownFabric} from './gown-fabric.js';

const {sin,cos,pow,PI,abs,max,min}=Math,TAU=2*PI;
const {smoothstep:fade,lerp}=THREE.MathUtils;
const V=(...args)=>new THREE.Vector3(...args);
const angle=u=>TAU*(u-.5);
const back=a=>pow((1-cos(a))*.5,2);

// Panels are cut in metres below or above the first spine joint. UVs are
// independent of the pose. Keep the seam at the back for the embroidery.
function panel(columns,rows,sample){
 const g=new THREE.PlaneGeometry(1,1,columns,rows);
 const {position,uv}=g.attributes;
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
  const k=j*(columns+1)+i,u=i/columns,v=j/rows;
  position.setXYZ(k,...sample(u,v));uv.setXY(k,u,v);
 }
 g.computeVertexNormals();return g;
}

// Estimate light lost inside a fold from the slopes on either side.
// Bake once on the cut, sharing the factor with the moving material.
// A flat panel stays at 1. The valleys under overlapping folds darken.
function creaseLighting(g){
 const {position:p,normal:n}=g.attributes;
 const light=new Float32Array(p.count).fill(1);
 const columns=g.parameters?.widthSegments;
 if(columns){
  const stride=columns+1,q=V(),axis=V(),delta=V();
  const slope=i=>delta.fromBufferAttribute(p,i).sub(q).normalize().dot(axis);
  for(let i=0;i<p.count;i++){
   const col=i%stride;
   q.fromBufferAttribute(p,i);axis.fromBufferAttribute(n,i);
   const across=col>1&&col<columns-1?slope(i+2)+slope(i-2):0;
   const down=i>=stride&&i+stride<p.count?slope(i+stride)+slope(i-stride):0;
   light[i]=1-min(.61,.48*max(0,across)+.42*max(0,down));
  }
 }
 g.setAttribute('crevice',new THREE.BufferAttribute(light,1));
}

function bodice(style,u,t){
  const a=angle(u),s=sin(a),c=cos(a);
  let neck=.21+.022*c,waist=-.009;
  if(style==='emerald'){
   neck+=.048*s;waist-=.104*max(0,1-abs(a)/1.19);
  }else if(style==='ruby'){
   neck+=.023*sin(abs(s)*5)-.029*pow(max(0,c),14)+.0025*cos(36*a);
  }else if(style==='gold')neck=.323;
  else if(style==='ice')neck=.201+.041*abs(s)+.004*cos(a*20);
  else if(style==='amethyst')neck-=s*.029+.026*max(0,c)**3;
  const y=lerp(neck,waist,t),h=fade(y,-.015,.175);
  const bias=y*188+s*5+sin(2*a+5*y)+3*cos(a*2+y*11);
  let gather=.0017*cos(a*12)*sin(t*PI);
  if(style==='amethyst')gather=.005*sin(bias)+.002*cos(2*bias);
  if(style==='gold')gather=.003*cos(a*46+.12*sin(a*6));
  if(style==='emerald')gather=.00085*cos(14*a)*sin(PI*t);
  if(style==='ruby')gather+=.003*sin(6*s-y*98)*sin(PI*t);
  const halter=style==='gold'?fade(y,.18,.34):0;
  const point=style==='emerald'?max(0,-y)/.113:0;
  const width=lerp(.111+.028*h-.005*sin(PI*h),.055,halter)+gather+.112*point;
  const depth=lerp(.094-.008*h,.061,halter)+gather+.077*point;
  return [width*s,y,depth*c+.005+.03*h];
}

// The six cuts have different sweep, train, pleat count and flare point.
function sweep(style,a,t){
 const rear=back(a),s=sin(a),c=cos(a);
 let width,depth,train,pleat,amplitude;
 if(style==='emerald'){
  width=.116+.488*pow(t,.89);depth=.092+.401*pow(t,.95);train=.54;
  pleat=12;amplitude=.071;
 }else if(style==='ice'){
  width=.117+.449*pow(t,.88);depth=.094+.411*t;train=.43;
  pleat=22;amplitude=.046;
 }else if(style==='ruby'){
  width=.117+.053*sin(PI*min(t*1.85,1))+.265*pow(fade(t,.51,1),1.45);
  depth=.094+.042*fade(t,0,.21)+.264*pow(fade(t,.53,1),1.7);
  train=.49;pleat=10;amplitude=.043;
 }else if(style==='gold'){
  width=.118+.043*fade(t,0,.19)+.098*pow(t,6);
  depth=.096+.049*fade(t,0,.19)+.119*pow(t,5);
  train=.23;pleat=18;amplitude=.024;
 }else if(style==='amethyst'){
  width=.116+.323*pow(t,.93);depth=.093+.325*t;train=.52;
  pleat=15;amplitude=.044;
 }else{
  width=.116+.083*fade(t,0,.36)+.129*pow(t,3);
  depth=.094+.245*t;train=.37;pleat=13;amplitude=.025;
 }
 const bias=style==='gold'?4.8*max(0,1-t*1.7)*sin(a+.23):0;
 const phi=pleat*a+.56*sin(3*a+2.4*t)+.22*sin(a*5-t*4)+bias;
 // Pleats open just below the waist. Bias wrinkles widen and change
 // direction near the ground as the train pools behind the wearer.
 const crest=style==='emerald'?(.8*cos(phi)-.22*cos(phi*2)):.78*cos(phi)-.21*cos(phi*2);
 const ripple=.19*sin(phi*2+3*t)+.11*cos(phi*3-6*t);
 const fold=amplitude*((crest+.31*sin(7*a+4*t))*pow(t,.78)+ripple*t
   +.28*sin(4*a+27*t)*t**4+.17*cos(17*a)*sin(PI*t));
 const long=train*pow(t,6)*rear;
 const pool=fade(t,.85,1)*(.02+.026*cos(5*a)+.018*sin(phi*1.4));
 return [(width+fold+.58*long+pool)*s,-.83*t+.004*t*sin(phi),(depth+fold+pool)*c-long];
}

function train(style){
 return [panel(144,30,(u,t)=>{
  const a=angle(u);
  const basque=style==='emerald'?.117*max(0,1-abs(a)/1.19):0;
  return sweep(style,a,lerp(basque,1,t));
 })];
}

// Asymmetric open-front skirts cut on the bias. The silk rolls around
// the free edge and casts a shadow on the more fitted layer underneath.
function drape(style,side,u,v){
  const bow=style==='black';
  const edge=(bow?.64:-.67)*(1-v)+side*.29*v;
  const a=lerp(edge,side*PI,u),s=sin(a),c=cos(a);
  const free=(1-u)**6;
  const t=v*(1-(bow?.26:.18)*free*(side===1?.82:1))+.03*free*sin(v*TAU);
  const r=(bow?.262:.094)*pow(v,.85)+.068*v*cos(a*8+v*3)+.022*v*sin(15*a-5*v)
    +(.038*sin(18*v)+.024*cos(u*71))*v*free+.008;
  const [x,y,z]=sweep(style,a,t);
  return [x+s*r,y-.008*(1-v),z+c*r];
}

function overskirt(style){
 return [-1,1].map(side=>panel(96,36,(u,v)=>drape(style,side,u,v)));
}

function flounces(){
 const layers=[];
 for(let k=0;k<5;k++)layers.push(panel(156,12,(u,v)=>{
  const a=angle(u),wave=7*a+k*2.35+v*.82;
  const curl=.57*sin(wave)+.24*sin(wave*2+1)+.19*cos(11*a-.8*k+v*3);
  const t=.48+.083*k+.191*v+.043*cos(a*2+.7*k)+.031*sin(3*a+k);
  const [x,y,z]=sweep('ruby',a,min(1,t));
  const r=.009+(.073+.065*curl)*sin(v*1.97)+.025*v*sin(14*a+v*3+k);
  const rot=.046*v*cos(wave);
  return [x+sin(a+rot)*r,max(-.829,y+.109*v*curl),z+cos(a+rot)*r];
 }));
 return layers;
}

function shoulderFold(){
 const band=panel(116,28,(u,t)=>{
  const a=angle(u);
  const fold=.009*sin(PI*t)-.004*cos(4*PI*t+sin(a*2)*t);
  return [(.174+fold+.025*t)*sin(a),.248+.047*sin(a)-(.083-.023*sin(a))*t,(.112+fold)*cos(a)+.027];
 });
 const fan=panel(84,18,(u,t)=>{
  const a=lerp(-.54,1.91,u),r=t*(.115+.069*sin(u*PI)+.003*cos(12*PI*u));
  return [.084+r*sin(a),.226+r*cos(a),.132-.079*t+.024*t*cos(u*10*PI)];
 });
 return [band,fan];
}

function sashBow(){
 const pieces=[panel(32,18,(u,v)=>{
  const a=angle(u),r=.032+.005*sin(5*PI*v);
  return [.087+r*sin(a)-.016*v,.021-.065*v,.143+r*cos(a)];
 })];
 for(const side of [-1,1]){
  pieces.push(panel(36,14,(u,v)=>{
   const t=sin(u*PI),w=(v-.5)*(.039+.156*pow(t,.73));
   return [.08+side*(.19*t-.27*w-.047*t*(2*v-1)**2),-.016+side*(.061*t)+w,.151+.052*sin(TAU*u)+.014*cos(4*PI*v)*t+.02*t*t];
  }));
  pieces.push(panel(12,26,(u,t)=>{
   const w=(u-.5)*(.048+.121*t);
   const a=.61+side*(t*.43+w*5)+.076*sin(6*t);
   const v=.056+t*(side===1?.51:.4)-w*side;
   const [x,y,z]=sweep('black',a,v);
   const lift=.061+.151*t+.026*sin(u*PI*2)+.019*sin(t*10);
   return [x+lift*sin(a),y,z+lift*cos(a)];
  }));
 }
 return pieces;
}

function orchids(){
 const petals=[],hearts=[];
 // Pin the lower blossoms to the rolling edge of the chiffon. Both
 // layers use the same pattern coordinates when the train opens.
 const blossoms=[[-.163,.279,.052,.078],[-.126,.244,.109,.053],[-.073,.222,.13,.038],
  [-.024,.181,.135,.029],[.012,.141,.124,.022],[.049,.096,.116,.023],[.065,.052,.106,.016],
  [-.073,-.023,.127,.062]];
 for(const [u,v,r] of [[.012,.09,.038],[.045,.17,.025],[.016,.25,.02],[.038,.31,.016],
  [.004,.38,.023],[.01,.46,.027],[.041,.525,.021],[.009,.595,.014]]){
  const [x,y,z]=drape('amethyst',1,u,v);
  blossoms.push([x,y,z+.006,r]);
 }
 for(const [x,y,z,r] of blossoms){
  for(let i=0;i<9;i++){
   const a=i<5?i*TAU/5+6*x:i*PI/2+4*x,scale=i<5?1:.59;
   petals.push(panel(7,7,(u,v)=>{
    const w=(u-.5)*r*scale*.95*pow(sin(PI*v),.59)*(1+.09*cos(5*PI*v)),l=r*scale*(.06+v);
    return [x+cos(a)*l+sin(a)*w,y+sin(a)*l-cos(a)*w,z+r*(.16+.23*sin(PI*v)+.15*cos(PI*2*u)+.053*i)];
   }));
  }
  hearts.push(new THREE.SphereGeometry(r*.168,8,6).translate(x,y,z+.68*r));
 }
 return {petals,hearts};
}

function cape(){
 return [-1,1].map(side=>panel(28,28,(u,t)=>{
  const q=u-.5,ripple=sin(24*u+5*t)+.36*cos(41*u-4*t);
  const width=.092+.509*t;
  const drift=.039*sin(7*t+side)*t+.021*t*ripple;
  return [side*(.071+.135*t+.24*t*t+q*width+drift),.307-1.134*t,
    -.027-.49*t-.258*pow(t,6)+(.014+.058*t)*ripple+q*.2*t];
 }));
}

function collar(style){
 const pieces=[];
 if(style==='gold'||style==='ice'||style==='amethyst'){
  const height=style==='gold'?.32:0;
  pieces.push(panel(80,5,(u,t)=>{
   const a=angle(u),r=height?.057:.121;
   return [(r+.002*sin(t*PI))*sin(a),height+.011-.021*t,(r-(height?0:.02))*cos(a)+(height?.033:.004)];
  }));
 }
 if(style==='ruby')for(const side of [-1,1])pieces.push(panel(6,32,(u,t)=>{
  const a=lerp(-.49,PI+.59,t);
  return [side*(.082+.012*(u-.5)),.214+.108*sin(a),.079*cos(a)+.036];
 }));
 return pieces;
}

// Merge each material's pieces once. Keep an immutable cut for animation
// so no changes accumulate over a long walk or repeated camera rotations.
export function makeGown(item){
 const root=new THREE.Group(),panels=[];
 root.name=item.name;
 const style=item.gown;
 function sew(name,parts,mat,moving=false){
  if(!parts.length)return;
  if(mat.userData.woven)parts.forEach(creaseLighting);
  const g=parts.length===1?parts[0]:mergeGeometries(parts);
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!mat.transparent;
  root.add(mesh);
  if(moving){
   const p=g.attributes.position;p.setUsage(THREE.DynamicDrawUsage);
   const free=mat.transparent||name==='Draped overskirt'||name==='Velvet flounces';
   const geometry=free||name==='Skirt and train'||name==='Satin bow'?g:null;
   if(geometry)g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
   panels.push({p,cut:p.array.slice(),free,geometry});
  }
 }
 const bust=(u,v)=>bodice(style,u,v);
 sew('Bodice',[panel(144,32,bust)],gownFabric(item,'bodice'));
 sew('Skirt and train',train(style),gownFabric(item),true);
 const binding=collar(style);
 if(binding.length)sew('Binding',binding,new THREE.MeshStandardMaterial({color:item.trim,side:THREE.DoubleSide,roughness:.32,metalness:.34}));
 if(style==='emerald')sew('Fan shoulder',shoulderFold(),gownFabric(item,'fold',0x02422e));
 if(style==='ruby')sew('Velvet flounces',flounces(),gownFabric(item,'flounce',0x730620),true);
 if(style==='black'||style==='amethyst')sew('Draped overskirt',overskirt(style),gownFabric(item,'drape',style==='black'?0x17151d:0x693a67),true);
 if(style==='ruby')sew('Organza edges',[0,1,2].map(k=>panel(104,7,(u,t)=>{
  const a=angle(u),v=.561+k*.123+.14*t+.039*sin(6*a+k),r=.014+t*(.072+.043*cos(8*a+k));
  const [x,y,z]=sweep('ruby',a,v);
  return [x+r*sin(a),y,z+r*cos(a)];
 })),gownFabric(item,'ruffle',0xc2152b,.28),true);
 if(style==='black')sew('Satin bow',sashBow(),gownFabric(item,'sash',0x17151d),true);
 if(style==='gold')sew('Chiffon cape',cape(),gownFabric(item,'cape',0xe6c28e,.61),true);
 if(style==='ice'||style==='amethyst')sew('Tulle veil',[panel(136,22,(u,t)=>{
  const a=angle(u),[x,y,z]=sweep(style,a,t),extra=.012+.038*t*(1+.5*sin(27*a+.72*t));
  return [x+extra*sin(a),y,z+extra*cos(a)];
 })],gownFabric(item,'veil',item.trim,style==='ice'?.27:.19),true);
 if(style==='amethyst'){
  const {petals,hearts}=orchids();
  sew('Orchid petals',petals,gownFabric(item,'flowers',0xb16d9d),true);
  sew('Orchid centres',hearts,new THREE.MeshStandardMaterial({color:0x67274d}),true);
 }
 const trim=gownTrim(style,bust,(a,t)=>sweep(style,a,t));
 sew('Hand-set trim',[trim],new THREE.MeshStandardMaterial({
  vertexColors:true,metalness:.46,roughness:.23,side:THREE.DoubleSide
 }),true);
 return {root,panels,style};
}

// The scans have cuffs and sleeve seams sculpted into the skinned body.
// Relax the raised edges in bind space, welding across UV seams for this
// pass only. Preserve weights, hands, neck and the original outfit mesh.
const linings=new WeakMap();
function smoothSleeves(source){
 if(linings.has(source))return linings.get(source);
 const g=source.clone(),p=g.attributes.position,ix=g.index.array;
 // The trousers under a floor-length gown would otherwise poke through
 // a narrow skirt on long strides. Keep the ankles and footwear intact.
 const visible=[];
 const covered=i=>p.getZ(i)<.274&&p.getZ(i)>-.74&&abs(p.getX(i))<.4;
 for(let i=0;i<ix.length;i+=3){
  if(!covered(ix[i])||!covered(ix[i+1])||!covered(ix[i+2]))visible.push(ix[i],ix[i+1],ix[i+2]);
 }
 g.setIndex(visible);
 const vertices=new Map(),keys=[];
 for(let i=0;i<p.count;i++){
  const point=V().fromBufferAttribute(p,i),key=point.toArray().map(x=>Math.round(x*1e5)).join(',');
  if(!vertices.has(key)){
   const x=abs(point.x),z=point.z;
   const weight=fade(z,.13,.29)*(1-fade(x,.532,.58))*(1-fade(z,.56,.68)*(1-fade(x,.09,.17)));
   vertices.set(key,{point,next:V(),normal:V(),weight,neighbors:new Set()});
  }
  keys.push(vertices.get(key));
 }
 for(let k=0;k<ix.length;k+=3)for(let j=0;j<3;j++){
  const a=keys[ix[k+j]],b=keys[ix[k+(j+1)%3]];
  a.neighbors.add(b);b.neighbors.add(a);
 }
 const moving=[...vertices.values()].filter(v=>v.weight&&v.neighbors.size);
 for(let pass=0;pass<12;pass++){
  for(const {point,next,weight,neighbors} of moving){
   next.setScalar(0);
   for(const v of neighbors)next.add(v.point);
   next.divideScalar(neighbors.size).lerp(point,1-weight*.55);
  }
  for(const v of moving)v.point.copy(v.next);
 }
 for(const {point} of moving){
  const torso=(1-fade(abs(point.x),.085,.18))*(1-fade(point.z,.48,.64))*fade(point.z,-.13,.14);
  point.y*=1-.32*torso;point.x*=1-.23*torso;
 }
 keys.forEach(({point},i)=>p.setXYZ(i,point.x,point.y,point.z));
 g.computeVertexNormals();
 const normals=g.attributes.normal,tmp=V();
 keys.forEach(({normal},i)=>normal.add(tmp.fromBufferAttribute(normals,i)));
 keys.forEach(({normal,weight},i)=>{if(weight)normals.setXYZ(i,...normal.normalize().toArray());});
 linings.set(source,g);return g;
}

// Scale the common pattern to each Rocketbox rig. Work in actor space
// throughout, including while the fitting room borrows the live avatar.
export function gownFitter(actor,data,prefix,body){
 const original=body.geometry;
 const joint=name=>data.source.getObjectByName(prefix+'_'+name);
 const bones=['Spine','L_UpperArm','R_UpperArm','L_Calf','R_Calf'].map(joint);
 const points=bones.map(()=>V()),inverse=new THREE.Matrix4(),frame=new THREE.Matrix4();
 const right=V(),up=V(),front=V();
 const size=data.height/1.4,cache=new Map();
 let active;
 const motion=gownMotion(actor,data,joint,size);
 function select(item){
  motion.release();
  if(active?.style!==item?.gown)motion.reset();
  if(active)data.detailRoot.remove(active.root);
  active=null;
  if(!item?.gown){if(!data.dressLayers)body.geometry=original;return;}
  body.geometry=smoothSleeves(data.dressLayers?body.geometry:original);
  if(!cache.has(item.id))cache.set(item.id,makeGown(item));
  active=cache.get(item.id);
  data.detailRoot.add(active.root);
  update(0);
 }
 function update(dt,gesture){
  if(!active)return;
  const {root}=active;
  inverse.copy(actor.matrixWorld).invert();
  bones.forEach((bone,i)=>points[i].setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse));
  const [waist,left,r,kneeL,kneeR]=points;
  right.subVectors(left,r).normalize();
  up.addVectors(left,r).multiplyScalar(.5).sub(waist);
  const height=up.length();
  front.crossVectors(right,up).normalize();up.crossVectors(front,right).normalize();
  frame.makeBasis(right,up,front);root.quaternion.setFromRotationMatrix(frame);
  root.position.copy(waist).addScaledVector(front,data.model==='child'||data.model==='mom'?-.019*size:0);
  const width=left.distanceTo(r)/.25;
  root.scale.set(width,height/.27,max(size,width*.94));
  motion.update(active,dt,gesture,waist,kneeL,kneeR);
 }
 return {select,update,release:motion.release};
}
