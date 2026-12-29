import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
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

function bodice(style){
 return panel(96,24,(u,t)=>{
  const a=angle(u),s=sin(a),c=cos(a);
  let neck=.21+.022*c,waist=-.009;
  if(style==='emerald'){
   neck+=.064*s;waist-=.098*pow(max(0,c),7);
  }else if(style==='ruby'){
   neck+=.015*sin(abs(s)*5)-.022*pow(max(0,c),14);
  }else if(style==='gold')neck=.323;
  else if(style==='ice')neck=.236+.048*abs(s);
  else if(style==='amethyst')neck-=s*.036;
  const y=lerp(neck,waist,t),h=fade(y,-.015,.175);
  const gather=style==='amethyst'?.006*sin(y*154+s*4.):style==='gold'?.0028*cos(a*47):0;
  const halter=style==='gold'?fade(y,.19,.326):0;
  const point=style==='emerald'?max(0,-y)/.107:0;
  const width=lerp(.127+.019*h,.061,halter)+gather+.138*point;
  const depth=lerp(.103-.015*h,.072,halter)+gather+.096*point;
  return [width*s,y,depth*c+.005+.03*h];
 });
}

// The six cuts have different sweep, train, pleat count and flare point.
function sweep(style,a,t){
 const rear=back(a),s=sin(a),c=cos(a);
 let width,depth,train,pleat,amplitude;
 if(style==='emerald'){
  width=.134+.444*pow(t,.7);depth=.103+.385*pow(t,.82);train=.48;
  pleat=12;amplitude=.066;
 }else if(style==='ice'){
  width=.134+.438*pow(t,.74);depth=.104+.41*t;train=.35;
  pleat=23;amplitude=.027;
 }else if(style==='ruby'){
  width=.139+.04*sin(PI*min(t*1.8,1))+.286*pow(fade(t,.49,1),1.6);
  depth=.103+.036*fade(t,0,.19)+.264*pow(fade(t,.51,1),1.7);
  train=.49;pleat=10;amplitude=.043;
 }else if(style==='gold'){
  width=.137+.046*fade(t,0,.21)+.092*pow(t,5);
  depth=.11+.041*fade(t,0,.23)+.103*pow(t,4);
  train=.23;pleat=17;amplitude=.017;
 }else if(style==='amethyst'){
  width=.132+.334*pow(t,.95);depth=.107+.326*t;train=.42;
  pleat=15;amplitude=.044;
 }else{
  width=.136+.072*fade(t,0,.36)+.167*pow(t,3);
  depth=.107+.245*t;train=.37;pleat=13;amplitude=.025;
 }
 const phi=pleat*a+.56*sin(3*a+2.4*t)+.22*sin(a*5-t*4);
 const fold=amplitude*(.71*cos(phi)+.25*cos(phi*2)+.27*sin(7*a+4*t))*t;
 const long=train*pow(t,5)*rear;
 return [(width+fold+.47*long)*s,-.83*t+.006*t*sin(phi),(depth+fold)*c-long];
}

function train(style){
 const layers=[panel(144,30,(u,t)=>{
  const a=angle(u);
  const basque=style==='emerald'?.108*pow(max(0,cos(a)),7):0;
  return sweep(style,a,lerp(basque,1,t));
 })];
 if(style==='ruby'){
  // Alternating bias-cut circular flounces, overlapping at the knee.
  for(let k=0;k<4;k++)layers.push(panel(112,9,(u,v)=>{
   const a=angle(u),s=sin(a),c=cos(a),ripple=sin(a*8+k*2.03);
   const t=lerp(.45+.121*k,.653+.111*k,v)+.033*sin(4*a+1.4*k)+.022*ripple*v;
   const [x,y,z]=sweep(style,a,min(1,t));
   const r=.014+v*v*(.055+.039*ripple)+.02*sin(14*a+v*3+k)*v;
   return [x+s*r,max(-.828,y+.057*v*ripple),z+c*r];
  }));
 }
 if(style==='black'||style==='amethyst'){
  // An open front reveals the narrow underskirt. The two folded wings
  // descend at different angles from the knot or orchid at the hip.
  const bow=style==='black';
  for(const side of [-1,1])layers.push(panel(72,22,(u,v)=>{
   const start=(bow?.51:-.6)*(1-v)+side*(bow?.37:.13)*v;
   const a=lerp(start,side*PI,u),s=sin(a),c=cos(a);
   const t=v*(1-.23*(1-u)**6*(side===1?.71:1))+.041*(1-u)*sin(v*TAU);
   const r=(bow?.195:.064)*pow(v,.94)+.043*v*cos(a*9+2*v)+.045*sin(16*v)*v*(1-u)**5;
   const [x,y,z]=sweep(style,a,t);
   return [x+s*r,y-.016*(1-v),z+c*r];
  }));
 }
 return layers;
}

function shoulderFold(){
 const band=panel(92,20,(u,t)=>{
  const a=angle(u);
  const fold=.007*sin(PI*t)+.004*sin(3*PI*t);
  return [(.192+fold)*sin(a),.249+.064*sin(a)-.075*t,(.1+fold)*cos(a)+.028];
 });
 const fan=panel(54,12,(u,t)=>{
  const a=lerp(-.36,1.53,u),r=t*(.154+.028*sin(u*PI));
  return [.088+r*sin(a),.225+r*cos(a),.11-.052*t+.03*t*cos(u*10*PI)];
 });
 return [band,fan];
}

function sashBow(){
 const pieces=[new THREE.SphereGeometry(.039,18,12).scale(1,1.13,.83).translate(.102,-.035,.13)];
 for(const side of [-1,1]){
  pieces.push(panel(36,14,(u,v)=>{
   const t=sin(u*PI),w=(v-.5)*(.032+.154*t);
   return [.102+side*(.178*t-.3*w),-.035+side*(.064*t)+w,.134+.042*sin(TAU*u)+.007*cos(3*PI*v)*t];
  }));
  pieces.push(panel(12,26,(u,t)=>{
   const w=(u-.5)*(.041+.084*t);
   return [.1+side*.15*t+w,-.052-t*(side===1?.4:.26)+w*side,.135+.172*t+.025*sin(u*PI*2)*t+.016*sin(t*10)];
  }));
 }
 return pieces;
}

function orchids(){
 const petals=[],hearts=[];
 // A five-petal orchid with curved, cupped lobes and a central lip.
 for(const [x,y,z,r] of [[-.163,.279,.052,.078],[-.126,.244,.109,.053],[-.073,.222,.13,.038],
  [-.024,.181,.135,.029],[.012,.141,.124,.022],[.049,.096,.103,.023],[.065,.052,.1,.016],
  [-.073,-.023,.127,.062],[-.108,-.087,.129,.038],[-.099,-.159,.167,.025],[-.143,-.23,.183,.019],[-.154,-.314,.216,.016]]){
  for(let i=0;i<5;i++){
   const a=i*TAU/5+6*x;
   petals.push(panel(7,7,(u,v)=>{
    const w=(u-.5)*r*.92*pow(sin(PI*v),.61),l=r*(.06+v);
    return [x+cos(a)*l+sin(a)*w,y+sin(a)*l-cos(a)*w,z+r*(.16+.23*sin(PI*v)+.15*cos(PI*2*u)+.04*i)];
   }));
  }
  hearts.push(new THREE.SphereGeometry(r*.168,8,6).translate(x,y,z+.43*r));
 }
 return {petals,hearts};
}

function cape(){
 return [-1,1].map(side=>panel(28,28,(u,t)=>{
  const q=u-.5;
  return [side*(.071+.27*t+.11*t*t+q*(.045+.31*t)),.307-1.134*t,
    -.018-.365*t-.29*pow(t,6)+(.017+.066*t)*sin(24*u+3*t)+q*.2*t];
 }));
}

function collar(style){
 const pieces=[];
 if(style==='gold'||style==='ice'||style==='amethyst'){
  const height=style==='gold'?.32:0;
  pieces.push(panel(80,5,(u,t)=>{
   const a=angle(u),r=height?.066:.136;
   return [(r+.002*sin(t*PI))*sin(a),height+.013-.028*t,(r-(height?0:.028))*cos(a)+.003];
  }));
 }
 if(style==='gold')for(let k=0;k<3;k++)pieces.push(panel(144,3,(u,v)=>{
  const a=angle(u),zig=abs(sin(6*a)),y=.039+.019*k-.038*zig+.006*v;
  return [(.137+.008*k)*sin(a),y,(.108-.002*k)*cos(a)+.01];
 }));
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
  const g=parts.length===1?parts[0]:mergeGeometries(parts);
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!mat.transparent;
  root.add(mesh);
  if(moving){
   const p=g.attributes.position;p.setUsage(THREE.DynamicDrawUsage);
   panels.push({p,cut:p.array.slice()});
  }
 }
 sew('Bodice',[bodice(style)],gownFabric(item,'bodice'));
 sew('Skirt and train',train(style),gownFabric(item),true);
 const binding=collar(style);
 if(binding.length)sew('Binding',binding,new THREE.MeshStandardMaterial({color:item.trim,side:THREE.DoubleSide,roughness:.32,metalness:.34}));
 if(style==='emerald')sew('Fan shoulder',shoulderFold(),gownFabric(item,'fold',0x056644));
 if(style==='ruby')sew('Organza edges',[0,1,2].map(k=>panel(104,7,(u,t)=>{
  const a=angle(u),v=.58+k*.133+.123*t+.036*sin(6*a+k),r=.023+t*(.117+.064*cos(8*a+k));
  const [x,y,z]=sweep('ruby',a,v);
  return [x+r*sin(a),y,z+r*cos(a)];
 })),gownFabric(item,'ruffle',0x910822,.41),true);
 if(style==='black')sew('Satin bow',sashBow(),gownFabric(item,'sash',0x17151d),true);
 if(style==='gold')sew('Chiffon cape',cape(),gownFabric(item,'cape',0xf4cb8b,.59),true);
 if(style==='ice'||style==='amethyst')sew('Tulle veil',[panel(136,22,(u,t)=>{
  const a=angle(u),[x,y,z]=sweep(style,a,t),extra=.012+.038*t*(1+.5*sin(27*a+.72*t));
  return [x+extra*sin(a),y,z+extra*cos(a)];
 })],gownFabric(item,'veil',item.trim,style==='ice'?.27:.19),true);
 if(style==='amethyst'){
  const {petals,hearts}=orchids();
  sew('Orchid petals',petals,gownFabric(item,'flowers',0xb372df),true);
  sew('Orchid centres',hearts,new THREE.MeshStandardMaterial({color:0xf5b269}),true);
 }
 return {root,panels};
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
 const covered=i=>p.getZ(i)<.155&&p.getZ(i)>-.74&&abs(p.getX(i))<.4;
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
  point.y*=1-.28*torso;point.x*=1-.16*torso;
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
 const right=V(),up=V(),front=V(),target=V(),turn=new THREE.Quaternion();
 const size=data.height/1.4,cache=new Map();
 let active,spread,column;
 const arms=bones.slice(1,3).map(bone=>({bone,original:new THREE.Quaternion()}));
 let adjusted=false;
 function release(){
  if(adjusted)for(const arm of arms)arm.bone.quaternion.copy(arm.original);
  adjusted=false;
 }
 function select(item){
  if(active)data.detailRoot.remove(active.root);
  active=null;
  if(!item?.gown){if(!data.dressLayers)body.geometry=original;release();return;}
  body.geometry=smoothSleeves(data.dressLayers?body.geometry:original);
  if(!cache.has(item.id))cache.set(item.id,makeGown(item));
  active=cache.get(item.id);
  column=item.gown==='gold';
  spread=({emerald:.39,ice:.39,amethyst:.26,black:.247})[item.gown]??.19;
  data.detailRoot.add(active.root);
  fit();
 }
 function fit(){
  if(!active)return;
  const {root,panels}=active;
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
  const moving=data.uniforms.clothMotion?.value;
  const phase=moving?.x??data.phase*3,speed=moving?.y??min(data.speed/4,1);
  const swing=abs(kneeL.z-kneeR.z),seated=data.seated||data.riding;
  // A long step can push the leading shoe through the narrow gold column.
  // Let the lower front of that skirt travel with the furthest ankle.
  let lead=0;
  if(column&&!seated)for(const {bone} of data.contacts){
   const foot=target.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse);
   lead=max(lead,foot.z-root.position.z+.03*size-swing*.5);
  }
  const sway=sin(.5*phase)*(.004+.045*speed);
  const drop=data.resting?.83*size:root.position.y-.009;
  const tilt=turn.copy(root.quaternion).invert();
  for(const {p,cut} of panels){
   const a=p.array;
   for(let i=0;i<a.length;i+=3){
    const x=cut[i],y=cut[i+1],z=cut[i+2],t=max(0,-y/.83);
    if(t===0)continue;
    const follow=fade(t,.02,.6);
    const flutter=sin(12*x+phase+z*4)*t*t*(.002+.018*speed);
    const side=fade(z,-.17,.17)*2-1;
    let reach=z*size+side*swing*.54*follow;
    if(lead)reach+=lead*fade(t,.55,.85)*fade(z,0,.12);
    if(seated)reach=z*.58*size+min(.36*size,kneeL.z-waist.z)*follow;
    if(data.resting){
     a[i]=x*.62;a[i+1]=y;a[i+2]=z*.46;
     continue;
    }
    target.set(x*size*(seated?.69:1)+sway*t*t,max(-drop,-drop*t+flutter),reach).applyQuaternion(tilt).divide(root.scale);
    a[i]=lerp(x,target.x,follow);a[i+1]=lerp(y,target.y,follow);a[i+2]=lerp(z,target.z,follow);
   }
   p.needsUpdate=true;
  }
 }
 function update(gesture){
  if(!active)return;
  // Leave the hands free for interactions and give the skirt extra room
  // at rest. Restore the underlying clip before the next mixer step.
  const time=gesture?.time??2;
  const adjusting=fade(time,0,.4)*(1-fade(time,.59,1.05));
  if(!data.seated&&!data.resting&&!data.riding&&(!data.activity||data.activity.type==='idle')){
   for(const [i,{bone,original}] of arms.entries()){
    original.copy(bone.quaternion);
    const axis=target.set(0,0,1).applyQuaternion(actor.getWorldQuaternion(turn))
     .applyQuaternion(bone.parent.getWorldQuaternion(turn).invert());
    bone.quaternion.premultiply(turn.setFromAxisAngle(axis,(i===0?1:-1)*spread*(1-adjusting)));
   }
   adjusted=true;actor.updateMatrixWorld(true);
  }
  fit();
 }
 return {select,update,release};
}
