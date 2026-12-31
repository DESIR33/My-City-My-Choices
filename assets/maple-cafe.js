// The finished Maple Cafe; see maple-shop.js.
import {createMapleShop} from './maple-shop.js';
import {CAFE_LIGHT} from './cafe-light.js';
export const createMapleCafe=({civicWorld,cafeActivity,...game})=>createMapleShop({...game,id:'cafe',name:'Maple Cafe',at:{x:-30,z:-34},light:CAFE_LIGHT,furniture:civicWorld.furniture,
 inside:p=>civicWorld.cafeInside(p),classic:[...civicWorld.cafeClassic,...cafeActivity.cafeClassic],root:cafeActivity.root,onLit:()=>cafeActivity.setStoredLight(true)});
