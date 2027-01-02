// What gets dirty in a shop and what that does. Mess comes from real things: empty boxes from deliveries, spills and
// crumbs from the customers of the day, and a trash bag once enough people came. It is saved as a list of names like
// "spot-2", so the same spill lies in the same place after a reload. Helpers clean some of it every night.
import {createRng} from './learning/rng.js';
export const SLOTS=Object.freeze({cafe:{box:4,spot:5,wipe:4,bag:1},bakery:{box:4,spot:5,wipe:4,bag:1},market:{box:4,spot:5,wipe:2,bag:1}});
export const HELPER_CLEANS=5,SHINE=.04,KINDS=Object.freeze({box:['empty box','empty boxes'],spot:['spill','spills'],wipe:['dirty table','dirty tables'],bag:['full trash bag','full trash bags']});
export const kindOf=id=>id.split('-')[0];
const slots=(shop,kind)=>Array.from({length:SLOTS[shop][kind]},(_,i)=>kind+'-'+i),order=Object.keys(KINDS),sorted=list=>[...new Set(list)].sort((a,b)=>order.indexOf(kindOf(a))-order.indexOf(kindOf(b))||a.localeCompare(b));
export function restoreMess(shop,saved){const ok=order.flatMap(k=>slots(shop,k));return Array.isArray(saved)?sorted(saved.filter(id=>ok.includes(id))):[];}
// One more empty box after unpacking. When all places are taken, they are stacked and count as one.
export const addBox=(shop,mess)=>{const free=slots(shop,'box').find(id=>!mess.includes(id));return free?sorted([...mess,free]):mess;};
// What the morning looks like: what was left, what the day added, minus what the helpers cleaned.
export function nightMess(s,{served,packs}){
 const rng=createRng('mess:'+s.id+':'+s.today.day),add=(list,kind,n)=>[...list,...rng.shuffle(slots(s.id,kind).filter(id=>!list.includes(id))).slice(0,n)];let mess=[...s.mess];
 if(served){mess=add(mess,'spot',Math.min(3,1+Math.floor(served/36)));mess=add(mess,'wipe',Math.min(2,1+Math.floor(served/45)));if(served>=15)mess=add(mess,'bag',1);}
 if(packs&&s.id!=='market')mess=add(mess,'box',Math.min(3,Math.ceil(packs/4)));
 const helped=Math.min(mess.length,s.team.length*HELPER_CLEANS);return {mess:sorted(rng.shuffle(mess).slice(helped)),helped};
}
// How customers feel about it: a little better in a shop that was cleaned, worse with everything left lying about.
export const messFeels=s=>s.mess.length?-Math.min(.12,s.mess.length*.02):s.today.cleaned?SHINE:0;
export const messList=(mess,shop)=>order.map(k=>[k,mess.filter(id=>kindOf(id)===k).length]).filter(([,n])=>n).map(([k,n])=>n===1?(/^[aeiou]/.test(KINDS[k][0])?'an ':'a ')+KINDS[k][0]:n+' '+KINDS[k][1]).join(', ').replace(/, ([^,]*)$/,' and $1').replace('dirty table',shop==='market'?'dirty counter':'dirty table');
