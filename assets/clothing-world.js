import {Reflector} from 'three/addons/objects/Reflector.js';
import {lightDisplay} from './shop-lighting.js';
import {fitShop,shopFront} from './shop-gallery.js';
import {rack,mannequin,shopJoinery,shopFloor} from './boutique.js';
import * as THREE from 'three';
import {CLOTHING_STORE} from './wardrobe.js';
export function createClothingWorld({scene,visualKit,obstacles,buildings,groundSurfaces,characters}){
 const root=new THREE.Group();root.name='Thread & Sole';scene.add(root);
 const wood=new THREE.MeshStandardMaterial({color:0x52372c}),cream=new THREE.MeshStandardMaterial({color:0xf1ddbb,side:THREE.DoubleSide}),metal=new THREE.MeshStandardMaterial({color:0x294b49,metalness:.45,roughness:.5}),glass=new THREE.MeshPhysicalMaterial({color:0xa3b3ad,transparent:true,opacity:.11,roughness:.12,side:THREE.DoubleSide});
 const classic=[],old=m=>{classic.push(m);return m;}; // replaced by the new look
 function box(mat,x,y,z,w,h,d,solid=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;root.add(m);if(solid)obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return m;}
 const floor=shopFloor();lightDisplay(floor);lightDisplay(wood);
 box(floor,42,.08,30,14,.13,20);groundSurfaces.push({minX:35,maxX:49,minZ:20,maxZ:40,top:.21});
 for(const side of [-1,1]){old(box(cream,42+side*6.85,.21,30,.3,4.2,20,true));box(glass,42+side*4.15,.21,40,5.45,3.4,.12,true);}
 old(box(cream,42,.21,20.15,14,4.2,.3,true));old(box(metal,42,3.65,40,14,.55,.22));old(box(cream,42,4.4,30,14.4,.25,20.4));
 root.add(old(shopFront()));
 const labelCanvas=document.createElement('canvas');labelCanvas.width=2048;labelCanvas.height=160;const q=labelCanvas.getContext('2d');q.fillStyle='#1c423e';q.fillRect(0,0,2048,160);q.fillStyle='#eadbb6';q.font='95px Georgia';q.textAlign='center';q.fillText('T H R E A D   &   S O L E',1024,111);const tex=new THREE.CanvasTexture(labelCanvas);tex.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(13.95,1.08),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));sign.position.set(42,3.923,40.15);root.add(old(sign));
 const displays=new THREE.Group();root.add(displays);const joinery=shopJoinery();joinery.userData.cameraIgnore=true;displays.add(joinery);
 fitShop(displays,obstacles);
 const brand=document.createElement('canvas');brand.width=1024;brand.height=256;
 const pen=brand.getContext('2d');pen.fillStyle='#203735';pen.fillRect(0,0,1024,256);pen.fillStyle='#efd7a3';pen.textAlign='center';pen.font='88px Georgia';pen.fillText('THREAD & SOLE',512,138);pen.font='24px Arial';pen.fillText('M A P L E   S T R E E T',512,205);
 const print=new THREE.CanvasTexture(brand);print.colorSpace=THREE.SRGBColorSpace;
 const plaque=new THREE.Mesh(new THREE.PlaneGeometry(5.1,1.275),new THREE.MeshBasicMaterial({map:print}));plaque.position.set(45,2.98,20.423);displays.add(plaque);
 for(const z of [27,34]){box(wood,36.88,.21,z,1.21,.16,4,true);for(const dz of [-1.7,1.7])box(metal,36.88,.37,z+dz,.07,1.8,.07);box(metal,36.88,2.1,z,.07,.07,3.5);const stock=rack(z===34?3:1);stock.position.set(36.88,0,z);displays.add(stock);}
 box(wood,45,.21,22,5,1.05,1.15,true);box(cream,45,1.26,22,5.15,.08,1.3);box(metal,46,1.34,22,.45,.3,.35);
 // Full-length fitting mirror beside the open central aisle.
 box(metal,48.68,.5,31.51,.12,2.4,2.1);
 const glassBack=box(new THREE.MeshStandardMaterial({color:0xc6dfe1,metalness:.28,roughness:.12}),48.534,.6,31.51,.035,2.2,1.9);
 for(const z of [29,35]){box(wood,47.15,.21,z,1.5,.12,1.82,true);const model=mannequin(z===29?2:3);model.position.set(47.15,0,z);displays.add(model);}
 // The sign, text, luminous trim and shadow layer keep their own shading.
 displays.traverse(mesh=>{if(mesh.material?.isMeshStandardMaterial)lightDisplay(mesh.material);});
 const clerk=characters.create({x:45,z:20.9,model:'mom',customizable:true});clerk.name='Thread & Sole cashier';characters.setAppearance(clerk,{shirt:0x294b49,skin:0xb57955,hair:0x372c23,style:'bun'});
 const lights=[];for(const z of [26,35]){const l=new THREE.PointLight(0xffdfb4,19,15,2);l.position.set(42,3.1,z);l.visible=false;root.add(l);lights.push(l);}
 const mirror=fittingMirror(root,clerk);
 buildings.push({x:42,z:30,w:14,d:20,height:4.65,shop:true});
 const inside=p=>p.x>35.5&&p.x<48.5&&p.z>20.5&&p.z<40;
 function update(p,actor){
  const isInside=inside(p),nearMirror=isInside&&Math.hypot(p.x-48.5,p.z-31.51)<5;
  mirror.update(nearMirror,actor);
  glassBack.visible=!nearMirror;
  displays.visible=Math.hypot(p.x-42,p.z-30)<65;
  // Bring the pendants up as the player approaches the window displays.
  const strength=isInside?1:1-THREE.MathUtils.smoothstep(Math.hypot(p.x-42,p.z-40),1.6,9);
  for(const l of lights){l.visible=strength>0;l.intensity=19*strength;}
 }
 const interior=p=>inside(p)?{minX:35.65,maxX:48.35,minZ:20.55,maxZ:39.75,ceiling:4.4}:null;
 return {root,classic,clerk,inside,interior,update,...CLOTHING_STORE};
}

// The reflection pass sees the boutique and its occupants only. The render
// list borrows their current world matrices without reparenting the live rigs.
function fittingMirror(root,clerk){
 const mirror=new Reflector(new THREE.PlaneGeometry(1.9,2.2),{
  color:0xbabec0,textureWidth:512,textureHeight:512,multisample:0,clipBias:.001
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
