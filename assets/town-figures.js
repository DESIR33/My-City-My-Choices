// People who stay put: shoppers in Thread & Sole, guests at Maple Diner's outdoor tables
// and in Maple Cafe. Set dressing only. The shop's cashier is made in clothing-world.js. The cafe's
// customers (cafe-activity.js) come and go, so these regulars keep the room from ever looking empty.
export const SHOP_BROWSERS=Object.freeze([
 {x:38.12,z:27.7,heading:-Math.PI/2,model:'f12'}, // at the dress rail
 {x:39.45,z:30.62,heading:Math.PI,model:'m17'}    // at the end of the trouser table
].map(Object.freeze));
export const shopBrowsers=mobile=>SHOP_BROWSERS.slice(0,mobile?1:2);

// The diner is a solid building, so its guests use the chairs street-life.js puts outside.
// Chair offset and seat height come from awning_table in tools/build-street-kit.py.
const DINER={x:18,z:90},CHAIR=.62,SEAT=.465,DINER_MODELS=['fp02','m14','f13'];
export function dinerSeats(entries){
 const tables=entries.filter(e=>!e.hidden&&e.item.model==='table'&&Math.abs(e.item.x-DINER.x)<9&&Math.abs(e.item.z-DINER.z)<15).map(e=>e.item).sort((a,b)=>b.z-a.z||b.x-a.x);
 const chair=(t,side)=>{const x=t.x+Math.cos(t.yaw)*CHAIR*side,z=t.z-Math.sin(t.yaw)*CHAIR*side;return {x,z,height:SEAT,heading:Math.atan2(t.x-x,t.z-z)};};
 const [first,second]=tables;return [...(first?[chair(first,-1),chair(first,1)]:[]),...(second?[chair(second,1)]:[])];
}
// Chairs that no service customer uses, each with a free chair across the table.
const CAFE={x:-30,z:-31},CAFE_CHAIRS=[[-24.95,-33.6],[-39.5,-29],[-20.2,-36.4]];
export function createTownFigures({characters,streetLife=null,seats=[],mobile=false}){
 const shoppers=shopBrowsers(mobile).map((b,i)=>{const a=characters.create({x:b.x,z:b.z,model:b.model,ambient:'browse',ambientSeed:i*2+1});a.rotation.y=b.heading;a.name='Thread & Sole shopper';return a;});
 const guests=[],regulars=(mobile?['f12','m08','f02']:['f13','m08','f12']).map((model,i)=>({model,id:'cafe-regular-'+i,seat:seats.find(s=>s.x===CAFE_CHAIRS[i][0]&&s.z===CAFE_CHAIRS[i][1]),actor:null}));let cafeOpen=null;
 const place=(a,s)=>{a.visible=true;a.position.x=s.x;a.position.z=s.z;a.rotation.y=s.heading;characters.setSeated(a,{height:s.height});};
 // Changes with the hour, but never while the player is there to see it.
 function cafe(open,player){
  if(open===cafeOpen||cafeOpen!==null&&Math.hypot(player.x-CAFE.x,player.z-CAFE.z)<45)return;cafeOpen=open;
  for(const [i,r] of regulars.entries()){
   if(!open){if(r.seat?.occupiedBy===r.id)delete r.seat.occupiedBy;if(r.actor)r.actor.visible=false;continue;}
   if(!r.seat||r.seat.occupiedBy)continue;r.seat.occupiedBy=r.id;
   if(!r.actor){r.actor=characters.create({x:r.seat.x,z:r.seat.z,model:r.model,ambientSeed:i*2+1});r.actor.name='Maple Cafe regular';}
   place(r.actor,r.seat);
  }
 }
 return {shoppers,diners:()=>guests.filter(a=>a.visible),cafeGuests:()=>regulars.filter(r=>r.actor?.visible).map(r=>r.actor),
  update(hour,player={x:Infinity,z:0}){
   const open=hour>=7&&hour<21;cafe(open,player);const seats=open&&streetLife?.active&&streetLife.group?dinerSeats(streetLife.entries):[];
   for(let i=0;i<DINER_MODELS.length;i++){
    const s=seats[i];let a=guests[i];if(!s){if(a)a.visible=false;continue;}
    if(!a){a=guests[i]=characters.create({x:s.x,z:s.z,model:DINER_MODELS[i],ambientSeed:i*2+1});a.name='Maple Diner guest';}
    if(a.visible&&a.userData.character.seated&&a.position.x===s.x&&a.position.z===s.z)continue;
    place(a,s);
   }
  }};
}
