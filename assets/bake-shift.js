// A baking shift at Maple Bakery: three batches, each with a recipe to scale, ingredients to measure and an oven to
// time. Rules only; bakery-counter.js shows it. As at the cafe, each batch is worked out from the day, so a reload
// carries on with the same one, and nothing here stores money.
import {createRng} from './learning/rng.js';
import {shiftDone,missShift} from './cafe-shift.js';
import {cupText} from './learning/generators/kitchen.js';
export const BATCHES=3,BAKE_STEPS=Object.freeze(['measure','oven']),CARD_FOR=6,JUG=48;
// Every amount is a whole number of twelfths of a cup, so halves, thirds and quarters stay exact.
export const CUPS=Object.freeze([{value:12,name:'1 cup'},{value:6,name:'½ cup'},{value:4,name:'⅓ cup'},{value:3,name:'¼ cup'}]);
const cups=values=>CUPS.filter(c=>values.includes(c.value));
export const bakeCups=(tier,level=1)=>cups(tier==='sprout'?(level>2?[12,6,3]:[12,6]):tier==='builder'&&level<=2?[12,6,3]:[12,6,4,3]);
export const BAKED=Object.freeze({roll:'bread rolls',croissant:'croissants',muffin:'blueberry muffins'});
// The card, for six.
const CARDS={
 sprout:{roll:{flour:12,milk:6},croissant:{flour:12,butter:6},muffin:{flour:18,blueberries:6}},
 builder:{roll:{flour:18,milk:6,butter:3},croissant:{flour:12,milk:6,butter:6},muffin:{flour:12,milk:9,blueberries:6}},
 planner:{roll:{flour:24,milk:8,butter:4},croissant:{flour:30,milk:6,butter:12},muffin:{flour:18,milk:6,blueberries:12}}
};
const TIMES={sprout:[2],builder:[2,.5,3],planner:[1.5,.5,2.5]};
export function canMeasure(amount,tools){const ok=[true];for(let v=1;v<=amount;v++)ok[v]=tools.some(c=>v>=c.value&&ok[v-c.value]);return Number.isInteger(amount)&&amount>0&&!!ok[amount];}
export function bakeBatch({day,index,tier,level}){
 const key=`bake-shift:${day}`,rng=createRng(`${key}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),make=createRng(key).shuffle(Object.keys(BAKED))[index%BATCHES],tools=bakeCups(tier,level),card=Object.entries(CARDS[tier][make]);
 // The rolls only come out even with the usual sum, so the other two take a different one and every shift mixes them.
 const [usual,...others]=TIMES[tier],order=make==='roll'?[usual]:[...rng.shuffle(others),usual];
 // The youngest bake the first batch straight from the card.
 const times=tier==='sprout'&&index===0?1:order.find(f=>card.every(([,v])=>v*f<=JUG&&canMeasure(v*f,tools)));
 const trays=tier==='planner'?2:1,bake=tier==='sprout'?30:tier==='builder'?5*n(3,5):5*n(3,5),start=tier==='sprout'?60*n(8,11):tier==='builder'?60*n(8,11)+5*n(6,10):60*n(8,11)+5*n(4,11);
 return {make,name:BAKED[make],tools,times,count:CARD_FOR*times,parts:card.map(([id,amount])=>({id,card:amount,need:amount*times})),oven:{start,bake,trays,out:start+bake*trays}};
}
const AS_MUCH={.5:'half as much',1.5:'one and a half times as much',2:'2 times as much',2.5:'two and a half times as much',3:'3 times as much'};
export function measureHint(batch,part,given,misses){
 const {card,need}=part,way=given<need?'Not enough yet. ':'A bit too much. ';
 if(misses<2)return way+(batch.times===1?'Look at the card for '+part.id+'.':'The card is for '+CARD_FOR+' and we are baking '+batch.count+'. That is '+AS_MUCH[batch.times]+'.');
 if(batch.times===1)return way+'The card says '+cupText(card)+'.';
 const whole=Math.floor(batch.times),half=batch.times%1?'half of '+cupText(card)+' is '+cupText(card/2):'';
 if(!whole)return way+half[0].toUpperCase()+half.slice(1)+'.';
 const sum=[...Array(whole).fill(card),...(half?[card/2]:[])];return way+(half?half[0].toUpperCase()+half.slice(1)+'. ':'')+sum.map(v=>cupText(v)).join(' + ')+' makes '+cupText(need)+'.';
}
export function startBake(shift,{day,level}){
 if(shift.active)return {ok:true,state:shift};if(shiftDone(shift,day))return {ok:false,state:shift,reason:'You baked your batches today. The oven is yours again next business day.'};
 return {ok:true,state:{...shift,active:{day,index:0,level:Math.max(1,Math.min(5,level||1)),step:0,neat:0,misses:0}}};
}
export function advanceBake(shift,level){
 const a=shift.active;if(!a)return {state:shift};if(a.step<BAKE_STEPS.length-1)return {state:{...shift,active:{...a,step:a.step+1}}};
 const neat=a.neat+(a.misses?0:1),served=a.index+1;
 if(served<BATCHES)return {state:{...shift,active:{...a,index:served,step:0,neat,misses:0,level:Math.max(1,Math.min(5,level||a.level))}},served:true};
 const receipt={day:a.day,served,neat};return {state:{active:null,receipts:[...shift.receipts,receipt].slice(-30)},served:true,receipt};
}
export {missShift as missBake,shiftDone as bakeDone};
