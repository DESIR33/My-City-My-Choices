// The morning at Maple Bakery: three batches, each with a recipe to scale, ingredients to measure and an oven to time,
// and a customer after each. Rules only; bakery-hands.js shows it. As at the cafe, each batch is worked out from the day,
// so a reload carries on with the same one. `tier` is how hard the math is and never changes a price.
import {createRng} from './learning/rng.js';
import {cupText} from './learning/generators/kitchen.js';
import {BAKERY_MENU,menuPrice} from './city-rules.js';
export const BATCHES=3,BAKE_STEPS=Object.freeze(['measure','oven','sell']),CARD_FOR=6,JUG=48;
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
// The biggest cup that still leaves something the cups can measure, or -1 when too much is in already.
export const cupFor=(left,tools)=>tools.findIndex(c=>c.value===left||c.value<left&&canMeasure(left-c.value,tools));
// The owner picks what to bake with `make`.
export function bakeBatch({day,index,tier,level,make:chosen,easy=false}){
 const key=`bake-shift:${day}`,rng=createRng(`${key}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),make=chosen||createRng(key).shuffle(Object.keys(BAKED))[index%BATCHES],tools=bakeCups(tier,level),card=Object.entries(CARDS[tier][make]);
 // The rolls only come out even with the usual sum, so the other two take a different one and every shift mixes them.
 const [usual,...others]=TIMES[tier],order=make==='roll'?[usual]:[...rng.shuffle(others),usual];
 // The first batch in a new bakery is baked straight from the card, and the youngest always start like that.
 const times=easy||tier==='sprout'&&index===0?1:order.find(f=>card.every(([,v])=>v*f<=JUG&&canMeasure(v*f,tools)));
 const trays=tier==='planner'?2:1,bake=tier==='sprout'?30:tier==='builder'?5*n(3,5):5*n(3,5),start=tier==='sprout'?60*n(8,11):tier==='builder'?60*n(8,11)+5*n(6,10):60*n(8,11)+5*n(4,11);
 return {make,name:BAKED[make],tools,times,count:CARD_FOR*times,parts:card.map(([id,amount])=>({id,card:amount,need:amount*times})),oven:{start,bake,trays,out:start+bake*trays}};
}
// Who buys from the batch once it is on the shelf: how many of what, the total, and what they pay with.
export const ONE={roll:'bread roll',croissant:'croissant',muffin:'blueberry muffin'},COUNT=['no','one','two','three','four','five','half a dozen'];
export const SHOPPERS=Object.freeze(['Nora','Sam','Lily','Mr. Reed']);
// `price` is what the owner asks, and `shelf` what there is to sell: whatever is missing is counted in `short`.
export function bakeSale({day,index,tier,level,make:chosen,easy=false,price=id=>menuPrice(BAKERY_MENU.find(m=>m.id===id)),shelf}){
 const {make}=bakeBatch({day,index,tier,level,make:chosen,easy}),rng=createRng(`bake-sale:${day}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),kinds=[make,...rng.shuffle(Object.keys(BAKED).filter(k=>k!==make))].slice(0,easy||tier==='sprout'?1:tier==='builder'?2:n(2,3));
 const wish=kinds.map(id=>({id,n:tier==='sprout'?n(2,4):tier==='builder'?n(1,4):n(2,6)})),items=wish.map(i=>({id:i.id,n:shelf?Math.min(i.n,shelf[i.id]||0):i.n})).filter(i=>i.n),short=wish.filter(i=>!items.some(q=>q.id===i.id)).map(i=>i.id),total=items.reduce((sum,i)=>sum+i.n*price(i.id),0);
 const step=total<1500?500:1000,paid=Math.ceil((total+1)/step)*step,look=(index+day+1)%SHOPPERS.length,words=items.map(i=>(tier==='planner'?COUNT[i.n]:String(i.n))+' '+(i.n===1?ONE[i.id]:BAKED[i.id])),list=words.length>1?words.slice(0,-1).join(', ')+' and '+words.at(-1):words[0];
 return {name:SHOPPERS[look],look,items,short,prices:Object.fromEntries(items.map(i=>[i.id,price(i.id)])),total,paid,change:paid-total,line:'It smells so good in here! May I have '+(list||'something fresh')+', please?'};
}
// What is still wrong in a bag, or null when it is right.
export function bagHint(sale,bag){
 for(const id of Object.keys(BAKED))if(bag[id]&&!sale.items.some(i=>i.id===id))return 'There is no '+ONE[id]+' on the order.';
 for(const {id,n} of sale.items){const have=bag[id]||0;if(have!==n)return have>n?'Too many '+BAKED[id]+'. Count them once more.':have?'Not enough '+BAKED[id]+' yet. Count them once more.':'The '+BAKED[id]+' are missing.';}
 return null;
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
