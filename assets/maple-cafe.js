// The finished Maple Cafe; see maple-shop.js.
import {createMapleShop} from './maple-shop.js';
import {CAFE_LIGHT} from './cafe-light.js';
import {bakerClothes,bodyFront} from './bakery-people.js';
import {createCafeKitchen} from './cafe-hands.js';
export function createMapleCafe({civicWorld,cafeActivity,...game}){
 const shop=createMapleShop({...game,id:'cafe',name:'Maple Cafe',at:{x:-30,z:-34},light:CAFE_LIGHT,furniture:civicWorld.furniture,
 inside:p=>civicWorld.cafeInside(p),classic:[...civicWorld.cafeClassic,...cafeActivity.cafeClassic],root:cafeActivity.root,onLit:()=>cafeActivity.setStoredLight(true)});
 if(shop.group)shop.kitchen=createCafeKitchen(cafeActivity.root);
 // The cashier's apron is measured the first time she stands still with her arms down.
 const {update}=shop,maya=cafeActivity.cashier;let dressed=false;
 return Object.assign(shop,{update(player,...rest){update.call(shop,player,...rest);if(dressed||!maya||!maya.visible)return;const data=maya.userData.character,worn=data?.accessories;
  if(!worn||!data.visual||(data.activity?.type??'idle')!=='idle'||Math.hypot(player.position.x-maya.position.x,player.position.z-maya.position.z)>25)return;dressed=true;worn.torso.add(bakerClothes(bodyFront(data.visual,worn.torso),{cloth:0x5a4334,trim:0xa98a58}).apron);}});
}
