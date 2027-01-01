import {setEconomyTier} from '../assets/economy.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {freshErrand,restoreErrand,readJobBoard,wearOutfit,clockInForJob} from '../assets/city-errands.js';
import {PARTY_TALKS,PARTY_ITEM,freshParty,restoreParty,ownsGown,wearsGown,invite,enterParty,answerParty,partyDone,finishParty,partySteps,partyPay} from '../assets/party-quest.js';
import {CLOTHES,freshWardrobe,restoreWardrobe,buyClothes,wearClothing,wardrobeAppearance,ownedGift} from '../assets/wardrobe.js';
setEconomyTier('sprout'); // The amounts below are the catalogue's own, before the town's prices.

const reload=party=>restoreParty(JSON.parse(JSON.stringify(party)));
const attend=(party,day,pick=()=>0)=>{let p=invite(party,{day,gown:true});p=enterParty(p,{day,gown:true}).state;for(const t of PARTY_TALKS)p=answerParty(p,t.id,t.replies[pick(t)].id).state;return p;};

test('The invitation waits for the first gown and arrives once',()=>{
 const w=freshWardrobe();assert.equal(ownsGown(w),false);
 const party=freshParty();assert.equal(invite(party,{day:1,gown:false}),party,'nothing changes without a gown');
 const dress=buyClothes(w,5000,['dress-ruby']).state;assert.equal(ownsGown(dress),false,'a day dress is not a gown');
 const bought=buyClothes(w,5000,['gown-ice']).state;assert.equal(ownsGown(bought),true);assert.equal(wearsGown(bought),true);
 const asked=invite(party,{day:1,gown:true});assert.equal(asked.invited,true);assert.equal(invite(asked,{day:1,gown:true}),asked);
 assert.equal(wearsGown(wearClothing(bought,'starter-top').state),false,'changing into a top takes the gown off');
});

test('The door needs an invitation and a gown that is on',()=>{
 assert.equal(enterParty(freshParty(),{day:1,gown:true}).ok,false);
 const p=invite(freshParty(),{day:1,gown:true}),turned=enterParty(p,{day:1,gown:false});
 assert.equal(turned.ok,false);assert.equal(turned.needsGown,true);assert.equal(turned.state,p);
 const inside=enterParty(p,{day:1,gown:true});assert.equal(inside.ok,true);assert.deepEqual(inside.state.active,{day:1,choices:{}});
});

test('Four short talks, each reply with exactly one good outcome, and the three kinds all appear',()=>{
 assert.equal(PARTY_TALKS.length,4);const kinds=new Set();
 for(const t of PARTY_TALKS){
  assert.ok(t.replies.length>=2&&t.replies.length<=3);assert.ok(t.line.length<=150,t.id);
  for(const r of t.replies){assert.equal([r.pay,r.item,r.remember].filter(Boolean).length,1,t.id+' '+r.id);assert.ok(r.text.length<=45,r.text);assert.ok(r.answer.length<=130,r.answer);kinds.add(r.pay?'pay':r.item?'item':'kind');if(r.item)assert.ok(r.again.remember&&r.again.answer,'a second visit still gets something');}
 }
 assert.deepEqual([...kinds].sort(),['item','kind','pay']);
});

test('An answer counts once and cannot be changed',()=>{
 const t=PARTY_TALKS[1];let p=enterParty(invite(freshParty(),{day:2,gown:true}),{day:2,gown:true}).state;
 p=answerParty(p,t.id,t.replies[0].id).state;const again=answerParty(p,t.id,t.replies[1].id);assert.equal(again.ok,false);assert.equal(again.state,p);
 assert.equal(answerParty(p,'nobody','x').ok,false);assert.equal(answerParty(p,PARTY_TALKS[0].id,'x').ok,false);assert.equal(answerParty(freshParty(),t.id,t.replies[0].id).ok,false);
});

test('Every reply can be reached and pays exactly what it promises, once',()=>{
 for(const t of PARTY_TALKS)for(let i=0;i<t.replies.length;i++){
  const p=attend(freshParty(),1,x=>x===t?i:0),end=finishParty(p,{hasItem:false});assert.equal(end.ok,true);
  const chosen=PARTY_TALKS.map(x=>x.replies[x===t?i:0]);
  assert.equal(end.pay,chosen.reduce((n,r)=>n+(r.pay?partyPay(r):0),0));assert.equal(end.item,chosen.some(r=>r.item)?PARTY_ITEM:null);
  assert.deepEqual(end.remembered,chosen.filter(r=>r.remember).map(r=>r.remember));
  assert.equal(finishParty(end.state,{hasItem:false}).ok,false,'a second finish pays nothing');
 }
});

test('The photo waits until everyone has been talked to',()=>{
 let p=enterParty(invite(freshParty(),{day:1,gown:true}),{day:1,gown:true}).state;assert.equal(partyDone(p),false);assert.equal(finishParty(p,{}).ok,false);
 for(const t of PARTY_TALKS)p=answerParty(p,t.id,t.replies[0].id).state;assert.equal(partyDone(p),true);
});

test('A reload in the middle keeps the answers and lets her back in; after the end it pays nothing more',()=>{
 let p=enterParty(invite(freshParty(),{day:3,gown:true}),{day:3,gown:true}).state;p=answerParty(p,PARTY_TALKS[0].id,PARTY_TALKS[0].replies[1].id).state;
 const back=reload(p);assert.deepEqual(back,p);const inside=enterParty(back,{day:3,gown:true});assert.equal(inside.ok,true);assert.deepEqual(inside.state.active,p.active);
 // The business day may move on before she returns.
 assert.deepEqual(enterParty(back,{day:5,gown:true}).state.active,p.active);
 const end=finishParty(attend(freshParty(),3),{}).state;assert.deepEqual(reload(end),end);assert.equal(finishParty(reload(end),{}).ok,false);
});

test('The party returns on a later day, and the prize is given only once',()=>{
 const walk=t=>Math.max(0,t.replies.findIndex(r=>r.item)),first=finishParty(attend(freshParty(),4,walk),{hasItem:false});assert.equal(first.item,PARTY_ITEM);
 assert.equal(invite(first.state,{day:4,gown:true}).invited,false,'not on the same day');assert.equal(invite(first.state,{day:3,gown:true}).invited,false);
 const next=invite(first.state,{day:5,gown:true});assert.equal(next.invited,true);
 const second=finishParty(attend(next,5,walk),{hasItem:true});assert.equal(second.ok,true);assert.equal(second.item,null);assert.equal(second.state.receipts.length,2);
 assert.ok(second.remembered.includes(PARTY_TALKS.flatMap(t=>t.replies).find(r=>r.item).again.remember));
});

test('Damaged saves never leave the party stuck or pay twice',()=>{
 for(const bad of [null,5,'x',[],{active:7},{active:{day:-1}},{active:{day:2,choices:{clara:'nope',ghost:'x'}},invited:true},{receipts:[{day:1},{day:1},{day:'x'},null]}]){
  const p=restoreParty(bad);assert.equal(typeof p.invited,'boolean');assert.ok(Array.isArray(p.receipts));assert.equal(new Set(p.receipts.map(r=>r.day)).size,p.receipts.length);if(p.active)assert.deepEqual(p.active.choices,{});
 }
 const paid=restoreParty({receipts:[{day:4,choices:{}}],active:{day:4,choices:{}},invited:true});assert.equal(paid.active,null,'that day is already paid');
});

test('The party is part of the saved errands and leaves the first job alone',()=>{
 assert.deepEqual(freshErrand().party,freshParty());assert.deepEqual(restoreErrand({paid:true}).party,freshParty(),'older saves');
 const p=attend(freshParty(),1),state={...freshErrand(),party:p};assert.deepEqual(restoreErrand(JSON.parse(JSON.stringify(state))).party,p);
 const job=clockInForJob(wearOutfit(readJobBoard(state),'work').state);assert.equal(job.ok,true);assert.equal(job.state.party,p);
});

test('The step list always says what to do next',()=>{
 const next=(p,gown)=>partySteps(p,gown).find(s=>!s.done)?.id;
 let p=freshParty();assert.deepEqual(partySteps(p,false),[]);p=invite(p,{day:1,gown:true});
 assert.equal(next(p,false),'dress');assert.equal(next(p,true),'arrive');p=enterParty(p,{day:1,gown:true}).state;assert.equal(next(p,true),'talk');
 for(const t of PARTY_TALKS)p=answerParty(p,t.id,t.replies[0].id).state;assert.equal(next(p,true),'photo');assert.deepEqual(partySteps(finishParty(p,{}).state,true),[]);
});

test('The ribbon is a gift: never on sale, kept in the wardrobe, worn in place of a hat',()=>{
 const item=CLOTHES.find(i=>i.id===PARTY_ITEM);assert.equal(item.price,0);assert.equal(item.gift,true);assert.equal(item.slot,'hat');
 const w=freshWardrobe();assert.equal(buyClothes(w,99999,[PARTY_ITEM]).ok,false);assert.equal(wearClothing(w,PARTY_ITEM).ok,false);
 const got=ownedGift(w,PARTY_ITEM);assert.equal(got.owned.filter(i=>i===PARTY_ITEM).length,1);assert.equal(ownedGift(got,PARTY_ITEM),got);assert.equal(ownedGift(w,'gown-ice'),w,'only gifts');
 assert.equal(got.equipped.hat,PARTY_ITEM);const look=wardrobeAppearance(got);assert.equal(look.wardrobe.hat,false);assert.equal(look.ribbon,item.color);
 const hatted=ownedGift(buyClothes(w,5000,['hat']).state,PARTY_ITEM);assert.equal(hatted.equipped.hat,'hat','her own hat stays on');assert.equal(wardrobeAppearance(hatted).ribbon,null);
 assert.deepEqual(restoreWardrobe(JSON.parse(JSON.stringify(got))).equipped,got.equipped);
});
