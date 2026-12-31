// The finished Maple Bakery and the people in it; see maple-shop.js.
import {createMapleShop} from './maple-shop.js';
import {createBakeryPeople} from './bakery-people.js';
import {BAKERY_LIGHT} from './bakery-light.js';
export function createMapleBakery({civicWorld,cafeActivity,...game}){
 const people=createBakeryPeople({...game,civicWorld,cafeActivity}),shop=createMapleShop({...game,id:'bakery',name:'Maple Bakery',at:{x:-42,z:-88},light:BAKERY_LIGHT,furniture:civicWorld.furniture,
  inside:p=>civicWorld.bakeryInside(p),classic:[...civicWorld.bakeryClassic,...cafeActivity.bakeryClassic],root:null,onLit:()=>cafeActivity.setStoredLight(true,'bakery')});
 return {...shop,people,baker:people.baker,handOver:people.handOver,update(player,sample,rain,dt=0){people.update(dt,player.position);shop.update(player,sample,rain);}};
}
