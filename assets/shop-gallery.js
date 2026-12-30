import {shoeLast} from './dressmaking.js';
import {collectionTable} from './shop-collection.js';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {display,mannequin} from './boutique.js';
import {CLOTHES,SHOP_TABLES} from './wardrobe.js';

const walnut=0x43291f,bronze=0x91613c,gold=0xedc286,ivory=0xffecd0,ink=0x193632;
const collection=slot=>CLOTHES.filter(i=>i.slot===slot&&!i.department&&i.price).map(i=>i.color);
const packs=collection('backpack'),hats=collection('hat'),shoes=collection('shoes');
const tops=collection('top'),trousers=collection('bottom');

// A single translucent draw for ambient contact under furniture and stock.
// Rounded masks fade at the perimeter, including on devices without shadows.
function contacts(){
 const n=64,data=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)/32-1,z=(Math.floor(i/n)+.5)/32-1;
  const fade=1-THREE.MathUtils.smoothstep(Math.pow(x**4+z**4,.25),.43,1);
  data.set([255,255,255,Math.round(fade*255)],i*4);
 }
 const coords=[],uv=[],indices=[],color=[];
 function shade(x,y,z,w,d,alpha=.46){
  const i=coords.length/3;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   const px=THREE.MathUtils.clamp(x+(u-.5)*w,35.3,48.7),pz=THREE.MathUtils.clamp(z+(.5-v)*d,20.3,39.98);
   coords.push(px,y+.002,pz);
   uv.push(.5+(px-x)/w,.5-(pz-z)/d);color.push(1,1,1,alpha);
  }
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 function finish(){
  const texture=new THREE.DataTexture(data,n,n);
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,4));
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:texture,vertexColors:true,color:0x210f09,transparent:true,depthWrite:false}));
  mesh.name='Display contact shadows';
  mesh.userData.cameraIgnore=true;
  return mesh;
 }
 return {shade,finish};
}

// Separate the luminous strips and brushed metal from the matte display stock.
// Each finish uses one merged draw, irrespective of the number of shelves.
export function fitShop(group,obstacles){
 const stock=display('Thread & Sole · merchandise'),metal=display('Brushed brass'),light=display('Cove and pendant lighting');
 const stone=display('Ivory limestone'),timber=display('Walnut wall panels');
 // Reuse the rounded cuts. Each mesh gets its own transformed vertices,
 // without remeshing a rounded solid for every folded knit or shoe.
 const cuts=new Map();
 function rounded(w,h,d,r){
  const key=[w,h,d,r].join(',');
  if(!cuts.has(key))cuts.set(key,new RoundedBoxGeometry(w,h,d,1,r));
  return new THREE.BufferGeometry().copy(cuts.get(key));
 }
 const shadows=contacts(),{shade}=shadows;
 const footprints=[];
 function base(x,z,w,d,height,kind){
  const bounds={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2};
  shade(x,.232,z,w*1.72,d*1.54,.59);
  if(kind)bounds.kind=kind;
  obstacles.push(bounds);footprints.push({...bounds,minY:.21,maxY:height});
 }
 const hoop=(parts,x,y,z,r,t,color,arc=Math.PI*2,flat=false)=>{
  const g=new THREE.TorusGeometry(r,t,6,arc===Math.PI?20:48,arc);
  if(flat)g.rotateX(Math.PI/2);
  parts.add(g,color,x,y,z);
 };
 function hat(x,y,z,color){
  shade(x,y,z,.555,.555);
  stock.add(new THREE.CylinderGeometry(.216,.22,.028,28),color,x,y+.014,z);
  stock.add(new THREE.CylinderGeometry(.116,.149,.155,18),color,x,y+.101,z);
  stock.add(new THREE.CylinderGeometry(.144,.151,.044,18),0x45291e,x,y+.057,z);
  metal.box(gold,x,y+.056,z+.148,.05,.025,.007);
 }
 function bag(x,y,z,color,side=0){
  shade(x,y,z,side?.34:.55,side?.56:.33);
  const orient=g=>g.rotateY(side*Math.PI/2);
  const trim=new THREE.Color(color).multiplyScalar(.55).getHex();
  stock.add(orient(rounded(.34,.394,.167,.054)),color,x,y+.198,z);
  stock.add(orient(rounded(.27,.157,.046,.023)),color,x+side*.096,y+.118,z+(side?0:.096));
  stock.add(orient(new THREE.TorusGeometry(.053,.012,4,10,Math.PI)),trim,x,y+.389,z);
  stock.box(trim,x+side*.12,y+.169,z+(side?0:.12),side?.006:.24,.009,side?.24:.006);
  metal.box(gold,x+side*.086,y+.288,z+(side?0:.086),side?.008:.075,.034,side?.075:.008);
  metal.box(gold,x+side*.125+.075*(side?0:1),y+.148,z+(side?.075:.125),.013,.04,.013);
 }
 const heels=CLOTHES.filter(i=>i.heel).map(i=>shoeLast(i,true));
 function shelfHeel(x,y,z,style){
  const shoe=heels[style%heels.length];
  shade(x,y,z,.365,.19);
  const g=shoe.geometry.clone().scale(1.52,1.52,1.52).rotateY(-Math.PI/2);
  stock.add(g,null,x+.071,y,z);
 }
 function shoe(x,y,z,color,side){
  shade(x,y,z,.22,.52);
  const put=(shape,col,along,h)=>stock.add(shape.rotateY(side*Math.PI/2),col,x,y+h,z-side*along);
  put(rounded(.36,.041,.148,.019),ivory,0,.021);
  put(rounded(.344,.077,.14,.034),color,0,.071);
  put(rounded(.197,.076,.138,.031),color,-.068,.116);
  for(let j=0;j<3;j++)put(new THREE.BoxGeometry(.012,.01,.116),ivory,.043-j*.024,.116+j*.017);
 }
 function stack(x,y,z,offset,n,denim=false){
  const textiles=denim?trousers:tops;
  shade(x,y,z,.799,.69,.65);
  for(let j=0;j<n;j++){
   const color=textiles[(offset+Math.floor(j/2))%textiles.length];
   stock.add(rounded(.516,.078,.44,.025).rotateY(.035*Math.sin(offset+j)),color,x,y+.042+j*.081,z);
  }
  // Finish the upper fold with a stitched back pocket or ribbed collar.
  if(denim){
   const color=textiles[(offset+Math.floor((n-1)/2))%textiles.length];
   const seam=new THREE.Color(color).multiplyScalar(.64);
   stock.box(seam,x-.1,y+n*.081+.004,z,.194,.007,.189);
   stock.box(color,x-.1,y+n*.081+.008,z,.178,.005,.174);
   stock.box(0xac784c,x+.15,y+n*.081+.006,z-.17,.117,.008,.065);
  }else stock.add(new THREE.TorusGeometry(.077,.012,4,12).rotateX(Math.PI/2),textiles[(offset+Math.floor((n-1)/2))%textiles.length],x,y+n*.081,z-.1);
  stock.box(ivory,x+.13,y+n*.081+.005,z+.128,.073,.006,.106);
  stock.box(ink,x+.13,y+n*.081+.009,z+.135,.042,.003,.012);
 }
 function gift(x,y,z,w,color){
  shade(x,y,z,w*1.46,w*1.16);
  stock.box(color,x,y+.102,z,w,.204,w*.74);
  stock.box(color,x,y+.22,z,w+.014,.052,w*.74+.012);
  metal.box(gold,x,y+.126,z,.039,.254,w*.74+.016);
  metal.box(gold,x,y+.248,z,w+.018,.008,.039);
 }
 function foliage(x,y,z,scale){
  shade(x,y,z,.56*scale,.56*scale);
  const h=.44*scale;
  stock.add(new THREE.CylinderGeometry(.223*scale,.152*scale,h,16),ink,x,y+h/2,z);
  metal.rod(gold,x,y+h-.026,z,.226*scale,.036);
  for(let j=0;j<17;j++){
   const a=j*2.4,r=scale*(.12+(j%5)*.039),len=scale*(.26+.045*(j%4));
   const g=new THREE.SphereGeometry(1,6,4).scale(.087*scale,len,.027*scale).rotateZ(-.14-r*1.65).rotateY(-a);
   stock.add(g,[0x355340,0x55744d,0x244331][j%3],x+Math.cos(a)*r,y+h+len*.61,z+Math.sin(a)*r);
  }
 }
 // Front tables are low to keep the view through the windows open. The
 // second pair sit across the aisle, leaving cross passages between bays.
 for(const side of [-1,1]){
  shade(42+side*6.48,.232,30,2.1,30,.49);
  for(const {x,z,slot} of SHOP_TABLES){
   if(Math.sign(x-42)!==side)continue;
   base(x,z,1.42,2.56,slot==='backpack'||slot==='top'?1.7:1.53,'display-table');
   timber.box(walnut,x,.325,z,1.21,.226,2.36);
   metal.box(gold,x,.439,z,1.24,.033,2.4);
   for(const a of [-1,1])for(const b of [-1,1])metal.box(gold,x+.554*a,.73,z+1.087*b,.038,.57,.038);
   stone.box(0xf0dcc0,x,1.006,z,1.42,.117,2.56);
   metal.box(gold,x,.943,z,1.385,.03,2.525);
   for(let j=-1;j<=1;j++)gift(x,.46,z+.72*j,.565,j===0?ink:0xb27e56);
   const front=z>32;
   if(slot==='top'){collectionTable({stock,metal,timber,shade},x,z);continue;}
   for(let j=0;j<3;j++)for(let k=0;k<2;k++){
    const px=x+(k-.5)*.635,pz=z+.713-.611*j;
    const choice=(j*2+k)%5;
    if(slot==='bottom')stack(px,1.065,pz,choice,2+(j+k)%3,true);
    else{
     const rise=j*.085;
     if(j)timber.box(ink,px,1.065+rise/2,pz,.571,rise,.514);
     if(slot==='backpack')bag(px,1.065+rise,pz,packs[choice]);
     else hat(px,1.065+rise,pz,hats[choice]);
    }
   }
   if(front)foliage(x,1.065,z-.987,.72);
   else for(const a of [-1,1])gift(x+a*.302,1.065,z-.99,.475,a===1?ink:0xbd9367);
  }
  // Step displays at the two picture windows.
  const wx=42+side*3.81;
  base(wx,38.62,2.84,1.23,2.46);
  timber.box(walnut,wx,.305,38.62,2.76,.19,1.15);
  metal.box(gold,wx,.406,38.62,2.8,.024,1.19);
  stone.box(ivory,wx,.481,38.62,2.84,.126,1.23);
  for(let i=0;i<2;i++){
   const outfit=side===1&&i===0?CLOTHES.find(i=>i.id==='gown-emerald'):null;
   const figure=mannequin(side===1?[4,1][i]:[0,3][i],outfit);
   const size=i?1.132:1.064;
   figure.scale.setScalar(size);
   figure.position.set(wx+side*(i-.5)*1.04,.545-.34*size,38.62);
   shade(figure.position.x,.544,38.62,.79,.62);
   figure.rotation.y=side*(i?.36:-.32);
   group.add(figure);
  }
  gift(wx-side*1.027,.545,38.74,.575,ink);
  gift(wx-side*1.027,.793,38.74,.426,0xb07b52);
  hat(wx-side*1.027,1.044,38.74,hats[side+2]);
  // Tall brass arch frames the sill without touching the entrance.
  for(const s of [-1,1])metal.rod(gold,wx+s*1.365,1.314,38.13,.022,1.54);
  hoop(metal,wx,2.084,38.13,1.365,.022,gold,Math.PI);
  for(const z of [24.7,35.7]){
   const wall=42+side*6.54;
   for(let k=0;k<4;k++){
    const y=.641+.755*k;
    light.box(0xffdc98,wall-side*.186,y+.63,z,.032,.025,4.18);
    if(k%2===0)continue;
    for(let j=-2;j<=2;j++){
     const choice=(j+2+(z>30?1:0))%5;
     if(k===3)bag(wall-side*.127,y,z+j*.795,packs[choice],-side);
     else if(side===1&&z===35.7)for(const a of [-1,1])shelfHeel(wall-.126,y,z+a*.151+j*.795,choice);
     else for(const a of [-1,1])shoe(wall-side*.142,y,z+j*.795+a*.169,shoes[choice],-side);
    }
   }
  }
  if(side===1)for(const z of [24.7,35.7]){
   metal.box(gold,48.282,1.963,z,.039,.182,.724);timber.box(ink,48.26,1.963,z,.006,.162,.704);
  }
  // Tall plants soften the ends of the window bays, outside the aisles.
  const corner=42+side*6.17;
  base(corner,39.1,.69,.69,1.7);
  foliage(corner,.224,39.1,1.48);
  // Recessed side pilasters and a lit cornice.
  for(const z of [21.74,27.24,33.16,38.14]){
   timber.box(walnut,42+side*6.58,2.23,z,.19,4.03,.31);
   metal.box(gold,42+side*6.474,2.23,z,.024,4,.038);
  }
  timber.box(walnut,42+side*6.5,3.955,30,.36,.302,19.24);
  light.box(0xffddb1,42+side*6.303,4.077,30,.038,.048,19.24);
  metal.box(gold,42+side*6.31,3.83,30,.023,.022,19.24);
  for(const z of [22.9,31.18,37.8])timber.box(0x6c4834,42+side*4.4,4.17,z,4.6,.19,.145);
  timber.box(walnut,42+side*2.21,4.161,30,.245,.19,19.4);
  light.box(0xffe4ae,42+side*2.071,4.187,30,.033,.052,19.36);
 }
 // Feature rail on the long wall between the shoe and bag cabinets.
 // The three outfits face across the aisle. Their hangers sit on pegs.
 for(const side of [-1,1]){
  const x=42+side*6.61;
  timber.box(ink,x,2.01,30.2,.1,3.58,5.58);
  if(side>0)for(let j=-9;j<=9;j++){
   timber.box(j%2?walnut:0x694431,x-side*.091,2,28.71+j*.126,.08,3.54,.093);
  }
  for(const y of [.41,3.63])metal.box(gold,x-side*.135,y,30.2,.038,.027,5.53);
 }
 const rail=display('Thread & Sole · featured tops');
 for(const [j,id] of ['shirt-lilac','shirt-stripe','shirt'].entries()){
  const u=(j-1)*1.51;
  rail.shirt(u,1.603,0,CLOTHES.find(a=>a.id===id));
  rail.add(new THREE.CylinderGeometry(.022,.022,.32,10).rotateX(Math.PI/2),gold,u,2.329,-.097);
  for(const s of [-1,1])rail.box(gold,u+s*.58,2.033,-.213,.015,1.82,.014);
  for(const y of [1.13,2.936])rail.box(gold,u,y,-.213,1.17,.015,.014);
  light.box(0xffe6be,35.596,3.04,30.2-u,.041,.035,1.04);
 }
 const feature=rail.finish();feature.rotation.y=Math.PI/2;feature.position.set(35.82,0,30.2);
 feature.userData.cameraIgnore=true;group.add(feature);
 for(const z of [27,34])shade(36.88,.232,z,2.36,5.95,.63);
 {
  const z=35;
  shade(47.15,.232,z,2.55,3.13,.61);
  shade(47.15,.33,z,.832,.862);
  metal.box(gold,47.15,.301,z,1.52,.019,1.84);
  gift(47.25,.33,z+.595,.481,ink);
  bag(47.25,.577,z+.595,packs[2],-1);
  foliage(47.548,.33,z-.568,.94);
 }
 shade(45,.232,22,7.73,2.63,.61);
 shade(42,.232,20.5,20,2.17,.45);
 // Contact patches for the dressing suite sit on the raised rug.
 shade(47.32,.234,30.61,1.13,1.81,.69);
 shade(47.32,.234,31.375,.43,.63,.59);
 shade(47.19,.234,31.831,.54,.51,.58);
 shade(48.075,.217,32.927,.765,.765,.61);
 // Sculptural pendants share the store's two existing point lights.
 for(const z of [26,35]){
  metal.rod(bronze,42,4.206,z,.426,.079);
  for(const [k,radius] of [1.24,.914,.57].entries()){
   const y=3.84-k*.225;
   for(let j=0;j<3;j++){
    const a=2*Math.PI*j/3;
    metal.rod(gold,42+radius*Math.cos(a),(4.28+y)/2,z+radius*Math.sin(a),.008,4.28-y);
   }
   hoop(metal,42,y,z,radius,.046,gold,Math.PI*2,true);
   hoop(light,42,y-.031,z,radius,.031,0xffe5b9,Math.PI*2,true);
  }
 }
 // Back wall niches leave the extinguisher at x=39.5 clear.
 timber.box(walnut,38.54,2.24,20.337,6.43,4.056,.052);
 for(const [x,r] of [[37.17,1.64],[40.76,.865]]){
  base(x,20.721,2*r,.766,3.76);
  const h=3.78-r;
  const shape=new THREE.Shape();
  shape.moveTo(-r,.25);shape.lineTo(-r,h);shape.absarc(0,h,r,Math.PI,0,true);shape.lineTo(r,.25);
  timber.add(new THREE.ShapeGeometry(shape),0x926447,x,0,20.381);
  for(const s of [-1,1]){
   metal.rod(gold,x+s*r,(h+.25)/2,20.818,.035,h-.25);
   light.rod(0xffdf9e,x+s*(r-.06),(h+.25)/2,20.49,.019,h-.25);
  }
  hoop(metal,x,h,20.818,r,.035,gold,Math.PI);
  hoop(light,x,h,20.49,r-.06,.019,0xffdf9e,Math.PI);
  stone.box(ivory,x,.378,20.715,r*2,.328,.767);
  if(r>1){
   metal.rod(gold,x,2.21,20.785,.025,3.25,Math.PI/2);
   for(let j=-1;j<=1;j++){
    stock.shirt(x+j*.943,1.49,20.784,CLOTHES.find(a=>a.id===['shirt-navy','shirt-stripe','shirt-sage'][j+1]));
    stack(x+j*.943,.542,20.784,6+j,3);
   }
   stone.box(ivory,x,2.48,20.655,r*1.76,.068,.538);
   for(let j=-1;j<=1;j++)bag(x+j*.69,2.514,20.667,packs[j+2]);
  }else for(let j=0;j<4;j++){
   const y=.918+j*.68;
   stone.box(ivory,x,y,20.655,1.61,.06,.536);
   for(const a of [-1,1]){
    if(j%2)hat(x+.391*a,y+.03,20.676,hats[j+a]);
    else bag(x+.391*a,y+.03,20.676,packs[j+a+1]);
   }
  }
 }
 foliage(43.005,1.34,22.03,1.08);
 for(const x of [46.74,47.15])gift(x,1.34,22,.36,x<47?ink:0xbd906d);
 metal.box(bronze,46,1.373,22,.52,.05,.402);
 metal.box(gold,46,1.547,22,.472,.338,.054);
 for(let i=0;i<2;i++)for(const side of [-1,1]){
  const x=45+side*(2.62+i*.055);
  metal.box(gold,x,2.98,20.425,.014,1.55-i*.11,.02);
  metal.box(gold,45,2.98+side*(.775-i*.055),20.425,5.25-i*.11,.014,.02);
 }
 // Keep merged spans out of the camera obstacle snapshot. Only the
 // individual solid footprints block the camera and player.
 for(const batch of [stock,metal,stone,timber,light]){
  const mesh=batch.finish();
  mesh.userData.cameraIgnore=true;
  if(batch===metal){mesh.material.metalness=.42;mesh.material.roughness=.28;}
  if(batch===light){
   mesh.material.dispose();
   mesh.material=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
   mesh.castShadow=false;
  }
  if(batch===stock)mesh.userData.textile=true;
  if(batch===stone)finishStone(mesh);
  group.add(mesh);
 }
 group.add(shadows.finish());
 group.userData.architectureBoxes=footprints;
}

// Project warm limestone grain across each countertop and its exposed edges.
function finishStone(mesh){
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
 const uv=new Float32Array(2*p.count);
 for(let i=0;i<p.count;i++){
  uv[2*i]=(Math.abs(n.getX(i))>.5?p.getY(i):p.getX(i))/1.6;
  uv[2*i+1]=(Math.abs(n.getZ(i))>.5?p.getY(i):p.getZ(i))/1.6;
 }
 mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 const size=128,pixels=new Uint8Array(size*size*4);
 for(let i=0;i<size*size;i++){
  const x=i%size*Math.PI*2/size,y=Math.floor(i/size)*Math.PI*2/size;
  const veins=3*x+5*y+1.8*Math.sin(x+2*y)+.32*Math.cos(5*x-y)+.11*Math.sin(17*x+4*y);
  const t=242+7*Math.sin(veins)-29*Math.abs(Math.cos(veins))**18+5*Math.sin(i*991);
  pixels.set([t,t*.985,t*.96,255],i*4);
 }
 const map=new THREE.DataTexture(pixels,size,size);
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
 map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 mesh.material.map=map;mesh.material.roughness=.35;
}

// The optional civic exterior supplies its own canopy, lamps and window trim.
export function shopFront(){
 const d=display('Thread & Sole · shopfront');
 for(const side of [-1,1]){
  const x=42+side*4.18;
  d.box(ink,x,.356,40.052,5.49,.292,.218);
  d.box(gold,x,.503,40.06,5.49,.039,.26);
  d.box(ink,x,2.868,40.081,5.49,.051,.084);
  for(const edge of [1.529,6.814]){
   const post=42+side*edge;
   d.box(ink,post,1.838,40.065,.216,3.256,.257);
   d.box(gold,post,1.838,40.21,.027,3.256,.034);
   for(const y of [.412,3.247]){
    d.box(ink,post,y,40.075,.3,.404,.339);
    d.box(gold,post,y,40.075,.314,.049,.347);
   }
  }
  // Fabric valances sit above the mannequin heads from the street.
  for(let k=-6;k<=6;k++){
   const color=k%2?0xf1e4cc:ink,px=x+k*.394;
   d.add(new THREE.BoxGeometry(.395,.056,1.255).rotateX(.308),color,px,3.13,40.705);
   d.box(color,px,2.849,41.303,.395,.203,.06);
   d.box(gold,px,2.754,41.305,.395,.021,.065);
  }
  for(const a of [-1,1]){
   const px=x+a*2.46;
   d.add(new THREE.CylinderGeometry(.019,.019,1.43,8).rotateX(1.163),bronze,px,2.599,40.65);
  }
  const post=42+side*1.53;
  d.box(bronze,post,2.3,40.296,.052,.069,.247);
  d.box(0xffdf9b,post,2.3,40.42,.159,.454,.151);
  for(const y of [2.054,2.546])d.box(bronze,post,y,40.42,.205,.061,.21);
 }
 // Framed sign band and stepped crown.
 d.box(ink,42,3.919,40.021,14,1.076,.242);
 for(const y of [3.405,4.428])d.box(gold,42,y,40.172,14.04,.039,.06);
 d.box(ink,42,4.511,40.19,14.29,.127,.225);
 d.box(gold,42,4.59,40.194,14.37,.033,.24);
 // Recessed upper brick parapet and projecting limestone coping.
 d.box(0x96785e,42,5.491,40.02,14,1.922,.269);
 // Running bond with half bricks closing the odd courses.
 for(let row=0;row<12;row++){
  for(let i=0;i<44+(row%2);i++){
   const left=Math.max(i-.5*(row%2),0),right=Math.min(i+1-.5*(row%2),44);
   const tone=[0xbe906a,0xad7857,0xc09772,0xd2a37e,0xb88461,0xab7e63][Math.floor(3+2.99*Math.sin(i*37.71+row*14.43))];
   d.box(tone,35+(left+right)*7/44,4.774+row*.134,40.155,(right-left)*14/44-.009,.124,.035+.008*Math.sin(i+row));
  }
 }
 for(const [y,w,h] of [[4.654,14.18,.106],[6.367,14.17,.109],[6.474,14.34,.105]])
  d.box(0xc9ad89,42,y,40.04,w,h,.411);
 for(const side of [-1,1]){
  const x=42+side*4.175;
  d.box(ink,x,.435,40.126,5.25,.47,.223);
  for(const y of [.244,.667])d.box(0x365344,x,y,40.226,5.246,.044,.063);
  for(let i=-2;i<=2;i++)d.box(0x365344,x+i*1.24,.445,40.224,.045,.403,.068);
 }
 const front=d.finish();
 front.userData.cameraIgnore=true;
 return front;
}

// These doors and planted sills belong to the glazing, so neither exterior
// switch can close the path through the middle. Cluster petals into one draw.
export function shopWindows(){
 const parts=display('Thread & Sole · brass doors and planted windows');
 let seed=888;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(const side of [-1,1]){
  const jamb=42+side*1.44;
  for(const z of [39.945,40.96])parts.box(gold,jamb,1.581,z,.072,2.744,.068);
  for(const y of [.278,2.921])parts.box(gold,jamb,y,40.46,.073,.108,1.082);
  parts.rod(gold,jamb-side*.086,1.476,40.798,.024,.76);
  for(const y of [1.15,1.8])parts.box(gold,jamb-side*.046,y,40.798,.105,.03,.03);
  for(const offset of [2.752,5.505]){
   const centre=42+side*offset;
   parts.box(ink,centre,.567,40.22,2.22,.26,.427);
   parts.box(0x395449,centre,.701,40.22,2.254,.038,.459);
   for(let i=0;i<57;i++){
    const x=centre+random()*2.16-.1-1,z=40.19+random()*.259;
    const fall=i%6===0;
    const leaf=new THREE.SphereGeometry(1,5,3).scale(.074,.095+.11*random(),.033).rotateZ(random()*2-1).rotateY(random()*3);
    parts.add(leaf,[0x35531d,0x778433,0x486b2e,0x325632][i%4],x,fall?.599:.78,fall?40.486:z);
    if(i%4===0)for(let j=0;j<5;j++)parts.add(new THREE.IcosahedronGeometry(.048),j%2?0xfff5d8:0xd6d889,x+Math.sin(j*2.4)*.062,.914+random()*.069,z+Math.cos(j*2.4)*.065);
   }
  }
 }
 const trim=parts.finish();trim.userData.cameraIgnore=true;
 return trim;
}
