// Connects the finished Maple Bakery with the morning its owner works by hand; see bakery-hands.js.
// `game` is the same bridge to the wallet, learning record and panels that cafe-counter.js uses.
import {foodPicture} from './cafe-counter.js';
import {createBakeryHands} from './bakery-hands.js';
export function createBakeryCounter(game){
 let work=null;
 // The bakery's kitchen and people are made with the room, a little later than this.
 const ready=()=>{const shop=globalThis.mapleBakery;if(!work&&game.hands&&shop?.kitchen)work=createBakeryHands({game,hands:game.hands,guest:game.guest,looks:game.looks,picture:foodPicture,root:shop.root,kitchen:shop.kitchen,people:shop.people,panel:game.panel});return work;};
 return {get work(){return ready();},enter:()=>ready()?.enter(),choose:id=>work?.choose(id),answer:r=>work?.answer(r),pause:()=>work?.pause()};
}
