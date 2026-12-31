// The people of Maple Bakery: the baker at the counter and a few guests with something from the case.
// They are made on the first visit to that end of Maple Street and only drawn from nearby.
import * as THREE from 'three';
const AT={x:-42,z:-88},MAKE=60,SEEN=48,COUNTER=-98.25,TILL=-38;
// Guests sit at tables that keep a free chair for the player.
const GUESTS=[{seat:[-38.6,-89.5],item:'croissant',model:'mom',shirt:0x7a8f5a,skin:0xd9a988,hair:0x4a2f22,style:'bun'},{seat:[-43.55,-88],item:'milk',model:'casual',shirt:0xb8643f,skin:0x825435,hair:0x231a16,style:'curls'},{seat:[-36.6,-84],item:'muffin',model:'maya',shirt:0x486f8c,skin:0xc99472,hair:0x2c211d,style:'curls'}];
export function createBakeryPeople({characters,civicWorld,cafeActivity,mobile=false}){
 const {give,enjoy}=cafeActivity.service,guests=[];let baker=null,clock=0,busy=0;
 function make(){
  const apron={shirt:0xece3d0,shoes:0x262925,skin:0xb98560,hair:0x5c4a3e,style:'curls'};
  baker=characters.create({x:TILL,z:COUNTER,model:'neighbor',customizable:true,shirt:apron.shirt});characters.setAppearance(baker,apron);baker.name='Maple Bakery baker';baker.rotation.y=0;
  GUESTS.slice(0,mobile?2:3).forEach((g,i)=>{
   const seat=civicWorld.seats.find(s=>Math.hypot(s.x-g.seat[0],s.z-g.seat[1])<.1);if(!seat||seat.occupiedBy)return;
   const actor=characters.create({x:seat.x,z:seat.z,model:g.model,customizable:true,shirt:g.shirt});characters.setAppearance(actor,g);actor.name='Bakery guest '+(i+1);
   seat.occupiedBy='bakery-guest-'+i;actor.position.set(seat.x,.21,seat.z);actor.rotation.y=seat.heading;characters.setSeated(actor,{height:seat.height});
   const c={actor,seat,item:g.item,order:null,bite:null};give(c,g.item);guests.push(c);});
 }
 return {baker:()=>baker,guests,
  handOver(){busy=2.2;},
  update(dt,player){
   const d=Math.hypot(player.x-AT.x,player.z-AT.z);if(!baker){if(d>MAKE)return;make();}
   const near=d<SEEN;baker.visible=near;for(const c of guests)c.actor.visible=near;if(!near)return;
   clock+=dt;busy=Math.max(0,busy-dt);characters.setActivity(baker,busy?'handoff':'idle');
   const data=baker.userData.character,close=Math.hypot(player.x-TILL,player.z-COUNTER)<4.5;if(!globalThis.partyTalk&&data)data.lookAt=close?new THREE.Vector3(player.x,(player.y??.21)+1.15,player.z):null;
   guests.forEach((c,i)=>enjoy(c,c.seat,Math.sin(clock*.55+i*2.3)>.35));
  }};
}
