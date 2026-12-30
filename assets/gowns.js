import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {formalBody} from './formal-body.js';
import {layerContact} from './gown-contact.js';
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
const liningCoords=new WeakMap();
function panel(columns,rows,sample){
 const g=new THREE.PlaneGeometry(1,1,columns,rows);
 const {position,uv}=g.attributes;
 for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
  const k=j*(columns+1)+i,u=i/columns,v=j/rows;
  const [x,y,z,a,t]=sample(u,v);
  position.setXYZ(k,x,y,z);uv.setXY(k,u,v);
  if(a!==undefined){
   if(!k)liningCoords.set(g,new Float32Array(position.count*2));
   const coords=liningCoords.get(g);
   coords[k*2]=a/TAU+.5;coords[k*2+1]=t;
  }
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

function bodice(style,u,t,side){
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
  // Split the halter at the underarms. Above that line, two separate
  // bibs narrow to the neck with a turned edge along each armhole.
  if(style==='gold'&&y>.165){
   const f=(y-.165)/.158,open=fade(f,0,.55);
   const face=side??(c>=0?1:-1);
   const chest=sin(PI*f),rim=fade(abs(s),.94,1)*open;
   const width=lerp(.132,.046,f**1.68)+gather;
   const depth=lerp(.086,.073,f)+.012*chest+gather;
   const across=lerp(abs(c)*(1+.21*s*s),1-(.07+.24*f)*s*s,open);
   return [(width+.002*rim)*s,y,.035+face*(depth*across+.003*rim)];
  }
  const point=style==='emerald'?max(0,-y)/.113:0;
  const width=.111+.021*h-.006*sin(PI*h)+gather+.104*point;
  const depth=.094-.008*h+gather+.077*point;
  // Turn the upper binding inward against the yoke.
  const roll=.004*(1-fade(t,0,.06));
  // Ease across the shoulder blades, with a softer transition into the side seam.
  const ease=1+.21*s*s*h;
  return [(width-roll)*s,y,(depth-roll)*c*ease+.005+.03*h];
}

// The six cuts have different sweep, train, pleat count and flare point.
function sweep(style,a,t){
 const rear=back(a),s=sin(a),c=cos(a);
 let width,depth,train,pleat,amplitude;
 if(style==='emerald'){
  width=.116+.488*pow(t,.84);depth=.092+.401*pow(t,.89);train=.54;
  pleat=12;amplitude=.071;
 }else if(style==='ice'){
  width=.117+.462*pow(t,.78);depth=.094+.423*pow(t,.8);train=.43;
  pleat=22;amplitude=.046;
 }else if(style==='ruby'){
  width=.117+.053*sin(PI*min(t*1.85,1))+.265*pow(fade(t,.51,1),1.45);
  depth=.094+.042*fade(t,0,.21)+.264*pow(fade(t,.53,1),1.7);
  train=.49;pleat=10;amplitude=.043;
 }else if(style==='gold'){
  width=.118+.043*fade(t,0,.19)+.098*pow(t,6);
  depth=.096+.049*fade(t,0,.19)+.119*pow(t,5);
  train=.23;pleat=16;amplitude=.009+.015*fade(t,.46,.98);
 }else if(style==='amethyst'){
  width=.116+.323*pow(t,.93);depth=.093+.325*t;train=.52;
  pleat=15;amplitude=.044;
 }else{
  width=.116+.083*fade(t,0,.36)+.129*pow(t,3);
  depth=.094+.245*t;train=.37;pleat=13;amplitude=.025;
 }
 const bias=style==='gold'?4.8*max(0,1-t*1.7)*sin(a+.23):0;
 const phi=pleat*a+.56*sin(3*a+2.4*t)+.22*sin(a*5-t*4)+bias;
 const pull=style==='gold'? .003*sin(37*t+5*s+4*cos(a+1.7*t))*sin(PI*t)**2
   :style==='amethyst'?.011*sin(30*t+5*s+2*cos(7*t+a))*sin(PI*t)**2
   :style==='ice'?.009*sin(37*a+4*t)*t:0;
 // Pleats open just below the waist. Bias wrinkles widen and change
 // direction near the ground as the train pools behind the wearer.
 const crest=style==='emerald'?(.84*cos(phi)-.32*cos(phi*2)+.12*cos(3*phi)):.78*cos(phi)-.21*cos(phi*2);
 const ripple=.19*sin(phi*2+3*t)+.11*cos(phi*3-6*t)+.15*cos(41*t+4*a)*t**4;
 // Pressed returns at the waistband soften into broad satin folds.
 const tuck=style==='emerald'?.021*fade(t,0,.07)*(1-fade(t,.23,.64))
   *(cos(phi)-.6*cos(2*phi)+.25*cos(3*phi)):0;
 const fold=tuck+pull+amplitude*((crest+.31*sin(7*a+4*t))*pow(t,.78)+ripple*t
   +.28*sin(4*a+27*t)*t**4+.17*cos(17*a)*sin(PI*t));
 const long=train*pow(t,6)*rear;
 const pool=fade(t,.85,1)*(.02+.026*cos(5*a)+.018*sin(phi+5*a)
   +rear*.036*sin(48*t+2*sin(6*a)+phi));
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
  const turn=free*v*(.031+.028*cos(v*13+side));
  return [x+s*r+side*c*turn,y-.008*(1-v)+turn*sin(11*v),z+c*r-side*s*turn,a,t];
}

function overskirt(style){
 return [-1,1].map(side=>panel(90,33,(u,v)=>drape(style,side,u,v)));
}

// One gathered edge starts below the buckle. Bias folds fan across the
// opposite hip and die into the side seam, leaving the column visible.
function goldWrap(){
 return [panel(96,30,(u,v)=>{
  const a=lerp(.4-.13*v,-2.05+.17*v,u);
  const t=.004+v*(.8-.28*u)+.015*u;
  const [x,y,z]=sweep('gold',a,t);
  const fold=TAU*(6*v-3.85*u+1.06*u*u+.2*sin(4*v+2*u));
  const gather=(.014+.014*sin(fold)+.003*cos(2*fold))*(1-v)*sin(PI*u)**.55;
  const lift=.006+gather+.008*sin(PI*v)+.005*cos(u*34)*v;
  return [x+lift*sin(a),y,z+lift*cos(a),a,t];
 })];
}

function flounces(){
 const layers=[];
 for(let k=0;k<5;k++)layers.push(panel(156,12,(u,v)=>{
  const a=angle(u),wave=7*a+k*2.35+v*1.28+.58*sin(3*a+k);
  const curl=.57*sin(wave)+.24*sin(wave*2+1)+.19*cos(11*a-.8*k+v*3);
  const t=.48+.083*k+.191*v+.043*cos(a*2+.7*k)+.031*sin(3*a+k);
  const [x,y,z]=sweep('ruby',a,min(1,t));
  // Turn each bias edge back under itself in the last third of the
  // flounce. Stagger successive rolls so the tiers nest as they flare.
  const roll=fade(v,.62,1)*(.021+.015*cos(9*a+2*k));
  const r=.011+(.081+.059*curl)*sin(v*1.96)+.023*v*sin(14*a+v*3+k)-roll;
  const rot=.102*v*cos(wave);
  const drop=max(-.829,y+.092*v*curl+.024*sin(PI*v)*sin(13*a+k)+roll*.64);
  return [x+sin(a+rot)*r,drop,z+cos(a+rot)*r,a,-drop/.83];
 }));
 return layers;
}

function shoulderFold(){
 const band=panel(116,28,(u,t)=>{
  const a=angle(u);
  const fold=.009*sin(PI*t)-.004*cos(4*PI*t+sin(a*2)*t);
  const s=sin(a),c=cos(a);
  // Leave room for the arm inside a rolled cuff at the dropped shoulder.
  const sleeve=fade(-s,.48,1);
  return [(.17+fold+.012*t+.016*sleeve*t)*s,.248+.047*s-(.077-.012*s)*t,
   (.099+fold+.046*s*s)*c+.026];
 });
 const fan=panel(96,28,(u,v)=>{
  // A continuous turned lip, with a short shaded return on the back.
  const bend=fade(v,.78,1)*PI;
  const t=min(1,v/.82)-.067*(1-cos(bend));
  const a=lerp(-.49,1.94,u),r=t*(.123+.081*sin(u*PI)+.008*cos(12*PI*u));
  return [.084+r*sin(a),.226+r*cos(a),.118-.043*t+.026*t*cos(u*10*PI)+.009*t*sin(u*20*PI)-.009*(1-cos(bend))];
 });
 // A second bias band sweeps across the front, turning into
 // the narrow gather that holds the standing fan.
 const pleat=panel(72,14,(u,v)=>{
  const a=lerp(-1.24,.53,u),s=sin(a),c=cos(a);
  const t=lerp(.38+.61*(1-u),.69+.51*(1-u),v);
  const pinch=.024*(1-u)+.005*sin(PI*v)+.002*sin(6*PI*v)*u;
  return [(.168+.025*t)*s,.248+.047*s-(.077-.012*s)*t,
    (.107+pinch+.046*s*s)*c+.024];
 });
 return [band,fan,pleat];
}

function sashBow(){
 const pieces=[panel(32,18,(u,v)=>{
  const a=angle(u),r=.032+.005*sin(5*PI*v);
  return [.087+r*sin(a)-.016*v,.021-.065*v,.109+r*cos(a)];
 })];
 for(const side of [-1,1]){
  pieces.push(panel(48,22,(u,v)=>{
   const t=sin(u*PI),w=(v-.5)*(.039+.164*pow(t,.73));
   const pinch=.013*cos(4*PI*v+u*1.3)*(1-t)+.009*cos(TAU*v)*t;
   return [.08+side*(.186*t-.23*w-.039*t*(2*v-1)**2),-.016+side*(.067*t)+w-.021*sin(PI*v)*t,
     .118+.052*sin(TAU*u)+pinch+.024*t*t];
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
 const blossoms=[[-.151,.279,.051,.071],[-.115,.246,.082,.058],[-.073,.222,.104,.038],
  [-.024,.181,.113,.029],[.012,.141,.12,.022],[.049,.096,.107,.023],[.065,.052,.091,.016],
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
    const cup=.016+.22*sin(PI*v)+.37*(2*u-1)**2*v+.09*cos(a*3)*v;
    const tip=.19*v*v*sin(2*a+u*PI)+.018*sin(5*PI*u)*v;
    return [x+cos(a)*l+sin(a)*w,y+sin(a)*l-cos(a)*w,z+r*(cup+tip+(i<5?0:.23))];
   }));
  }
  hearts.push(new THREE.SphereGeometry(r*.168,8,6).translate(x,y,z+.39*r));
 }
 return {petals,hearts};
}

function cape(){
 return [-1,1].map(side=>panel(54,36,(u,t)=>{
  const q=u-.5,ripple=sin(24*u+4*t+1.2*sin(8*u+4*t))+.31*cos(45*u-6*t);
  const width=.085+.54*t+.129*t*t;
  const pool=fade(t,.8,1);
  const drift=.044*sin(8*t+side)*t+.019*t*ripple+.045*pool*sin(17*u+side);
  const anchor=1-fade(t,0,.19);
  return [side*(.071+.122*t+.199*t*t+q*width+drift),.307-1.134*t+.009*pool*cos(21*u+side),
    -.056+.042*anchor-.405*t-.171*pow(t,6)+(.008+.077*t)*ripple+q*.24*t];
 }));
}

function collar(style){
 const pieces=[];
 if(style==='gold'||style==='ice'||style==='amethyst'){
  const height=style==='gold'?.32:0;
  pieces.push(panel(80,5,(u,t)=>{
   const a=angle(u),r=height?.058:.121;
   return [(r+.002*sin(t*PI))*sin(a),height+.011-.021*t,(r+(height?.009:-.02))*cos(a)+(height?.033:.004)];
  }));
 }
 if(style==='ruby')for(const side of [-1,1])pieces.push(panel(6,32,(u,t)=>{
  // Follow the shoulder from the sweetheart binding to the lower back.
  // A rounded rectangular arc keeps the rise close to the shoulder blade.
  const a=lerp(-.08,PI+.31,t),w=u-.5;
  const arc=q=>Math.sign(q)*pow(abs(q),.68);
  return [side*(.079+.013*w+.004*sin(a)),.222+.127*arc(sin(a))-.012*t,
   .031+(.072+.002*cos(2*PI*w)-.012*fade(sin(a),.35,1))*arc(cos(a))];
 }));
 return pieces;
}

// Pattern depths at the top of the bodice and the base of the neck,
// then the height of the shoulder at the strap. Measurements are in
// garment space so the shoulder span and wearer height scale separately.
const yokes={
 child:[.098,.041,.09,.035,.341],mom:[.121,.045,.123,.041,.359],
 maya:[.099,.057,.103,.058,.377],boy:[.079,.046,.072,.041,.347],
 neighbor:[.089,.054,.085,.061,.359],casual:[.077,.053,.078,.052,.347]
};
function shapeYoke(g,model,strap,fan){
 const [front,back,neck,nape,rise]=yokes[model],p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(y<=.018)continue;
  const fit=fade(y,.018,.18),high=fade(y,.236,.323);
  const face=fade(z,-.044,.11);
  const depth=lerp(.051-back,front-.121,face);
  const collar=lerp(.037-nape,neck-.107,face);
  const bias=fan?1-.8*fade(abs(x),.085,.18):1;
  p.setZ(i,z+fit*bias*lerp(depth,collar,high));
  if(strap)p.setY(i,y+(rise-.343)*fade(y,.228,.343));
 }
 g.computeVertexNormals();
}

export function makeGown(item,model){
 const root=new THREE.Group(),panels=[];
 let shoulder;
 root.name=item.name;
 const style=item.gown;
 function sew(name,parts,mat,moving=false){
  if(!parts.length)return;
  if(model&&name!=='Chiffon cape'){
   for(const g of parts)shapeYoke(g,model,name==='Binding'&&style==='ruby',name==='Fan shoulder');
  }
  if(mat.userData.woven)parts.forEach(creaseLighting);
  const g=parts.length===1?parts[0]:mergeGeometries(parts);
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;
  mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=!mat.transparent;
  root.add(mesh);
  if(name==='Fan shoulder'){
   const {position,normal}=g.attributes;
   position.setUsage(THREE.DynamicDrawUsage);
   normal.setUsage(THREE.DynamicDrawUsage);
   shoulder={geometry:g,cut:position.array.slice(),band:parts[0].attributes.position.count,
    fan:parts[1].attributes.position.count};
  }
  if(moving){
   const p=g.attributes.position;p.setUsage(THREE.DynamicDrawUsage);
   const free=mat.transparent||name==='Draped overskirt'||name==='Velvet flounces';
   const geometry=free||name==='Skirt and train'||name==='Satin bow'?g:null;
   if(geometry)g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
   const sheet={'Skirt and train':'lining','Draped overskirt':'drape','Chiffon cape':'cape','Tulle veil':'veil'}[name];
   const patterns=sheet?parts.map(part=>part.parameters):null;
   let contact;
   if(liningCoords.has(parts[0])){
    const coords=new Float32Array(p.count*2);
    let offset=0;
    for(const part of parts){
     const uv=liningCoords.get(part);
     coords.set(uv,offset);offset+=uv.length;
     liningCoords.delete(part);
    }
    contact=layerContact(panels[0].patterns[0],coords);
   }
   panels.push({p,cut:p.array.slice(),geometry,sheet,patterns,contact});
  }
 }
 const bust=(u,v)=>bodice(style,u,v);
 const upper=style==='gold'?[1,-1].map(side=>panel(72,40,(u,t)=>
  bodice(style,(side===1?.25:.75)+.5*u,t,side))):[panel(144,32,bust)];
 sew('Bodice',upper,gownFabric(item,'bodice'));
 sew('Skirt and train',train(style),gownFabric(item),true);
 const binding=collar(style);
 if(binding.length)sew('Binding',binding,new THREE.MeshStandardMaterial({color:item.trim,side:THREE.DoubleSide,roughness:.32,metalness:.34}));
 if(style==='emerald')sew('Fan shoulder',shoulderFold(),gownFabric(item,'fold',0x02422e));
 if(style==='ruby')sew('Velvet flounces',flounces(),gownFabric(item,'flounce',0x730620),true);
 if(style==='black'||style==='amethyst')sew('Draped overskirt',overskirt(style),gownFabric(item,'drape',style==='black'?0x17151d:0x693a67),true);
 if(style==='ruby')sew('Organza edges',[0,1,2].map(k=>panel(104,7,(u,t)=>{
  const a=angle(u),v=.561+k*.123+.14*t+.039*sin(6*a+k),r=.014+t*(.072+.043*cos(8*a+k));
  const [x,y,z]=sweep('ruby',a,v);
  return [x+r*sin(a),y,z+r*cos(a),a,v];
 })),gownFabric(item,'ruffle',0xc2152b,.28),true);
 if(style==='black')sew('Satin bow',sashBow(),gownFabric(item,'sash',0x17151d),true);
 if(style==='gold'){
  sew('Draped overskirt',goldWrap(),gownFabric(item,'drape'),true);
  sew('Chiffon cape',cape(),gownFabric(item,'cape',0xe6c28e,.73),true);
 }
 if(style==='ice'||style==='amethyst')sew('Tulle veil',[panel(144,30,(u,t)=>{
  const a=angle(u),[x,y,z]=sweep(style,a,t),extra=.012+.038*t*(1+.5*sin(27*a+.72*t+1.1*sin(6*a+4*t)));
  const scallop=.007*fade(t,.9,1)*(1+sin(18*a+sin(7*a)));
  return [x+extra*sin(a),y+scallop,z+extra*cos(a),a,t];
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
 return {root,panels,style,shoulder};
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
  body.geometry=formalBody(data.dressLayers?body.geometry:original,body,joint,data.model==='child');
  if(!cache.has(item.id))cache.set(item.id,makeGown(item,data.model));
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
