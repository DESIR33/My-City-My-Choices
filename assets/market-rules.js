// Maple Market: what it sells, where everything stands, the customers at the checkout, and shopping there.
// Rules and layout only. maple-market.js builds the store and market-hands.js lets the player shop and work in it.
import {scaled,TOWN} from './economy.js';
import {createRng} from './learning/rng.js';
export const MARKET=Object.freeze({x:-18,z:-90,entry:Object.freeze({x:-18,z:-78}),counter:Object.freeze({x:-21.4,z:-83.6})});
// Prices are Sprout money, like the cafe's. `size` says how much is in a pack where there are two to choose from.
const P=(id,name,price,shelf,z,extra={})=>Object.freeze({id,name,price,shelf,z,...extra});
export const GOODS=Object.freeze([
 P('bread','Bread',125,'west',-94.3),P('cereal','Cereal',150,'west',-92.1,{kind:'cereal',size:4,unit:'servings'}),P('cerealbig','Family cereal',250,'west',-89.9,{kind:'cereal',size:8,unit:'servings'}),
 P('pasta','Pasta',75,'aWest',-93.75),P('rice','Rice',100,'aWest',-90.45),P('soup','Tomato soup',50,'aEast',-93.75),P('cookies','Cookies',125,'aEast',-90.45),
 P('juice','Orange juice',100,'bWest',-93.75,{kind:'juice',size:4,unit:'cups'}),P('juicebig','Big orange juice',175,'bWest',-90.45,{kind:'juice',size:8,unit:'cups'}),P('towels','Paper towels',125,'bEast',-93.75),P('soap','Dish soap',100,'bEast',-90.45),
 P('milk','Milk',150,'fridge',-94.2),P('eggs','Eggs',175,'fridge',-91.8),P('cheese','Cheese',200,'fridge',-89.4),P('yogurt','Yogurt',100,'fridge',-87),
 P('apples','Apples',150,'produce',-84.2,{x:-15.6}),P('bananas','Bananas',100,'produce',-84.2,{x:-14.4}),P('carrots','Carrots',75,'produce',-84.2,{x:-13.2}),
]);
export const good=id=>GOODS.find(g=>g.id===id);
export const goodPrice=id=>scaled(good(id).price,'food',TOWN);
// The faces the goods look out from: x of the shelf front, which way it faces, and how long one product's stretch is.
export const SHELVES=Object.freeze({west:{x:-24.12,face:1,long:2.1},aWest:{x:-20.65,face:-1,long:3.2},aEast:{x:-19.75,face:1,long:3.2},bWest:{x:-16.35,face:-1,long:3.2},bEast:{x:-15.45,face:1,long:3.2},fridge:{x:-12.05,face:-1,long:2.3},produce:{x:0,face:0,long:1.1}});
export const spotOf=id=>{const g=good(id),s=SHELVES[g.shelf];return g.shelf==='produce'?{at:[g.x,1.2,g.z],stand:[g.x,-85.9]}:{at:[s.x,1.3,g.z],stand:[s.x+s.face*1.05,g.z]};};
// Solid pieces, for walking around: [x, z, width, depth].
export const MARKET_SOLIDS=Object.freeze([[-24.4,-92.1,.6,6.7],[-20.2,-92.1,.9,6.7],[-15.9,-92.1,.9,6.7],[-11.7,-90.6,.75,9.7],[-14.4,-84.2,3.7,1.2],[-22.6,-83.6,.9,3.4],[-21.6,-99.15,2.6,1]]);
// Where a shopper may walk, and where the person at the checkout may stand.
const R=(minX,maxX,minZ,maxZ)=>Object.freeze({minX,maxX,minZ,maxZ});
export const MARKET_FLOOR=Object.freeze([R(-21.4,-16.9,-88.3,-80.8),R(-23.9,-12.5,-88.3,-85.5),R(-21.4,-12,-82.9,-80.8),R(-23.6,-21.2,-98.1,-85.5),R(-19.2,-16.9,-98.1,-85.5),R(-14.9,-12.55,-98.1,-85.5),R(-23.8,-12.3,-98.1,-96.1)]);
export const STAFF_FLOOR=Object.freeze([...MARKET_FLOOR,R(-23.95,-23.45,-87,-82.05)]);

export const basketTotal=(basket,price=goodPrice)=>basket.reduce((n,id)=>n+price(id),0);
// What buying something does at home.
export const PANTRY=Object.freeze({apples:'apple',yogurt:'yogurt',cheese:'sandwich'});

// Who comes to the checkout in the morning. `price` is what the owner asks and `stock` what is on the shelves: whatever
// a customer looked for and did not find is listed in `short`. `tier` only decides how much there is to scan and count.
export const MARKET_PEOPLE=Object.freeze(['Nora','Sam','Lily','Mr. Reed']);
// The first customer of a new owner (`easy`) wants two things, and finds both.
export function marketCustomer({day,index,tier,price=goodPrice,stock,easy=false}){
 const rng=createRng(`market-customer:${day}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),wish=rng.shuffle(GOODS.map(g=>g.id).filter(id=>!easy||!stock||stock[id]>0)).slice(0,easy?2:tier==='sprout'?n(2,3):tier==='builder'?n(3,4):n(4,5));
 if(tier!=='sprout'&&!easy)wish.splice(1,0,wish[0]);const left={...stock},items=wish.filter(id=>!stock||(left[id]||0)>0&&left[id]--),short=[...new Set(wish.filter(id=>!items.includes(id)))];
 const total=basketTotal(items,price),step=total<1500?500:1000,paid=Math.ceil((total+1)/step)*step,look=(index+day)%MARKET_PEOPLE.length;
 return {name:MARKET_PEOPLE[look],look,items,short,total,paid,change:paid-total};
}
// The saved part of shopping: what was spent, and the last receipts.
export const freshMarket=()=>({spent:0,receipts:[]});
export function restoreMarket(saved){
 const s=freshMarket();if(!saved||typeof saved!=='object')return s;const whole=(v,hi=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=hi;if(whole(saved.spent))s.spent=saved.spent;
 for(const r of Array.isArray(saved.receipts)?saved.receipts.slice(-30):[])if(r&&whole(r.day,1e5)&&whole(r.price)&&r.price>0&&whole(r.items,60)&&r.items>0)s.receipts.push({day:r.day,price:r.price,items:r.items});
 return s;
}
export function buyGroceries(state,wallet,basket,day){
 const total=basketTotal(basket);if(!basket.length)return {ok:false,reason:'Your basket is empty.'};if(!Number.isSafeInteger(wallet)||wallet<total)return {ok:false,reason:'That is more than you have in your wallet. Put something back.'};
 const m=state.market||freshMarket();return {ok:true,total,wallet:wallet-total,state:{...state,market:{spent:m.spent+total,receipts:[...m.receipts,{day,price:total,items:basket.length}].slice(-30)}}};
}
