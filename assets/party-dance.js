// The dance with Clara: a repeating pattern of moves to carry on. Pure rules. Nothing here is saved or paid.
export const MOVES=Object.freeze([{id:'left',name:'Left',sign:'←'},{id:'right',name:'Right',sign:'→'},{id:'twirl',name:'Twirl',sign:'↻'},{id:'dip',name:'Curtsy',sign:'↓'}]);
export const DANCE_ROUNDS=3;
export const moveOf=id=>MOVES.find(m=>m.id===id);
// What repeats, in letters, easier first. Older dancers also say which move lands on a later count.
const ROUNDS={
 sprout:[{units:['AB'],next:2},{units:['AAB','ABB'],next:2},{units:['ABC'],next:3}],
 builder:[{units:['ABB','AAB'],next:3},{units:['ABC','AABB'],next:3},{units:['ABC'],count:[11,15]}],
 planner:[{units:['AABB','ABAC'],next:4},{units:['ABAC','ABCB'],count:[14,20]},{units:['ABCAB','AABCB'],count:[23,34]}]
};
function random(seed){let s=(seed>>>0)+0x9e3779b9;return ()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return ((s^s>>>14)>>>0)/4294967296;};}
export function danceRound({tier='sprout',round=0,seed=0}={}){
 const spec=(ROUNDS[tier]||ROUNDS.sprout)[round],roll=random(seed*31+round*7+1),pick=list=>list[Math.floor(roll()*list.length)],pool=[...MOVES.map(m=>m.id)];
 const letters=pick(spec.units),as={};for(const l of letters)as[l]??=pool.splice(Math.floor(roll()*pool.length),1)[0];
 const unit=[...letters].map(l=>as[l]),shown=[...unit,...unit],at=n=>unit[(n-1)%unit.length];
 if(spec.count){const [lo,hi]=spec.count,count=lo+Math.floor(roll()*(hi-lo+1));return {unit,shown,count,answer:[at(count)]};}
 return {unit,shown,answer:Array.from({length:spec.next},(_,i)=>at(shown.length+1+i))};
}
export const signs=list=>list.map(id=>moveOf(id).sign).join(' ');
// The first hint points at the idea, the second shows the way there without giving the move away.
export function danceHint(r,misses){
 const size=r.unit.length;
 if(!r.count)return misses<2?'Look for the part that repeats.':'This part repeats: '+signs(r.unit)+'. Where are we in it?';
 const groups=Math.floor((r.count-1)/size)*size;
 return misses<2?'The pattern starts again every '+size+' moves. Count in '+size+'s.':'Move '+groups+' ends a group of '+size+'. Count on from there to '+r.count+': '+signs(r.unit)+'.';
}
// Everyone's last dance.
export const FINALE=Object.freeze(['right','left','twirl','right','left','twirl','dip']);
