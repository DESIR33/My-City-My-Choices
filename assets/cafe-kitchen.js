// How everything on the Maple Cafe menu is made by hand, one station after another. Rules only; cafe-hands.js shows it.
// Whatever is in the player's hands is {id, left}: what it will become and the stations it still has to visit.
export const KITCHEN=Object.freeze({
 coffee:{base:'mug',left:['brew']},
 espresso:{base:'small',left:['shot']},
 latte:{base:'big',left:['shot','milk']},
 cocoa:{base:'red',left:['milk','choc','cream']},
 juice:{base:'glass',left:['squeeze','squeeze','squeeze']},
 fruit:{base:'bowl',left:['berry','blue','orange'],any:true},
 sandwich:{base:'bread',left:['cheese','bread','grill']},
});
export const BASES=Object.freeze(Object.fromEntries(Object.entries(KITCHEN).map(([id,r])=>[r.base,id])));
// Stations that pour, so the player has to stop at the line.
export const POURS=Object.freeze({brew:{label:'Coffee',time:3.4},shot:{label:'Espresso',time:2.6},milk:{label:'Warm milk',time:3}});
export const LINE=Object.freeze({from:.74,to:.95});
export const STEP_WORDS=Object.freeze({mug:'Take a mug',small:'Take a small cup',big:'Take a big cup',red:'Take a red mug',glass:'Take a glass',bowl:'Take a bowl',bread:'Put down the bread',
 brew:'Pour coffee to the line',shot:'Pull the espresso to the line',milk:'Pour warm milk to the line',choc:'Spoon in the cocoa',cream:'Add the cream',squeeze:'Squeeze an orange',berry:'Add strawberries',blue:'Add blueberries',orange:'Add orange slices',cheese:'Add the cheese',grill:'Grill both sides until golden'});
export const take=base=>BASES[base]?{id:BASES[base],left:[...KITCHEN[BASES[base]].left]}:null;
export const ready=held=>!!held&&!held.burnt&&!held.left.length;
export const nextStep=held=>held?.left[0]??null;
// The result of using a station: {held} when it went well, or {no} with something kind to say.
export function useStation(held,station){
 if(!held)return {no:station==='grill'?'Make a cheese sandwich to put on the grill.':'Your hands are empty. Take a cup, a glass, a bowl or some bread first.'};
 if(held.burnt)return {no:'That one is burnt. Put it in the bin and try again.'};
 const r=KITCHEN[held.id],i=r.any?held.left.indexOf(station):held.left[0]===station?0:-1;
 if(i<0)return {no:!held.left.length?'This is ready. Bring it to the customer.':r.left.includes(station)?'Not yet. '+STEP_WORDS[held.left[0]]+' first.':'That does not go in here.'};
 return {held:{...held,left:held.left.filter((_,k)=>k!==i)}};
}
// The grill: one side, turn it over, the other side. Seconds are generous, and the youngest cannot burn anything.
export const GRILL=Object.freeze({gold:4.5,burn:Object.freeze({sprout:Infinity,builder:15,planner:11})});
export const freshGrill=()=>({side:0,t:0,burnt:false});
export function heat(grill,dt,tier){const t=grill.t+dt;return {...grill,t,burnt:grill.burnt||t>(GRILL.burn[tier]??GRILL.burn.builder)};}
export const isGolden=grill=>!!grill&&!grill.burnt&&grill.t>=GRILL.gold;
export const flip=grill=>({side:1,t:0,burnt:grill.burnt});
