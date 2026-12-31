// A shift at the Maple Cafe counter: a few customers, each with an order to take, something to make, a total and
// change. Rules only; cafe-counter.js shows it. What a customer wants is worked out from the day, so a reload
// carries on with the same person. Nothing here stores money, only how it went, so a change of age tier is safe.
import {scaled,changeDenominations} from './economy.js';
import {CAFE_MENU,menuPrice,freshShift,restoreShift} from './city-rules.js';
import {createRng} from './learning/rng.js';
export {freshShift,restoreShift};
export const SHIFT_LENGTH=Object.freeze({sprout:3,builder:4,planner:4});
export const SHIFT_PEOPLE=Object.freeze(['Nora','Sam','Lily','Mr. Reed']);
const WAGE=150,TIP=25,NEAT_TIP=50;
export const SAID=Object.freeze({coffee:'a coffee',espresso:'an espresso',latte:'a latte',fruit:'a fruit bowl',juice:'an orange juice',sandwich:'a grilled cheese',cocoa:'a hot chocolate'});
export const RECIPES=Object.freeze({
 coffee:['Grind the beans','Brew the coffee','Pour it into a mug'],
 espresso:['Grind the beans','Press them flat','Pull the shot'],
 latte:['Pull a shot of espresso','Steam the milk','Pour a milk heart on top'],
 fruit:['Wash the fruit','Slice it','Fill the bowl'],
 juice:['Wash the oranges','Squeeze them','Pour the juice'],
 sandwich:['Butter the bread','Put cheese inside','Grill it until golden'],
 cocoa:['Warm the milk','Stir in the cocoa','Top it with cream'],
});
// Orders that come to whole dollars, for the youngest while they learn to count change.
const WHOLE=[['coffee'],['sandwich'],['juice','fruit'],['coffee','sandwich'],['latte','juice'],['espresso','fruit']];
const MONEY=changeDenominations('sprout'),pick=ids=>ids.map(id=>MONEY.find(d=>d.id===id));
export const shiftMoney=(tier,level=1)=>pick(tier==='planner'?['nickel','dime','quarter','bill1','bill5','bill10']:tier==='builder'?['quarter','bill1','bill5','bill10']:level>2?['nickel','dime','quarter','bill1','bill5']:['quarter','bill1','bill5']);
export function shiftCustomer({day,index,tier,level}){
 const rng=createRng(`cafe-shift:${day}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),young=tier==='sprout',items=CAFE_MENU.map(m=>m.id);
 const order=young&&level<=2?createRng('cafe-shift:'+day).shuffle(WHOLE)[index].slice():rng.shuffle(items).slice(0,young?1:tier==='planner'?n(2,3):2);
 const full=order.reduce((sum,id)=>sum+menuPrice(CAFE_MENU.find(m=>m.id===id),tier),0),off=tier==='planner'&&index%2===1?10:0,total=Math.round(full*(100-off)/100);
 // Customers hand over the bills people really carry.
 const step=young||level<=2?500:level===3?1000:2000,paid=Math.ceil((total+1)/step)*step;
 const words=order.map(id=>SAID[id]),list=words.length>2?words.slice(0,-1).join(', ')+' and '+words.at(-1):words.join(' and '),not=young?null:rng.shuffle(items.filter(id=>!order.includes(id)))[0];
 const line=young?'Hi! May I have '+list+', please?':n(0,1)?'I nearly asked for '+SAID[not]+'. But today I would like '+list+', please.':'Could I get '+list+'? No '+SAID[not].replace(/^an? /,'')+' today, thank you.';
 return {name:SHIFT_PEOPLE[(index+day)%SHIFT_PEOPLE.length],look:(index+day)%SHIFT_PEOPLE.length,items:order,make:order[0],full,off,total,paid,change:paid-total,line};
}
// What the player still has to do for this customer. The register adds up for the youngest.
export const shiftSteps=(customer,tier)=>tier==='sprout'?['order','make','change']:['order','make','total','change'];
export const shiftDone=(shift,day)=>shift.receipts.some(r=>r.day===day);
export function startShift(shift,{day,level}){
 if(shift.active)return {ok:true,state:shift};if(shiftDone(shift,day))return {ok:false,state:shift,reason:'You worked your shift today. Maya needs you again next business day.'};
 return {ok:true,state:{...shift,active:{day,index:0,level:Math.max(1,Math.min(5,level||1)),step:0,neat:0,misses:0}}};
}
export const missShift=shift=>shift.active?{...shift,active:{...shift.active,misses:shift.active.misses+1}}:shift;
// One step further. After the last step the next customer comes, and after the last customer the shift is over.
export function advanceShift(shift,tier,level){
 const a=shift.active;if(!a)return {state:shift};const steps=shiftSteps(null,tier);
 if(a.step<steps.length-1)return {state:{...shift,active:{...a,step:a.step+1}}};
 const neat=a.neat+(a.misses?0:1),served=a.index+1;
 if(served<SHIFT_LENGTH[tier])return {state:{...shift,active:{...a,index:served,step:0,neat,misses:0,level:Math.max(1,Math.min(5,level||a.level))}},served:true};
 const receipt={day:a.day,served,neat};return {state:{active:null,receipts:[...shift.receipts,receipt].slice(-30)},served:true,receipt};
}
export const shiftWage=tier=>scaled(WAGE,'courier',tier);
export const shiftTip=(neat,tier)=>scaled(neat?NEAT_TIP:TIP,'food',tier);
export const shiftTips=({served,neat},tier)=>neat*shiftTip(true,tier)+(served-neat)*shiftTip(false,tier);
