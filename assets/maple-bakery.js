// The finished Maple Bakery and the people in it; see maple-shop.js.
import * as THREE from 'three';
import {createMapleShop} from './maple-shop.js';
import {createBakeryPeople} from './bakery-people.js';
import {createBakeryKitchen} from './bakery-hands.js';
import {BAKERY_LIGHT} from './bakery-light.js';
export function createMapleBakery({civicWorld,cafeActivity,...game}){
 // Loose things in the room: the kitchen's tools and whatever a morning of baking puts down.
 const root=new THREE.Group();root.name='Maple Bakery service';game.scene.add(root);
 const people=createBakeryPeople({...game,civicWorld,cafeActivity}),shop=createMapleShop({...game,id:'bakery',name:'Maple Bakery',at:{x:-42,z:-88},light:BAKERY_LIGHT,furniture:civicWorld.furniture,
  inside:p=>civicWorld.bakeryInside(p),classic:[...civicWorld.bakeryClassic,...cafeActivity.bakeryClassic],root,onLit:()=>cafeActivity.setStoredLight(true,'bakery')});
 const kitchen=shop.group?createBakeryKitchen(root):null;
 // An owned bakery shows what is left on its trays.
 return {...shop,people,root,kitchen,stock(shelf){for(const id in kitchen?.trays||{})kitchen.trays[id].userData.show(shelf?Math.min(12,shelf[id]||0):9);},baker:people.baker,handOver:people.handOver,update(player,sample,rain,dt=0){people.update(dt,player.position);shop.update(player,sample,rain);root.visible=!shop.group||shop.group.visible;}};
}
