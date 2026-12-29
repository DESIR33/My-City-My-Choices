import {rack,mannequin,shopJoinery,shopFloor} from './boutique.js';
import * as THREE from 'three';
import {CLOTHING_STORE} from './wardrobe.js';
export function createClothingWorld({scene,visualKit,obstacles,buildings,groundSurfaces,characters}){
 const root=new THREE.Group();root.name='Thread & Sole';scene.add(root);
 const wood=new THREE.MeshStandardMaterial({color:0x8b6750}),cream=new THREE.MeshStandardMaterial({color:0xd8cab4,side:THREE.DoubleSide}),metal=new THREE.MeshStandardMaterial({color:0x294b49,metalness:.45,roughness:.5}),glass=new THREE.MeshPhysicalMaterial({color:0x94b9b5,transparent:true,opacity:.22,roughness:.12,side:THREE.DoubleSide});
 const classic=[],old=m=>{classic.push(m);return m;}; // replaced by the new look
 function box(mat,x,y,z,w,h,d,solid=false){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y+h/2,z);m.castShadow=m.receiveShadow=true;root.add(m);if(solid)obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});return m;}
 box(shopFloor(),42,.08,30,14,.13,20);groundSurfaces.push({minX:35,maxX:49,minZ:20,maxZ:40,top:.21});
 for(const side of [-1,1]){old(box(cream,42+side*6.85,.21,30,.3,4.2,20,true));box(glass,42+side*4.15,.21,40,5.45,3.4,.12,true);}
 old(box(cream,42,.21,20.15,14,4.2,.3,true));old(box(metal,42,3.65,40,14,.55,.22));old(box(cream,42,4.4,30,14.4,.25,20.4));
 const labelCanvas=document.createElement('canvas');labelCanvas.width=1024;labelCanvas.height=128;const q=labelCanvas.getContext('2d');q.fillStyle='#1c423e';q.fillRect(0,0,1024,128);q.fillStyle='#eadbb6';q.font='bold 54px Arial';q.textAlign='center';q.fillText('THREAD & SOLE • CLOTHES & FITTING',512,80);const tex=new THREE.CanvasTexture(labelCanvas);tex.colorSpace=THREE.SRGBColorSpace;const sign=new THREE.Mesh(new THREE.PlaneGeometry(11,.9),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));sign.position.set(42,3.5,40.15);root.add(old(sign));
 const displays=new THREE.Group();root.add(displays);displays.add(shopJoinery());
 const brand=document.createElement('canvas');brand.width=1024;brand.height=256;
 const pen=brand.getContext('2d');pen.fillStyle='#203735';pen.fillRect(0,0,1024,256);pen.fillStyle='#efd7a3';pen.textAlign='center';pen.font='88px Georgia';pen.fillText('THREAD & SOLE',512,138);pen.font='24px Arial';pen.fillText('M A P L E   S T R E E T',512,205);
 const print=new THREE.CanvasTexture(brand);print.colorSpace=THREE.SRGBColorSpace;
 const plaque=new THREE.Mesh(new THREE.PlaneGeometry(5.6,1.4),new THREE.MeshBasicMaterial({map:print}));plaque.position.set(45,2.97,20.4);displays.add(plaque);
 for(const z of [27,34]){box(wood,37,.21,z,1.5,.16,4,true);for(const dz of [-1.7,1.7])box(metal,37,.37,z+dz,.07,1.8,.07);box(metal,37,2.1,z,.07,.07,3.5);const stock=rack();stock.position.set(37,0,z);stock.rotation.y=.12;displays.add(stock);}
 box(wood,45,.21,22,5,1.05,1.15,true);box(cream,45,1.26,22,5.15,.08,1.3);box(metal,46,1.34,22,.45,.3,.35);
 // Full-length fitting mirror beside the open central aisle.
 box(metal,48.68,.5,29,.12,2.4,2.1);box(new THREE.MeshStandardMaterial({color:0x9db5b8,metalness:.8,roughness:.15}),48.6,.6,29,.035,2.2,1.9);
 for(const z of [29,35]){box(wood,46.8,.21,z,2,.12,2,true);const model=mannequin(z===29?2:3);model.position.set(46.8,0,z);displays.add(model);}
 const clerk=characters.create({x:45,z:20.9,model:'mom',customizable:true});clerk.name='Thread & Sole cashier';characters.setAppearance(clerk,{shirt:0x294b49,skin:0xb57955,hair:0x372c23,style:'bun'});
 const lights=[];for(const z of [26,35]){box(new THREE.MeshBasicMaterial({color:0xffe4bd}),42,4.05,z,1.7,.06,.45);const l=new THREE.PointLight(0xffe3bb,24,16,2);l.position.set(42,3.6,z);l.visible=false;root.add(l);lights.push(l);}
 buildings.push({x:42,z:30,w:14,d:20,height:4.65,shop:true});
 const inside=p=>p.x>35.5&&p.x<48.5&&p.z>20.5&&p.z<40;
 return {root,classic,clerk,inside,interior:p=>inside(p)?{minX:35.65,maxX:48.35,minZ:20.55,maxZ:39.75,ceiling:4.4}:null,update(p){displays.visible=Math.hypot(p.x-42,p.z-30)<65;for(const l of lights)l.visible=inside(p);},...CLOTHING_STORE};
}
