import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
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
   neck+=.064*s;waist-=.098*pow(max(0,c),7);
  }else if(style==='ruby'){
   neck+=.023*sin(abs(s)*5)-.029*pow(max(0,c),14)+.0025*cos(36*a);
  }else if(style==='gold')neck=.323;
  else if(style==='ice')neck=.219+.05*abs(s)+.005*cos(a*22);
  else if(style==='amethyst')neck-=s*.036;
  const y=lerp(neck,waist,t),h=fade(y,-.015,.175);
  const bias=y*147+s*4+sin(2*a+7*y);
  let gather=.0017*cos(a*12)*sin(t*PI);
  if(style==='amethyst')gather=.005*sin(bias)+.002*cos(2*bias);
  if(style==='gold')gather=.003*cos(a*46+.12*sin(a*6));
  if(style==='emerald')gather+=.0035*cos(7*bias/9-6*s)*sin(PI*t);
  if(style==='ruby')gather+=.003*sin(6*s-y*98)*sin(PI*t);
  const halter=style==='gold'?fade(y,.19,.326):0;
  const point=style==='emerald'?max(0,-y)/.107:0;
  const width=lerp(.126+.019*h-.008*sin(PI*h),.061,halter)+gather+.138*point;
  const depth=lerp(.103-.015*h,.072,halter)+gather+.096*point;
  return [width*s,y,depth*c+.005+.03*h];
}

// The six cuts have different sweep, train, pleat count and flare point.
function sweep(style,a,t){
 const rear=back(a),s=sin(a),c=cos(a);
 let width,depth,train,pleat,amplitude;
 if(style==='emerald'){
  width=.134+.458*pow(t,.64);depth=.103+.394*pow(t,.76);train=.48;
  pleat=11;amplitude=.078;
 }else if(style==='ice'){
  width=.134+.438*pow(t,.74);depth=.104+.41*t;train=.35;
  pleat=22;amplitude=.046;
 }else if(style==='ruby'){
  width=.139+.04*sin(PI*min(t*1.8,1))+.245*pow(fade(t,.44,1),1.4);
  depth=.103+.036*fade(t,0,.19)+.264*pow(fade(t,.51,1),1.7);
  train=.49;pleat=10;amplitude=.043;
 }else if(style==='gold'){
  width=.137+.046*fade(t,0,.21)+.092*pow(t,5);
  depth=.11+.041*fade(t,0,.23)+.103*pow(t,4);
  train=.23;pleat=18;amplitude=.024;
 }else if(style==='amethyst'){
  width=.132+.314*pow(t,.81);depth=.107+.302*t;train=.42;
  pleat=15;amplitude=.044;
 }else{
  width=.136+.072*fade(t,0,.36)+.093*pow(t,3);
  depth=.107+.245*t;train=.37;pleat=13;amplitude=.025;
 }
 const phi=pleat*a+.56*sin(3*a+2.4*t)+.22*sin(a*5-t*4);
 // Pleats open just below the waist. Bias wrinkles widen and change
 // direction near the ground as the train pools behind the wearer.
 const crest=style==='emerald'?Math.tanh(1.65*cos(phi)):.78*cos(phi)-.21*cos(phi*2);
 const ripple=.19*sin(phi*2+3*t)+.11*cos(phi*3-6*t);
 const fold=amplitude*((crest+.31*sin(7*a+4*t))*pow(t,.78)+ripple*t
   +.28*sin(4*a+27*t)*t**4+.17*cos(17*a)*sin(PI*t));
 const long=train*pow(t,5)*rear;
 return [(width+fold+.47*long)*s,-.83*t+.006*t*sin(phi),(depth+fold)*c-long];
}

function train(style){
 return [panel(144,30,(u,t)=>{
  const a=angle(u);
  const basque=style==='emerald'?.108*pow(max(0,cos(a)),7):0;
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
  const t=.354+.109*k+.208*v+.049*cos(a*2+.7*k)+.028*sin(3*a+k);
  const [x,y,z]=sweep('ruby',a,min(1,t));
  const r=.009+(.078+.074*curl)*sin(v*1.97)+.025*v*sin(14*a+v*3+k);
  const rot=.046*v*cos(wave);
  return [x+sin(a+rot)*r,max(-.829,y+.094*v*curl),z+cos(a+rot)*r];
 }));
 return layers;
}

function shoulderFold(){
 const band=panel(116,28,(u,t)=>{
  const a=angle(u);
  const fold=.014*sin(PI*t)-.005*cos(6*PI*t+sin(a*2)*t);
  return [(.192+fold+.019*t)*sin(a),.25+.072*sin(a)-(.089-.023*sin(a))*t,(.103+fold)*cos(a)+.028];
 });
 const fan=panel(84,18,(u,t)=>{
  const a=lerp(-.4,1.57,u),r=t*(.134+.051*sin(u*PI)+.003*cos(14*PI*u));
  return [.088+r*sin(a),.225+r*cos(a),.122-.066*t+.023*t*cos(u*12*PI)];
 });
 return [band,fan];
}

function sashBow(){
 const pieces=[new THREE.SphereGeometry(.039,18,12).scale(1,1.13,.83).translate(.102,-.035,.13)];
 for(const side of [-1,1]){
  pieces.push(panel(36,14,(u,v)=>{
   const t=sin(u*PI),w=(v-.5)*(.039+.156*pow(t,.73));
   return [.102+side*(.173*t-.28*w-.048*t*(2*v-1)**2),-.035+side*(.064*t)+w,.144+.052*sin(TAU*u)+.014*cos(4*PI*v)*t+.02*t*t];
  }));
  pieces.push(panel(12,26,(u,t)=>{
   const w=(u-.5)*(.041+.084*t);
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
  const width=.057+.39*t;
  const drift=.039*sin(7*t+side)*t+.021*t*ripple;
  return [side*(.071+.135*t+.24*t*t+q*width+drift),.307-1.134*t,
    -.018-.365*t-.29*pow(t,6)+(.014+.058*t)*ripple+q*.2*t];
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
   panels.push({p,cut:p.array.slice()});
  }
 }
 const bust=(u,v)=>bodice(style,u,v);
 sew('Bodice',[panel(144,32,bust)],gownFabric(item,'bodice'));
 sew('Skirt and train',train(style),gownFabric(item),true);
 const binding=collar(style);
 if(binding.length)sew('Binding',binding,new THREE.MeshStandardMaterial({color:item.trim,side:THREE.DoubleSide,roughness:.32,metalness:.34}));
 if(style==='emerald')sew('Fan shoulder',shoulderFold(),gownFabric(item,'fold',0x056644));
 if(style==='ruby')sew('Velvet flounces',flounces(),gownFabric(item,'flounce',0x9b0621),true);
 if(style==='black'||style==='amethyst')sew('Draped overskirt',overskirt(style),gownFabric(item,'drape',style==='black'?0x191720:0x763ca0),true);
 if(style==='ruby')sew('Organza edges',[0,1,2].map(k=>panel(104,7,(u,t)=>{
  const a=angle(u),v=.496+k*.133+.127*t+.039*sin(6*a+k),r=.014+t*(.072+.043*cos(8*a+k));
  const [x,y,z]=sweep('ruby',a,v);
  return [x+r*sin(a),y,z+r*cos(a)];
 })),gownFabric(item,'ruffle',0xc2152b,.28),true);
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
 const trim=gownTrim(style,bust,(a,t)=>sweep(style,a,t));
 sew('Hand-set trim',[trim],new THREE.MeshStandardMaterial({
  vertexColors:true,metalness:.46,roughness:.23,side:THREE.DoubleSide
 }),true);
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
