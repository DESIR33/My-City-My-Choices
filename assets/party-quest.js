// The Maple School dance: the invitation, the four short talks and what each reply leads to.
// Pure rules. The state lives inside the saved errands (city-errands.js); index.html moves the money.
import {scaled} from './economy.js';
import {CLOTHES} from './wardrobe.js';
export const PARTY_ITEM='ribbon-rose';
// Every reply is a good one. Each has a single result: `pay` in Sprout cents, `item`, or `remember`,
// a kind thing the host brings up at the end. `again` replaces the item once she owns it.
export const PARTY_TALKS=Object.freeze([
 {id:'clara',name:'Clara',role:'Your host',line:'You came! And look at that gown. What do you think of our hall?',replies:[
  {id:'lights',text:'The lights are beautiful!',answer:'Thank you! I hung every single one on a very tall ladder.',remember:'You noticed the lights I hung.'},
  {id:'help',text:'Can I help with anything?',answer:'Yes! You put the last chairs out. Helpers earn a tip here.',pay:50}]},
 {id:'theo',name:'Theo',role:'At the piano',line:'Oh no, my sheet music fell all over the floor!',replies:[
  {id:'pick',text:'I’ll pick them up',answer:'Every page is back. That was real work, so here is your share.',pay:50},
  {id:'choose',text:'Let’s choose songs together',answer:'Good ear! The next song is your pick.',remember:'You helped Theo choose the songs.'}]},
 {id:'ivy',name:'Ivy',role:'First time here',line:'Hi. I came on my own. I don’t know anybody yet.',replies:[
  {id:'sit',text:'Can I sit with you?',answer:'Please do. It’s much nicer with two.',remember:'You kept Ivy company.'},
  {id:'walk',text:'Let’s look around together!',answer:'That was fun! I brought two ribbons. This one is for you.',item:PARTY_ITEM,
   again:{answer:'I wore my ribbon again so we could match!',remember:'You showed Ivy around, again.'}},
  {id:'meet',text:'Come and meet Clara!',answer:'She’s so nice! Now I know two people.',remember:'You introduced Ivy to me.'}]},
 {id:'bell',name:'Mrs. Bell',role:'Banquet table',line:'Your ticket won the raffle! There is a small cash prize. What would you like to do?',replies:[
  {id:'keep',text:'Save all of it',answer:'A saver! It goes in your envelope.',pay:100},
  {id:'split',text:'Keep half, give half',answer:'Half for you and half for the class trip. Nicely split.',pay:50},
  {id:'give',text:'Give it to the class trip',answer:'The whole class will thank you on the bus.',remember:'You gave your prize to the class trip.'}]}
]);
export const partyPay=(reply,tier)=>scaled(reply.pay,'courier',tier);
const talkOf=id=>PARTY_TALKS.find(t=>t.id===id),replyOf=(id,reply)=>talkOf(id)?.replies.find(r=>r.id===reply);
const isGown=id=>!!CLOTHES.find(i=>i.id===id)?.gown,validDay=d=>Number.isSafeInteger(d)&&d>0&&d<100000;
export const ownsGown=wardrobe=>wardrobe.owned.some(isGown);
export const wearsGown=wardrobe=>isGown(wardrobe.equipped.dress);

export function freshParty(){return {invited:false,active:null,receipts:[]};}
function cleanVisit(v){
 if(!validDay(v?.day))return null;const choices={};
 for(const t of PARTY_TALKS)if(replyOf(t.id,v.choices?.[t.id]))choices[t.id]=v.choices[t.id];
 return {day:v.day,choices};
}
export function restoreParty(saved){
 const state=freshParty();if(!saved||typeof saved!=='object')return state;
 for(const r of Array.isArray(saved.receipts)?saved.receipts:[]){const visit=cleanVisit(r);if(visit&&!state.receipts.some(x=>x.day===visit.day))state.receipts.push(visit);}
 state.receipts=state.receipts.slice(-60);
 const active=cleanVisit(saved.active);if(active&&active.day>lastDay(state))state.active=active;
 state.invited=saved.invited===true||!!state.active;return state;
}
const lastDay=state=>state.receipts.reduce((n,r)=>Math.max(n,r.day),0);
export function invite(state,{day,gown}){return state.invited||!gown||day<=lastDay(state)?state:{...state,invited:true};}
export function enterParty(state,{day,gown}){
 if(!state.invited)return {ok:false,state,reason:'The hall is quiet today.'};
 if(!gown)return {ok:false,needsGown:true,state,reason:'Our guest of honor wears a gown.'};
 return {ok:true,state:state.active?state:{...state,active:{day,choices:{}}}};
}
export function answerParty(state,id,reply){
 const chosen=replyOf(id,reply);if(!state.active||!chosen||state.active.choices[id])return {ok:false,state};
 return {ok:true,reply:chosen,state:{...state,active:{...state.active,choices:{...state.active.choices,[id]:reply}}}};
}
export const partyDone=state=>!!state.active&&PARTY_TALKS.every(t=>state.active.choices[t.id]);
// One step closes the visit and says what it earned, so a reload can never pay for it again.
export function finishParty(state,{hasItem=false}={}){
 if(!partyDone(state))return {ok:false,state};
 const {day,choices}=state.active,chosen=PARTY_TALKS.map(t=>replyOf(t.id,choices[t.id]));
 const results=chosen.map(r=>r.item&&hasItem?r.again:r);
 return {ok:true,pay:results.reduce((n,r)=>n+(r.pay?partyPay(r):0),0),item:results.find(r=>r.item)?.item??null,remembered:results.filter(r=>r.remember).map(r=>r.remember),
  state:{invited:false,active:null,receipts:[...state.receipts,{day,choices}].slice(-60)}};
}
export function partySteps(state,gown){
 if(!state.invited)return [];const met=state.active?Object.keys(state.active.choices).length:0;
 return [
  {id:'dress',done:gown,text:'Put on a gown'},
  {id:'arrive',done:gown&&!!state.active,text:'Go to Maple Hall, next to Thread & Sole'},
  {id:'talk',done:partyDone(state),text:'Talk to the guests ('+met+' of '+PARTY_TALKS.length+')'},
  {id:'photo',done:false,text:'Take a photo with Clara'}
 ];
}
