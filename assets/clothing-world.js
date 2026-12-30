import {canopyLamps,fasciaLetters,interiorSigns} from './shop-type.js';
import {fittingBay,mirrorGlass} from './shop-salon.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {lightDisplay} from './shop-lighting.js';
import {fitShop,shopFront,shopWindows} from './shop-gallery.js';
import {rack,mannequin,shopJoinery,shopFloor} from './boutique.js';
import * as THREE from 'three';
import {CLOTHING_STORE,CLOTHES} from './wardrobe.js';
export function createClothingWorld({scene,visualKit,obstacles,buildings,groundSurfaces,characters,mobile=false}){
 const root=new THREE.Group();root.name='Thread & Sole';scene.add(root);
 const wood=new THREE.MeshStandardMaterial({color:0x52372c}),cream=new THREE.MeshStandardMaterial({color:0xf1ddbb,side:THREE.DoubleSide}),metal=new THREE.MeshStandardMaterial({color:0x294b49,metalness:.45,roughness:.5}),glass=new THREE.MeshPhysicalMaterial({color:0xa3b3ad,transparent:true,opacity:.11,roughness:.12,side:THREE.DoubleSide});
 const classic=[],old=m=>{classic.push(m);return m;}; // replaced by the new look
 function box(mat,x,y,z,w,h,d,solid=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;root.add(m);if(solid)obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return m;}
 const daylight={value:1},floor=shopFloor();lightDisplay(floor,false,daylight);lightDisplay(wood,false,daylight);
 box(floor,42,.08,30,14,.13,20);groundSurfaces.push({minX:35,maxX:49,minZ:20,maxZ:40,top:.21});
 for(const side of [-1,1]){old(box(cream,42+side*6.85,.21,30,.3,4.2,20,true));box(glass,42+side*4.15,.21,40,5.45,3.4,.12,true);}
 old(box(cream,42,.21,20.15,14,4.2,.3,true));old(box(metal,42,3.65,40,14,.55,.22));old(box(cream,42,4.4,30,14.4,.25,20.4));
 root.add(old(shopFront()));
 const lamps=canopyLamps();lamps.position.set(42,5.02,40.18);root.add(old(lamps));
 const sign=fasciaLetters();sign.position.set(42,3.923,40.149);root.add(old(sign));
 const displays=new THREE.Group();root.add(displays);const joinery=shopJoinery();joinery.userData.cameraIgnore=true;displays.add(joinery);
 const start=obstacles.length;
 fitShop(displays,obstacles);
 const tables=obstacles.slice(start).filter(o=>o.kind==='display-table');
 // Older saves may place the player inside a new table. Wait for full
 // clearance before restoring that collider, even with the mirror open.
 function settle(p){
  if(!inside(p)&&!tables.some(table=>table.released))return;
  for(const table of tables){
   const overlap=p.x>table.minX-.5&&p.x<table.maxX+.5&&p.z>table.minZ-.5&&p.z<table.maxZ+.5;
   if(overlap===!!table.released)continue;
   table.released=overlap;
   const i=obstacles.indexOf(table);
   if(overlap&&i>=0)obstacles.splice(i,1);
   if(!overlap&&i<0)obstacles.push(table);
  }
 }
 displays.add(interiorSigns());
 for(const z of [27,34]){box(wood,36.88,.21,z,1.21,.16,4,true);for(const dz of [-1.7,1.7])box(metal,36.88,.37,z+dz,.07,1.8,.07);box(metal,36.88,2.1,z,.07,.07,3.5);const stock=rack(z===34?3:1);stock.position.set(36.88,0,z);displays.add(stock);}
 box(wood,45,.21,22,5,1.05,1.15,true);box(cream,45,1.26,22,5.15,.08,1.3);box(metal,46,1.34,22,.45,.3,.35);
 // Full-length fitting mirror beside the open central aisle.
 fittingBay(displays,obstacles);
 const glassBack=new THREE.Mesh(mirrorGlass(),new THREE.MeshStandardMaterial({color:0x92a8a5,metalness:.36,roughness:.21}));
 glassBack.position.set(48.51,1.7,31.51);glassBack.rotation.y=-Math.PI/2;root.add(glassBack);
 box(wood,47.15,.21,35,1.5,.12,1.82,true);const model=mannequin(3,CLOTHES.find(i=>i.id==='skirt-rose'));model.position.set(47.15,0,35);displays.add(model);
 // Luminous trim and the shadow layer keep their own shading.
 displays.traverse(mesh=>{
  if(!mesh.material?.isMeshStandardMaterial)return;
  const finish=mesh.material.metalness>.3?'METAL':mesh.userData.textile?'FABRIC':'';
  lightDisplay(mesh.material,false,daylight,finish);
 });
 displays.add(shopWindows());
 for(const side of [-1,1]){
  const door=box(glass,42+side*1.44,.333,40.46,.032,2.535,.96,true);
  door.userData.cameraIgnore=true;
 }
 const clerk=characters.create({x:45,z:20.9,model:'mom',customizable:true});clerk.name='Thread & Sole cashier';characters.setAppearance(clerk,{shirt:0x294b49,skin:0xb57955,hair:0x372c23,style:'bun'});
 const lights=[];for(const z of [26,35]){const l=new THREE.PointLight(0xffdfb4,19,15,2);l.position.set(42,3.1,z);l.visible=false;root.add(l);lights.push(l);}
 const mirror=fittingMirror(root,clerk,mobile?512:1024);
 buildings.push({x:42,z:30,w:14,d:20,height:4.65,shop:true});
 const inside=p=>p.x>35.5&&p.x<48.5&&p.z>20.5&&p.z<40;
 function update(p,actor){
  settle(p);
  const sky=visualKit?.atmosphere;
  daylight.value=(1-(sky?.sample?.night??0))*(1-(sky?.rain??0)*.94);
  const isInside=inside(p),nearMirror=isInside&&Math.hypot(p.x-48.5,p.z-31.51)<5;
  mirror.update(nearMirror,actor);
  glassBack.visible=!nearMirror;
  const distance=Math.hypot(p.x-42,p.z-30);
  displays.visible=distance<65;
  // Bring the pendants up as the player approaches the window displays.
  const strength=isInside?1:1-THREE.MathUtils.smoothstep(Math.hypot(p.x-42,p.z-40),1.6,9);
  for(const l of lights){l.visible=strength>0;l.intensity=19*strength;}
 }
 const interior=p=>inside(p)?{minX:35.65,maxX:48.35,minZ:20.55,maxZ:39.75,ceiling:4.4}:null;
 return {root,classic,lights,clerk,inside,interior,update,...CLOTHING_STORE};
}

// The reflection pass sees the boutique and its occupants only. The render
// list borrows their current world matrices without reparenting the live rigs.
function fittingMirror(root,clerk,resolution){
 const mirror=new Reflector(mirrorGlass(),{
  color:0xbabec0,textureWidth:resolution,textureHeight:resolution,multisample:0,clipBias:.001
 });
 mirror.getRenderTarget().texture.type=THREE.UnsignedByteType;
 mirror.name='Thread & Sole · fitting mirror';
 mirror.position.set(48.512,1.7,31.51);mirror.rotation.y=-Math.PI/2;
 mirror.userData.cameraIgnore=true;mirror.visible=false;root.add(mirror);
 const room=new THREE.Scene(),fill=new THREE.HemisphereLight(0xfff8eb,0xc5ad99,2.4);
 room.matrixWorldAutoUpdate=false;
 room.background=new THREE.Color(0x433428);
 const reflect=mirror.onBeforeRender;
 let player;
 mirror.onBeforeRender=function(renderer,scene,camera){
  if(!camera.isPerspectiveCamera||camera.isArrayCamera)return;
  room.children.push(fill,root,clerk);
  if(player)room.children.push(player);
  const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate,xr=renderer.xr.enabled;
  try{
   reflect.call(this,renderer,room,camera);
  }finally{
   room.children.length=0;
   this.visible=true;
   renderer.shadowMap.autoUpdate=shadows;renderer.xr.enabled=xr;
   if(renderer.getRenderTarget()!==target)renderer.setRenderTarget(target);
  }
 };
 return {update(near,actor){mirror.visible=near;player=near?actor:null;}};
}
