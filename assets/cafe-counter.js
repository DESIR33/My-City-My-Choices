// What happens at the counter of Maple Cafe and Maple Bakery: ordering face to face, watching an order being made, and
// the owner's view of the counter. The rush the owner works by hand is in cafe-hands.js. `game` is how this file reaches
// the player's wallet, learning record and panels.
import {CAFE_MENU,BAKERY_MENU} from './city-rules.js';
import {createCafeHands} from './cafe-hands.js';
const TILL=-22,FRONT=-37.5;
// Rush customers wear models every device already has.
const LOOKS=[{model:'mom',shirt:0xb4576b,skin:0xe0af84,hair:0x5a3a28,style:'bun'},{model:'casual',shirt:0x3f7a68,skin:0x8a5a3c,hair:0x231a16,style:'curls'},{model:'maya',shirt:0xd9a441,skin:0xc08a62,hair:0x2c211d,style:'curls'},{model:'neighbor',shirt:0x4a6485,skin:0xd9a988,hair:0x8b8580,style:'bun'}];
const VIEWS={
 order:{from:[-20.55,1.62,-35.75],to:[-22.15,1.16,-39.1],fov:44,focus:3.6},
 watch:{from:[-27.75,1.95,-38.35],to:[-25.9,1.28,-39.35],fov:50,focus:2.2},
 bakery:{from:[-37.05,1.72,-93.05],to:[-37.95,.88,-97.5],fov:42,focus:4.4},
};
// On a tall phone the panel covers the lower part, so these look down to lift everyone into the upper part.
const TALL={
 order:{from:[-20.85,1.8,-36.2],to:[-21.95,.3,-39.9],fov:66,focus:3.7},
 watch:{from:[-27.75,2,-38.3],to:[-26,.95,-39.35],fov:66,focus:2.2},
 bakery:{from:[-37,1.95,-92.9],to:[-37.95,.05,-97.2],fov:56,focus:4.5},
};
// The pictures stand side by side in assets/cafe/menu.webp in this order; see tools/render-food-menu.mjs.
export const PICTURED=Object.freeze([...CAFE_MENU,...BAKERY_MENU].map(m=>m.id));
export const foodPicture=id=>'<span class="foodPic" aria-hidden="true" style="--food:'+Math.max(0,PICTURED.indexOf(id))+'"></span>';
export function createCafeCounter(game){
 const {player,characters,cafeActivity,civicWorld,modal}=game,cashier=cafeActivity.cashier,data=a=>a.userData.character;
 const people=[];

 // Staging. Everyone goes back to their place when the panel closes, whichever way that happens.
 function put(actor,x,z,heading){actor.position.x=x;actor.position.z=z;actor.rotation.y=heading;data(actor).last?.set?.(x,z);}
 function guest(look,make=true){
  if(!people[look]&&make){const l=LOOKS[look];people[look]=characters.create({x:TILL,z:FRONT,model:l.model,customizable:true,shirt:l.shirt});characters.setAppearance(people[look],l);people[look].name='Rush customer';people[look].visible=false;}return people[look];
 }
 function stage(kind){
  let other=cashier;const was={x:player.position.x,y:player.position.y,z:player.position.z,turn:player.rotation.y,till:cashier.position.x,look:data(player).lookAt,maya:data(cashier).lookAt},eyes=(a,y)=>player.position.clone().set(a.position.x,a.position.y+y,a.position.z);
  if(kind==='order'){put(player,TILL,FRONT,Math.PI);cashier.position.x=TILL;data(player).lookAt=eyes(cashier,1.5);data(cashier).lookAt=eyes(player,1.15);}
  if(kind==='bakery'){const baker=globalThis.mapleBakery.baker();other=baker;put(player,-38,-95.55,Math.PI);data(player).lookAt=eyes(baker,1.5);data(baker).lookAt=eyes(player,1.15);}
  const live=kind==='watch';let status=live?ticketText():null;
  window.partyTalk={live,view(aspect){
    // The panel changes by itself when the order moves on.
    if(live&&status!==ticketText()){status=ticketText();queueMicrotask(()=>window.partyTalk?.live&&window.showCafeTicket());}
    const w=aspect<.9?TALL[kind]:VIEWS[kind],wide=Math.tan(w.fov*Math.PI/360)*1.5;return {position:w.from,target:w.to,fov:aspect<.9||aspect>=1.5?w.fov:Math.min(78,2*Math.atan(wide/aspect)*180/Math.PI),focus:w.focus};},
   end(){
    if(!live){put(player,was.x,was.z,was.turn);cashier.position.x=was.till;data(player).lookAt=was.look;data(cashier).lookAt=was.maya;if(other!==cashier)data(other).lookAt=null;characters.setActivity(player,'idle');}
   }};
  modal.classList.add('party-talk','at-counter');
 }
 function ticketText(){const p=game.city().cafeService?.pending;return p?p.status+':'+ahead():'';}
 function ahead(){const p=game.city().cafeService?.pending;return p?.status==='queued'?Math.max(0,cafeActivity.queue.findIndex(q=>q.player&&q.ticket===p.ticket))+1:0;}

 // Panels over the hands view, like ringing up an order.
 const panel=html=>{game.show(html);const h=game.hands;window.partyTalk={live:false,view:()=>({...h.camera(),focus:3}),end(){}};modal.classList.add('party-talk','at-counter');};
 const work=game.hands?createCafeHands({game,hands:game.hands,guest,looks:LOOKS.length,picture:foodPicture,root:cafeActivity.root,panel}):null;
 return {picture:foodPicture,panel,guest,looks:LOOKS.length,stage,work,enter:()=>work?.enter(),answer:r=>work?.answer(r),pause:()=>work?.pause(),
  // Views for the ordinary menu and ticket panels.
  face(kind){const here=kind==='bakery'?civicWorld.bakeryInside(player.position)&&globalThis.mapleBakery?.baker():civicWorld.cafeInside(player.position);if(here&&!data(player).seated)stage(kind);},ahead};
}
