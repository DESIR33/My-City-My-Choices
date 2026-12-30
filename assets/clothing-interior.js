import * as THREE from 'three';
import {createFacadeKit} from './facade-kit.js';
import {ROOM_LAMPS} from './room-lamps.js';

// Both looks share the fittings, mirror and stock in clothing-world.js.
// Only the extra track lighting belongs to the desktop exterior swap.
export function buildClothingInterior({visualKit}){
 const kit=createFacadeKit({visualKit,name:'New look clothing store'});
 kit.start('clothing');
 const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  for(const [x,z] of [[39.6,31],[44.4,31.5]])kit.box('metal',0x20272a,x,3.98,z,.05,.04,11,1,1,false);kit.box('metal',0x20272a,42,3.98,23.4,9.4,.04,.05,1,1,false);
  for(const [from,to] of ROOM_LAMPS.clothing.tracks){const a=V(...from),dir=V(...to).sub(a).normalize(),turn=new THREE.Quaternion().setFromUnitVectors(V(0,-1,0),dir);
   for(const e of [-1.1,0,1.1]){const can=new THREE.CylinderGeometry(.055,.07,.2,14),bulb=new THREE.CylinderGeometry(.056,.056,.02,14);bulb.translate(0,-.1,0);const along=from[2]<24?[a.x+e,a.y+.14,a.z]:[a.x,a.y+.14,a.z+e];for(const [m,q,c] of [['metal',can,0x20272a],['bulb',bulb,0xffffff]]){q.applyQuaternion(turn);q.translate(...along);kit.shape(m,c,q,1,false);}}}
 return kit.finish();
}
