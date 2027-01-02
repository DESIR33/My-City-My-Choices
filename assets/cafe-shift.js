// The customers of the morning rush at Maple Cafe: who comes, what they ask for, the total and the change. Rules only;
// cafe-hands.js shows it. What a customer wants is worked out from the day, so a reload carries on with the same person.
// `tier` is how hard the reading and counting is. It never changes what anything costs.
import {changeDenominations} from './economy.js';
import {CAFE_MENU,menuPrice} from './city-rules.js';
import {createRng} from './learning/rng.js';
export const SHIFT_PEOPLE=Object.freeze(['Nora','Sam','Lily','Mr. Reed']);
export const SAID=Object.freeze({coffee:'a coffee',espresso:'an espresso',latte:'a latte',fruit:'a fruit bowl',juice:'an orange juice',sandwich:'a grilled cheese',cocoa:'a hot chocolate'});
// Short orders, for the youngest while they learn to count change.
const WHOLE=[['coffee'],['sandwich'],['juice','fruit'],['coffee','sandwich'],['latte','juice'],['espresso','fruit']];
const MONEY=changeDenominations('sprout'),pick=ids=>ids.map(id=>MONEY.find(d=>d.id===id));
export const shiftMoney=(tier,level=1)=>pick(tier==='planner'?['nickel','dime','quarter','bill1','bill5','bill10']:tier==='builder'?['quarter','bill1','bill5','bill10']:level>2?['nickel','dime','quarter','bill1','bill5']:['quarter','bill1','bill5']);
// `price` is what the owner asks for each item, and `skip` holds what this customer could not get.
export function shiftCustomer({day,index,tier,level,price=id=>menuPrice(CAFE_MENU.find(m=>m.id===id)),skip=[],easy=false}){
 const rng=createRng(`cafe-shift:${day}:${index}:${tier}`),n=(a,b)=>a+Math.floor(rng.next()*(b-a+1)),young=tier==='sprout',items=CAFE_MENU.map(m=>m.id);
 // The very first customer in a new shop asks for one simple thing in one plain sentence.
 const order=easy?['coffee']:young&&level<=2?createRng('cafe-shift:'+day).shuffle(WHOLE)[index].slice():rng.shuffle(items).slice(0,young?1:tier==='planner'?n(2,3):2);
 const got=order.filter(id=>!skip.includes(id)),total=got.reduce((sum,id)=>sum+price(id),0);
 // Customers hand over the bills people really carry.
 const step=young||level<=2?500:level===3?1000:2000,paid=Math.ceil((total+1)/step)*step;
 const words=order.map(id=>SAID[id]),list=words.length>2?words.slice(0,-1).join(', ')+' and '+words.at(-1):words.join(' and '),not=young?null:rng.shuffle(items.filter(id=>!order.includes(id)))[0];
 const line=young||easy?'Hi! May I have '+list+', please?':n(0,1)?'I nearly asked for '+SAID[not]+'. But today I would like '+list+', please.':'Could I get '+list+'? No '+SAID[not].replace(/^an? /,'')+' today, thank you.';
 return {name:SHIFT_PEOPLE[(index+day)%SHIFT_PEOPLE.length],look:(index+day)%SHIFT_PEOPLE.length,items:got,total,paid,change:paid-total,line};
}
// What the player still has to do for this customer. The register adds up for the youngest.
export const shiftSteps=(customer,tier)=>tier==='sprout'?['order','make','change']:['order','make','total','change'];
