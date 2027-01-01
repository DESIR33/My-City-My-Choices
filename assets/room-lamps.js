import * as THREE from 'three';
// New-look lamps for the cafe and bakery: one real light under each pendant, aimed down because the shade
// blocks everything above it, plus daylight through the front window. One fixed pool serves both rooms, so
// entering either compiles the same shaders. Nothing here casts a shadow map; contact-shadow quads and
// contact shading do that work.
export const LAMP_HEIGHT=2.5;
export const ROOM_LAMPS=Object.freeze({
 cafe:{box:[[-40.7,.21,-40.7],[-19.3,4.1,-27.07]],pendants:[[-36,-34],[-30,-36],[-26.3,-33.6],[-36.8,-37.6],[-38.5,-29],[-34.5,-29],[-26.2,-29],[-20.2,-31.6],[-20.2,-35.4]],tracks:[[[-24,3.72,-36.7],[-24,1.2,-39.2]]],window:[[-30,3.5,-26.4],[-30,.2,-31.5]]},
 clothing:{box:[[35.5,.21,20.3],[48.5,4.28,39.8]],pendants:[[40.2,31],[43.9,31],[43.8,22.3],[46.2,22.3]],tracks:[[[39.6,3.84,27],[37.2,.9,27]],[[39.6,3.84,34],[37.2,.9,34]],[[44.4,3.84,29],[47,1.1,29]],[[44.4,3.84,35],[47,1.1,35]],[[39.1,3.84,23.4],[39.1,1.1,20.6]],[[45,3.84,23.4],[45,1.7,20.6]]],window:[[42,3.5,40.6],[42,.2,35]]},
 market:{box:[[-24.7,.21,-99.7],[-11.3,3.98,-80.07]],pendants:[[-22.6,-83.6],[-14.4,-84.2],[-20.2,-90.2],[-20.2,-94],[-15.9,-90.2],[-15.9,-94],[-21.6,-98.2],[-13.2,-92]],tracks:[[[-23,3.6,-90.4],[-24.4,1.3,-90.4]]],window:[[-18,3.4,-79.4],[-18,.2,-84.5]]},
 bakery:{box:[[-48.7,.21,-99.7],[-35.3,3.98,-80.07]],pendants:[[-45,-88],[-39.8,-95.6],[-37.2,-95.6],[-46.5,-83.8],[-37.6,-84],[-37.6,-89.5],[-45,-94.4]],tracks:[[[-42.4,3.6,-97.2],[-42.4,1.3,-99.7]]],window:[[-42,3.4,-79.4],[-42,.2,-84.5]]},
});
const POOL=Math.max(...Object.values(ROOM_LAMPS).map(r=>r.pendants.length+r.tracks.length))+1;
// How far the room has taken over from the street, 0 to 1. Rooms seen from outside keep their painted glow.
export const roomGlow={value:1};
export function createRoomLamps(scene){
 let lights=null,level=0,room=null,shown=null;
 function build(){lights=Array.from({length:POOL},()=>{const l=new THREE.SpotLight(0xffc88c,0,9,1.12,1,2);l.name='Room lamp';l.castShadow=false;l.visible=false;scene.add(l,l.target);return l;});}
 function aim(name){const r=ROOM_LAMPS[name];lights.forEach((l,i)=>{l.userData.power=0;l.userData.day=false;l.color.setHex(0xffc88c);l.angle=.9;l.distance=9;
   if(i===POOL-1){l.position.set(...r.window[0]);l.target.position.set(...r.window[1]);l.color.setHex(0xcfe0f2);l.angle=1.3;l.distance=16;l.userData.power=34;l.userData.day=true;}
   else if(i<r.pendants.length){const [x,z]=r.pendants[i];l.position.set(x,LAMP_HEIGHT,z);l.target.position.set(x,0,z);l.userData.power=30;}
   else{const t=r.tracks[i-r.pendants.length];if(t){l.position.set(...t[0]);l.target.position.set(...t[1]);l.angle=.95;l.userData.power=34;}}
   l.target.updateMatrixWorld();});}
 // A home floor: one wide lamp under each ceiling light, given in world coordinates.
 function aimAt({lamps}){lights.forEach((l,i)=>{const p=lamps[i];l.userData.day=false;l.userData.power=p?p.power??26:0;l.color.setHex(0xffdcb6);l.angle=1.25;l.distance=11;if(p){l.position.set(p.x,p.y,p.z);l.target.position.set(p.x,p.y-3,p.z);l.target.updateMatrixWorld();}});}
 // `inside` names the room the player is in, or is {key, lamps} for a home floor, or null. Returns the eased level.
 function update(inside,dt=0,night=0){
  if(inside&&!lights)build();if(!lights)return 0;
  if(inside&&(inside.key??inside)!==room){room=inside.key??inside;if(inside.key)aimAt(inside);else aim(room);}
  level=inside?Math.min(1,level+dt*2.2):0;const on=!!inside;
  if(on!==shown){shown=on;for(const l of lights)l.visible=on;}
  if(on)for(const l of lights)l.intensity=l.userData.power*level*(l.userData.day?1-night*.97:1);
  roomGlow.value=1-level*.82;return level;
 }
 return {update,get lights(){return lights||[];},get level(){return level;}};
}
