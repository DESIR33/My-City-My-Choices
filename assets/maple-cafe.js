// The finished Maple Cafe, in every graphics mode: shopfront, room, furniture, stored light and lively guests.
// civic-world.js keeps the floors, glass, seats and colliders; its plain furniture stays only if this fails.
import {buildCivicExteriors} from './civic-exteriors.js';
import {buildCivicInteriors} from './civic-interiors.js';
import {storedCafeLight,loadCafeLight,cafeIsLit,cafeRoom,setCafeHour} from './cafe-light.js';
import {lightPeopleIn} from './party-light.js';
const AT={x:-30,z:-34},SEEN={phone:75,computer:140},LOAD=60,NEAR=45;
const LAMPS=Object.freeze({key:'maple-cafe',lamps:[]}),UNLIT=/glass|bulb|lampshade|Building lamps|Police/i;
export function createMapleCafe({scene,visualKit,document=globalThis.document,civicWorld,cafeActivity,characters,mobile=false,load=loadCafeLight}){
 const classic=[...civicWorld.cafeClassic,...cafeActivity.cafeClassic];let room,shop;
 try{
  shop=buildCivicExteriors({visualKit,document,only:'cafe',name:'Maple Cafe shopfront'});
  room=buildCivicInteriors({visualKit,document,furniture:civicWorld.furniture,only:'cafe',lite:mobile,name:'Maple Cafe room'});
 }catch(error){console.warn('The finished cafe is unavailable; keeping the plain one.',error);return {update(){},lampRoom:()=>null,group:null,classic};}
 for(const set of [shop,room])for(const [name,m] of Object.entries(set.materials))if(!['brick','stucco','stone','roof','concrete'].includes(name)&&m.isMeshStandardMaterial&&!UNLIT.test(m.name))storedCafeLight(m);
 scene.add(shop.group,room.group);for(const o of classic)o.visible=false;
 let frame=0,near=false,asked=false,night=-1;const lively=new Set();
 // Indoors, faces blink and look about in every graphics mode, as at the school dance.
 function wake(player){
  const now=new Set();if(near)for(const a of characters.actors)if(a.visible&&civicWorld.cafeInside(a.position)&&a.userData.character)now.add(a);
  for(const a of lively)if(!now.has(a)){a.userData.character.lively=false;lively.delete(a);}for(const a of now)if(!lively.has(a)){a.userData.character.lively=true;lively.add(a);}
  return now;
 }
 return {group:room.group,shop:shop.group,classic,lit:cafeIsLit,
  // Rooms with stored light need no real lamps, only the indoor exposure that comes with them.
  lampRoom:p=>cafeIsLit()&&civicWorld.cafeInside(p)?LAMPS:null,
  // `sample` is the hour as the sky sees it: {night, sunDirection}.
  update(player,sample={},rain=0){
   const d=Math.hypot(player.position.x-AT.x,player.position.z-AT.z);room.group.visible=d<(mobile?SEEN.phone:SEEN.computer);
   if(d<LOAD&&!asked){asked=true;load().then(ok=>{if(ok){cafeActivity.setStoredLight(true);room.shadows.visible=false;}});}
   if((sample.night??0)!==night){night=sample.night??0;shop.setNight(night);room.setNight(night);}
   const was=near;near=d<NEAR;if(!near){if(was){lightPeopleIn([],null);wake(player);}return;}
   setCafeHour({night,rain,sun:sample.sunDirection?.y??1});
   if(frame++%20===0){const inside=wake(player);lightPeopleIn(new Set([player,cafeActivity.root,...inside]),cafeRoom());}else lightPeopleIn([],cafeRoom());
  }};
}
