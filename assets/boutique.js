import {hemShadow} from './hem-shadow.js';
import {lightDisplay} from './shop-lighting.js';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CLOTHES} from './wardrobe.js';

const tops=CLOTHES.filter(item=>item.slot==='top'&&item.price);
const dresses=CLOTHES.filter(item=>item.slot==='dress');
const oak=0x895538,walnut=0x472d23,brass=0xd8ac68,linen=0xeee0c7,ink=0x203735;
const TAU=Math.PI*2;

// Bake the static displays into a single vertex-coloured mesh per fixture.
// No lights, texture fetches or extra skeletons are needed for shop stock.
export function display(name){
 const parts=[];
 function add(geometry,color,x,y,z,rotation=0){
  const g=geometry.index?geometry.toNonIndexed():geometry;
  g.rotateZ(rotation);g.translate(x,y,z);g.deleteAttribute('uv');
  if(color===null&&g.hasAttribute('color')){parts.push(g);return;}
  const rgb=new THREE.Color(color),colors=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
  g.setAttribute('color',new THREE.BufferAttribute(colors,3));parts.push(g);
 }
 const box=(color,x,y,z,w,h,d,r=0)=>add(new THREE.BoxGeometry(w,h,d),color,x,y,z,r);
 const rod=(color,x,y,z,r,len,turn=0)=>add(new THREE.CylinderGeometry(r,r,len,10),color,x,y,z,turn);
 function finish(){
  const m=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74}));
  m.name=name;m.castShadow=m.receiveShadow=true;return m;
 }
 // Cross-sections are [height, half width, depth radius, sideways offset].
 function cloth(x,y,z,rows,item,folds=.008,steps=24){
  const pos=[],ix=[],colors=[];
  for(let j=0;j<rows.length;j++){
   const [h,w,d,offset=0]=rows[j];
   for(let i=0;i<steps;i++){
    const a=TAU*i/steps,crease=Math.sin(7*a+.8*h)+.37*Math.cos(11*a-4*h);
    const f=crease*folds*(1-j/rows.length);
    pos.push(x+offset+(w+f)*Math.cos(a),y+h+f*.65,z+(d+f)*Math.sin(a));
    const dyed=item.pattern&&j%4<2?0xe3e0cc:item.color;
    const c=new THREE.Color(dyed).multiplyScalar((j===0||j===rows.length-1?.67:1)*(1+crease*.11));
    colors.push(c.r,c.g,c.b);
    const u=j*steps+i,v=j*steps+(i+1)%steps;
    if(j)ix.push(u-steps,u,v,v,v-steps,u-steps);
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(ix);g.computeVertexNormals();parts.push(g.toNonIndexed());
 }
 function shirt(x,y,z,item,model=false){
  const t=model?.139:.048;
  const rows=[[0,.25,t],[.018,.25,t],[.024,.248,t]];
  for(let j=1;j<=17;j++)rows.push([.024+j*.03,.245-.026*Math.sin(j*.21),t+.012*Math.cos(j*.37)]);
  rows.push([.575,.226,t],[.61,.108,.075],[.63,.107,.076]);
  cloth(x,y,z,rows,item);
  for(const s of [-1,1])cloth(x,y,z,[[.338,.084,t,s*.302],[.355,.084,t,s*.297],[.47,.092,t,s*.252],[.553,.076,t,s*.205],[.575,.038,t,s*.193]],item,.004);
  if(!model){
   for(const s of [-1,1])box(oak,x+s*.114,y+.609,z,.25,.026,.025,-s*.34);
   add(new THREE.TorusGeometry(.047,.006,5,14,4.6),brass,x,y+.703,z);
  }
 }
 // Long sleeves, welt pockets and a roll collar over a contrasting layer.
 function jacket(x,y,z,tone,model=false){
  const t=model?.161:.089,item={color:tone};
  const trim=new THREE.Color(tone).multiplyScalar(.69);
  cloth(x,y,z,[[0,.262,t],[.041,.258,t],[.09,.266,t],[.27,.24,t],[.49,.268,t],[.604,.244,t],[.663,.109,t*.65]],item,.008);
  box(trim,x,y+.306,z+t,.042,.6,.021);
  for(const s of [-1,1]){
   cloth(x,y,z,[[.012,.071,t*.7,s*.344],[.057,.078,t*.76,s*.34],[.13,.091,t*.76,s*.331],[.33,.093,t*.79,s*.305],[.398,.088,t*.79,s*.297],[.568,.078,t*.79,s*.25],[.614,.046,t*.72,s*.206]],item,.006,16);
   box(tone,x+s*.128,y+.353,z+t*.91,.133,.156,.027);
   box(trim,x+s*.128,y+.42,z+t*.91+.016,.136,.047,.016);
   box(0xdca574,x+s*.128,y+.278,z+t*.91+.015,.125,.004,.006);
   const lapel=new THREE.Shape();
   lapel.moveTo(0,.534);lapel.lineTo(.074*s,.679);lapel.lineTo(.17*s,.568);lapel.lineTo(.098*s,.473);
   const g=new THREE.ExtrudeGeometry(lapel,{depth:.014,bevelEnabled:false});
   add(g,tone,x,y,z+t+.019);
   box(trim,x+s*.041,y+.607,z+t+.018,.018,.164,.012,-s*.49);
  }
  for(let k=0;k<6;k++)add(new THREE.CylinderGeometry(.011,.011,.011,8).rotateX(Math.PI/2),brass,x,y+.061+.092*k,z+t+.018);
  if(!model){
   for(const s of [-1,1])box(oak,x+s*.115,y+.65,z,.253,.036,.038,-s*.34);
   add(new THREE.TorusGeometry(.047,.008,5,14,4.6),brass,x,y+.741,z);
  }
 }
 return {add,box,rod,shirt,cloth,jacket,finish};
}

// Hang the waist under the bodice and let the folds fan out to the hem.
// The same cut can be flattened on a hanger or filled out on a mannequin.
function skirtDisplay(d,item,y,z,flat=false){
 const length=item.gown?(flat?1.16:.825):item.length*1.39,w=flat?.226:.264,r=flat?.049:.168;
 const hem=y-length;
 if(item.gown){
  const width=flat?.35:.49,depth=flat?.064:.34;
  d.cloth(0,hem,z,[[0,width,depth],[.047,width-.023,depth],[length*.56,.32,r*1.25],[length,w,r]],item,.03,36);
  return;
 }
 d.cloth(0,hem,z,[[0,.367,r*1.32],[.044,.351,r*1.3],[length*.58,.295,r*1.16],[length,w,r]],item,.019,32);
 d.cloth(0,hem,z,[[.019,.37,r*1.38],[.032,.366,r*1.37]],{color:item.trim},.017,32);
 d.cloth(0,y-.025,z,[[0,w+.015,r+.013],[.049,w+.012,r+.012]],{color:item.trim},.003,24);
}
export function rack(offset=0){
 const d=display('Thread & Sole · hanging collection');
 // The end pieces face the customer. More tightly spaced garments
 // between them use a lighter cut with a folded collar and longer drape.
 d.shirt(0,1.42,-1.51,tops[4-offset]);
 if(offset===1){
  d.shirt(0,1.42,1.51,dresses[0]);
  skirtDisplay(d,dresses[0],1.434,1.51,true);
 }else d.jacket(0,1.37,1.51,0x98482c);
 for(let i=0;i<14;i++){
  const z=(i-6.5)*.203,item=offset===1?dresses[Math.floor(i*dresses.length/14)]:tops[(Math.floor(i/3)+offset)%5];
  const base=offset===1?1.406-(item.gown?1.16:item.length*1.4):i<8?.96:1.33;
  d.cloth(0,0,z,[[base,.3,.065],[base+.025,.3,.067],[1.63,.234,.061],[1.94,.29,.069],[2.035,.105,.063]],item,.007,14);
  if(offset===1)d.cloth(0,1.433,z,[[0,.267,.07],[.046,.263,.07]],{color:item.trim},.004,12);
  for(const side of [-1,1])d.cloth(0,0,z,[[offset===1?1.63:base+.16,.081,.059,side*.321],[1.79,.082,.059,side*.289],[1.95,.072,.051,side*.219]],item,.004,10);
  for(const s of [-1,1])d.box(oak,s*.125,2.013,z,.26,.031,.036,-s*.28);
  d.add(new THREE.TorusGeometry(.041,.006,4,10,4.56),brass,0,2.106,z);
 }
 const rail=d.finish();rail.userData.textile=true;return rail;
}
export function mannequin(itemIndex,outfit=null){
 const d=display('Tailored window display');
 for(const s of [-1,1]){
  d.cloth(0,.39,0,[[0,.086,.091,s*.126],[.035,.087,.093,s*.126],[.36,.08,.088,s*.119],[.47,.09,.099,s*.111],[.75,.111,.10,s*.106],[.81,.105,.097,s*.1]],{color:[0x493330,0xdbcab4,0x344457,0x80614b,0xb6aa8c][itemIndex]},.004);
  d.add(new RoundedBoxGeometry(.17,.1,.29,2,.044),linen,s*.127,.39,.044);
  d.rod(linen,s*.317,1.35,0,.053,.44,s*.12);
  d.add(new THREE.SphereGeometry(.061,10,8).scale(.8,1.5,.72),linen,s*.344,1.104,0);
 }
 d.rod(linen,0,1.805,0,.07,.18);
 d.add(new THREE.SphereGeometry(.133,18,12).scale(.88,1.25,.96),linen,0,1.985,0);
 if(outfit){
  d.shirt(0,1.13,0,outfit.slot==='dress'?outfit:tops[4],true);
  skirtDisplay(d,outfit,1.17,0);
 }else if(itemIndex===0||itemIndex===3)d.jacket(0,1.13,0,itemIndex===0?0x9c4929:0x2e4866,true);
 else d.shirt(0,1.13,0,tops[itemIndex],true);
 const mesh=d.finish();mesh.userData.textile=true;mesh.rotation.y=-.62;return mesh;
}

export function homeCloset(){
 const d=display('101 Maple Grove · fitted oak wardrobe');
 d.box(walnut,0,1.67,-.25,3,1.45,.06);
 for(const side of [-1,1]){
  d.box(oak,1.46*side,1.67,0,.08,1.45,.6);
  d.box(oak,side*.99,1.65,.27,.85,1.39,.066);
  for(let j=0;j<10;j++)d.box(walnut,side*(.62+.078*j),1.65,.306,.013,1.33,.01);
  d.rod(brass,side*.62,1.54,.328,.014,.28);
 }
 d.box(oak,0,2.41,0,3.02,.085,.61);
 d.rod(brass,0,2.245,0,.015,1.2,Math.PI/2);
 for(let i=0;i<3;i++)d.shirt((i-1)*.16,1.5,-.15+i*.155,tops[3-i]);
 for(let i=0;i<4;i++)d.add(new RoundedBoxGeometry(.69,.086,.37,1,.019),[linen,ink,oak,linen][i],0,1.01+i*.092,0);
 for(let i=0;i<3;i++)for(const x of [-.99,0,.99]){
  d.box(oak,x,.19+i*.3,.315,.971,.28,.034);
  d.rod(brass,x,.2+i*.3,.348,.011,.176,Math.PI/2);
 }
 return d.finish();
}

export function fittingRoom(scene){
 const room=new THREE.Group();scene.add(room);
 const d=display('Fitting room · walnut and brushed brass');
 const lamps=display('Opal dressing room sconces');
 d.box(0x214038,0,1,-1.7,16,6,.1);
 d.box(0x9b6948,0,-.063,0,16,.1,8);
 // Recessed arch with a pair of brass reveals, framed in fluted walnut.
 for(const [radius,trim,color] of [[.786,.006,brass],[.82,.016,walnut],[.844,.005,brass]]){
  d.add(new THREE.TorusGeometry(radius,trim,6,72,Math.PI),color,0,1.34,-1.63);
  for(const side of [-1,1])d.rod(color,radius*side,.67,-1.63,trim,1.34);
 }
 for(const side of [-1,1]){
  for(let i=0;i<21;i++)d.rod(i%2?oak:0x794830,side*(.89+i*.051),1.6,-1.6,.028,3.2);
  d.box(walnut,side*1.02,1.12,-1.565,.17,1.24,.055);
  for(const x of [.947,1.093])d.box(brass,side*x,1.12,-1.526,.008,1.23,.016);
  for(const y of [.51,1.73])d.box(brass,side*1.02,y,-1.526,.156,.01,.016);
  d.rod(brass,side*1.02,1.12,-1.474,.014,1.18);
  for(const y of [.76,1.12,1.48]){
   d.rod(brass,side*1.02,y,-1.462,.062,.165);
   lamps.add(new THREE.SphereGeometry(.085,24,16).scale(.91,1.37,.91),0xffe9c4,side*1.02,y,-1.41);
  }
  // The curtain is cut in 3D. Gather the folds at the tieback and
  // let the velvet spill out slightly where it meets the parquet.
  const curtain=new THREE.PlaneGeometry(1,1,112,24),p=curtain.attributes.position;
  for(let j=0;j<=24;j++)for(let i=0;i<=112;i++){
   const t=j/24,u=i/112,waist=Math.exp(-((t-.69)**2)*19);
   const wave=TAU*(12*u+.16*t+.08*Math.sin(u*25+t*5));
   const x=1.19+u*1.57+.24*waist*(1-u)-.053*t**7;
   const z=-1.34+(.092-.04*waist)*(Math.cos(wave)+.36*Math.sin(2*wave))+.09*t**8;
   p.setXYZ(j*113+i,side*x,2.9*(1-t),z);
  }
  if(side<0){
   const ix=curtain.index.array;
   for(let k=0;k<ix.length;k+=3)[ix[k],ix[k+1]]=[ix[k+1],ix[k]];
  }
  curtain.computeVertexNormals();
  d.add(curtain,0x3c5b51,0,0,0);
 }
 for(const [y,h,color] of [[.066,.14,walnut],[.14,.015,brass],[.025,.024,oak]]){
  d.box(color,0,y,-1.57,12,h,.066);
 }
 d.add(new THREE.CylinderGeometry(.97,.97,.021,128),0xb59b7a,0,-.012,0);
 for(const [radius,trim,color] of [[.953,.006,walnut],[.928,.004,linen],[.887,.003,walnut]]){
  d.add(new THREE.TorusGeometry(radius,trim,6,128).rotateX(Math.PI/2),color,0,0,0);
 }
 const surround=d.finish(),opal=lamps.finish();
 lightDisplay(surround.material,true);
 opal.material.dispose();
 opal.material=new THREE.MeshStandardMaterial({
  color:0xffd691,emissive:0xffe3ad,emissiveIntensity:.47,roughness:.37,toneMapped:false
 });
 // Only the wearer casts into the local key light. The room already
 // has baked wall lighting and receives the shadow of the moving train.
 surround.castShadow=opal.castShadow=false;
 room.add(surround,opal);
 // Contact at the soles and hem also works with shadow maps disabled.
 const alpha=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++)alpha[4*i+3]=Math.round(162*Math.max(0,1-((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024)**3);
 const tex=new THREE.DataTexture(alpha,64,64);tex.needsUpdate=true;
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.08,.62),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.002;room.add(shadow);
 // Extend the contact patch under the train as the camera turns.
 // Keep the ordinary shoe shadow for shorter outfits.
 const footprint={emerald:[.64,.78,.22],ruby:[.54,.69,.2],ice:[.61,.73,.18],
  gold:[.31,.41,.09],amethyst:[.58,.7,.19],black:[.6,.69,.17]};
 const trainAlpha=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){
  const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
  trainAlpha[4*i+3]=Math.round(209*(1-THREE.MathUtils.smoothstep(r,.49,1)));
 }
 const contact=new THREE.DataTexture(trainAlpha,64,64);
 contact.magFilter=contact.minFilter=THREE.LinearFilter;contact.needsUpdate=true;
 shadow.rotation.order='YXZ';
 let hem;
 room.fitHem=(style,yaw,actor,slope=.3)=>{
  const gown=style&&actor?.userData.character?.detailRoot?.getObjectByName('Skirt and train')?.parent;
  if(gown){
   hem??=hemShadow();
   const bounds=hem.update(gown,yaw,slope);
   shadow.material.map=hem.texture;
   shadow.scale.set(hem.span/1.08,hem.span/.62,1);
   shadow.rotation.y=-yaw;
   shadow.position.set(0,.002,0);
   return bounds;
  }
  const patch=footprint[style];
  if(!patch){
   shadow.scale.set(1,1,1);shadow.rotation.y=0;shadow.position.set(0,.002,0);shadow.material.map=tex;
   return;
  }
  const [width,length,offset]=patch;
  shadow.material.map=contact;
  shadow.scale.set(2.55*width/1.08,2.55*length/.62,1);
  shadow.rotation.y=-yaw;
  shadow.position.set(offset*Math.sin(yaw),.002,-offset*Math.cos(yaw));
 };
 const key=new THREE.DirectionalLight(0xffe4c7,2.65),rim=new THREE.DirectionalLight(0xd6e8ff,2.15);
 key.position.set(-3,4,3);rim.position.set(2,2,-3);
 key.castShadow=true;
 key.shadow.mapSize.set(1024,1024);
 Object.assign(key.shadow.camera,{left:-1.38,right:1.38,top:1.58,bottom:-1.18,near:3.6,far:7.85});
 key.shadow.camera.updateProjectionMatrix();
 key.shadow.bias=-.00029;
 key.shadow.normalBias=.004;
 key.shadow.radius=3.2;
 key.shadow.intensity=.68;
 room.add(new THREE.HemisphereLight(0xfff7ee,0x947b69,1.16),key,rim,key.target,rim.target);
 scene.environmentIntensity=.28;
 return room;
}

// A tiled oak floor with staggered board ends. Generate it once on the CPU;
// hardware mipmaps filter out grain and plank edges at a distance.
export function shopFloor(){
 const n=256,pixels=new Uint8Array(n*n*4);
 let seed=17;
 for(let i=0;i<n*n;i++){
  const x=i%n,y=Math.floor(i/n),board=Math.floor(x/16),end=(y+board*73)%256;
  seed=(1664525*seed+1013904223)>>>0;
  const grain=x+.55*Math.sin(y*TAU/n*2+x*.4)+.4*Math.sin(y*TAU/n);
  const tone=(x%16===0||end===0?.69:1)*(.91+.065*Math.sin(board*11)+.032*Math.cos(grain*5)+.042*Math.sin(grain*2)+.085*seed/4294967296);
  pixels.set([161*tone,115*tone,81*tone,255],4*i);
 }
 const map=new THREE.DataTexture(pixels,n,n);
 map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(3.5,5);
 map.generateMipmaps=true;map.minFilter=THREE.LinearMipMapLinearFilter;map.magFilter=THREE.LinearFilter;
 map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 return new THREE.MeshStandardMaterial({map,roughness:.57});
}

export function shopJoinery(){
 const d=display('Thread & Sole · wall bays and cash desk');
 // All the wall displays sit outside the walkable aisle. Leave the fire
 // extinguisher and mirror accessible.
 d.box(ink,45.15,2.24,20.34,6.68,4.05,.065);
 for(let i=0;i<52;i++)d.box(i%2?0x553426:walnut,41.96+.124*i,1.055,20.4,.093,1.69,.075);
 for(const x of [41.68,48.33])d.box(brass,x,2.26,20.42,.034,4,.055);
 for(let i=0;i<42;i++)d.box(i%2?oak:walnut,42.57+i*.118,.75,22.59,.085,.91,.06);
 d.box(brass,45,.285,22.605,5.01,.044,.062);
 const palette=[linen,0xb56546,ink,0x748658,0xaba094,0x44415d];
 for(const x of [35.46,48.54]){
  const side=x<42?1:-1;
  for(const z of [24.7,35.7]){
   d.box(walnut,x,2,z,.09,3.45,4.45);
   for(const end of [-1,1])d.box(brass,x+.14*side,2,z+2.13*end,.055,3.44,.032);
   for(let k=0;k<4;k++){
    const y=.61+.755*k;
    d.box(oak,x+.085*side,y,z,.29,.061,4.26);
    d.box(brass,x+.235*side,y,z,.012,.021,4.26);
    if(k%2===0)for(let j=0;j<5;j++)for(let l=0;l<(j+k)%3+2;l++){
     d.box(palette[(j+k*2+Math.floor(l/2))%6],x+.12*side,y+.083+l*.106,z+(j-2)*.81,.24,.1,.61-.018*l);
    }
   }
  }
 }
 for(const x of [38,46]){
  d.box(ink,x,4.24,30,.075,.085,17);
  for(const z of [23,26,29,32,35,38]){
   d.rod(brass,x,4.09,z,.081,.235);
   d.rod(0xfff3dc,x,3.96,z,.077,.025);
  }
 }
 d.box(0x233d37,42,.228,32,2.81,.007,13.6);
 for(const x of [40.7,43.3])d.box(brass,x,.233,32,.026,.003,13.47);
 for(const z of [25.31,38.69])d.box(brass,42,.233,z,2.62,.003,.025);
 for(const side of [-1,1]){
  d.box(0xac8b52,42+side*1.23,.233,32,.01,.003,13.24);
  for(const z of [25.4,38.6])d.box(0xac8b52,42+side*.62,.233,z,1.23,.003,.012);
 }
 return d.finish();
}
