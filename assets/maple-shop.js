// A finished shop, in every graphics mode: shopfront, room, furniture, stored light and lively guests.
// civic-world.js keeps the floors, glass, seats and colliders; its plain furniture stays only if this fails.
import {buildCivicExteriors} from './civic-exteriors.js';
import {buildCivicInteriors} from './civic-interiors.js';
import {lightPeopleIn} from './party-light.js';
const SEEN={phone:75,computer:140},LOAD=60,NEAR=45,UNLIT=/glass|bulb|lampshade|Building lamps|Police/i;
// People can be lit by one room at a time: the nearest shop has them.
let host=null;
// `classic` is the plain furniture this replaces, `root` holds loose things to light (orders, props), `at` is the middle.
export function createMapleShop({id,name,at,inside,light,classic,root,onLit=()=>{},scene,visualKit,document=globalThis.document,furniture,characters,mobile=false,load=light.load}){
 const LAMPS=Object.freeze({key:'maple-'+id,lamps:[]});let room,shop;
 try{
  shop=buildCivicExteriors({visualKit,document,only:id,lite:mobile,name:name+' shopfront'});
  room=buildCivicInteriors({visualKit,document,furniture,only:id,lite:mobile,name:name+' room'});
 }catch(error){console.warn(name+' could not be finished; keeping the plain one.',error);return {update(){},lampRoom:()=>null,group:null,classic};}
 for(const set of [shop,room])for(const [key,m] of Object.entries(set.materials))if(!['brick','stucco','stone','roof','concrete'].includes(key)&&m.isMeshStandardMaterial&&!UNLIT.test(m.name))light.surface(m);
 // Indoor signs take the room's light too. It is looked up by position, so their letters are moved into place first.
 {const lit=new Set();room.group.traverse(m=>{if(!m.isMesh||m.material.name!=='Mounted letters')return;m.updateMatrix();m.geometry.applyMatrix4(m.matrix);m.position.set(0,0,0);m.rotation.set(0,0,0);lit.add(m.material);});for(const m of lit)light.surface(m);}
 scene.add(shop.group,room.group);for(const o of classic)o.visible=false;
 let frame=0,asked=false,night=-1;const lively=new Set(),me={d:Infinity,leave(){wake(false);}};
 // Indoors, faces blink and look about in every graphics mode, as at the school dance.
 function wake(near=true){
  const now=new Set();if(near)for(const a of characters.actors)if(a.visible&&inside(a.position)&&a.userData.character)now.add(a);
  for(const a of lively)if(!now.has(a)){a.userData.character.lively=false;lively.delete(a);}for(const a of now)if(!lively.has(a)){a.userData.character.lively=true;lively.add(a);}
  return now;
 }
 return {group:room.group,shop:shop.group,classic,lit:light.isLit,
  // Rooms with stored light need no real lamps, only the indoor exposure that comes with them.
  lampRoom:p=>light.isLit()&&inside(p)?LAMPS:null,
  // `sample` is the hour as the sky sees it: {night, sunDirection}.
  update(player,sample={},rain=0){
   const d=me.d=Math.hypot(player.position.x-at.x,player.position.z-at.z);room.group.visible=d<(mobile?SEEN.phone:SEEN.computer);
   if(d<LOAD&&!asked){asked=true;load().then(ok=>{if(ok){onLit();room.shadows.visible=false;}});}
   if((sample.night??0)!==night){night=sample.night??0;shop.setNight(night);room.setNight(night);}
   if(d>=NEAR){if(host===me){host=null;lightPeopleIn([],null);wake(false);}return;}
   if(host!==me){if(host&&host.d<=d)return;host?.leave();host=me;frame=0;}
   light.setHour({night,rain,sun:sample.sunDirection?.y??1});
   if(frame++%20===0){const people=wake();lightPeopleIn(new Set([player,root,...people]),light.room());}else lightPeopleIn([],light.room());
  }};
}
