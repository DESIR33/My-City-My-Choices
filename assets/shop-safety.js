// Tax, insurance and accidents for the shop owner. Rules only, in whole cents. Accidents are worked out from the shop
// and the day, so a reload never changes them, and nothing here looks at age.
import {createRng} from './learning/rng.js';
// Tax: one tenth of what all her shops earned together in five days. Days with a loss count against days with a profit.
export const TAX_DAYS=5,TAX_PART=10,LATE_FEE=.1,JAR_SHARES=Object.freeze([0,10,20]);
export const freshTax=()=>({days:0,made:0,jar:0,share:0,owed:0,paid:0});
// Counted on whole ten dollars, so that a tenth is easy to work out.
export const taxBase=made=>Math.max(0,Math.floor(made/1000)*1000),taxOf=made=>taxBase(made)/TAX_PART;
const USES=['new books for the library','fixing the streets','the fire station','trees and benches for the park','lunches at the school','the street lamps'];
export const taxUse=day=>USES[Math.floor(day/TAX_DAYS)%USES.length];
// One evening: money goes into the jar, and on the fifth evening the tax is paid, first from the jar, then from the
// wallet. What cannot be paid is owed, with a fee, and comes with the next tax.
export function taxEvening(tax,{profit,wallet}){
 const t={...tax,days:tax.days+1,made:tax.made+profit},put=Math.max(0,Math.min(wallet,Math.ceil(Math.max(0,profit)*t.share/1e4)*100));t.jar+=put;let left=wallet-put;
 if(t.days<TAX_DAYS)return {tax:t,put,fromWallet:0,bill:null};
 const due=taxOf(t.made),total=due+t.owed,jar=Math.min(t.jar,total),fromWallet=Math.min(left,total-jar),short=total-jar-fromWallet,fee=short?Math.max(500,Math.round(short*LATE_FEE/100)*100):0;
 return {tax:{...t,days:0,made:0,jar:t.jar-jar,owed:short+fee,paid:t.paid+jar+fromWallet},put,fromWallet,bill:{made:t.made,due,before:tax.owed,total,jar,fromWallet,short,fee}};
}
// Insurance: a fixed amount every day. When something breaks she pays the first part and the insurance pays the rest.
// Over a long time it costs a little more than it pays back. What she buys is not having to pay a lot at once.
export const OWN_PART=5000,PREMIUM=Object.freeze({cafe:2400,bakery:3000,market:2700});
const thing=(id,name,text,cost)=>Object.freeze({id,name,text,cost});
export const ACCIDENTS=Object.freeze({
 cafe:[thing('espresso','the espresso machine','The espresso machine broke down in the night.',34000),thing('pipe','the water pipe','A water pipe burst behind the counter.',26000)],
 bakery:[thing('oven','the oven','The oven broke down in the night.',42000),thing('door','the shop door','A storm broke the glass in the shop door.',30000)],
 market:[thing('freezer','the fridge','The big fridge stopped in the night.',38000),thing('roof','the roof','A storm made a hole in the roof.',28000)],
});
export const SLOW=.55,ACCIDENT_EVERY=12;
// One accident in every twelve days as owner, never in the first five, and only on days without another decision.
export function accidentOn(shop,day,since){
 const n=day-since-5;if(n<0||day%2===0)return null;const k=Math.floor(n/ACCIDENT_EVERY),rng=createRng('accident:'+shop+':'+since+':'+k),from=since+5+k*ACCIDENT_EVERY,odd=[];for(let d=from;d<from+ACCIDENT_EVERY;d++)if(d%2)odd.push(d);
 return odd[Math.floor(rng.next()*odd.length)]===day?ACCIDENTS[shop][Math.floor(rng.next()*ACCIDENTS[shop].length)]:null;
}
export const accident=(shop,id)=>ACCIDENTS[shop].find(a=>a.id===id)||null;
export const repairCost=(shop,broken)=>broken?broken.covered?Math.min(OWN_PART,accident(shop,broken.id).cost):accident(shop,broken.id).cost:0;
export const freshCover=()=>({on:false,paid:0,back:0});
const whole=(v,hi=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=hi;
export function restoreTax(q){const t=freshTax();if(!q||typeof q!=='object')return t;if(whole(q.days,TAX_DAYS-1)&&Number.isSafeInteger(q.made)&&Math.abs(q.made)<1e9){t.days=q.days;t.made=q.made;}for(const k of ['jar','owed','paid'])if(whole(q[k]))t[k]=q[k];if(JAR_SHARES.includes(q.share))t.share=q.share;return t;}
export const restoreCover=q=>({on:q?.on===true,paid:whole(q?.paid)?q.paid:0,back:whole(q?.back)?q.back:0});
export const restoreBroken=(shop,q)=>q&&typeof q==='object'&&accident(shop,q.id)?{id:q.id,covered:q.covered===true,seen:q.seen===true}:null;
