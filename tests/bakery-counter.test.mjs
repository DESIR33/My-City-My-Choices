import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {play,levelFor} from './shop-play.mjs';
import {bakeBatch,bakeSale} from '../assets/bake-shift.js';
import {BATCH,BURNT} from '../assets/shop-business.js';
import {skillState} from '../assets/learning/mastery.js';
import {formatValue} from '../assets/learning/format.js';
import {createCharacterSystem} from '../assets/characters.js';
const scoops=(b,need)=>{const ok=[[]];for(let v=1;v<=need;v++)for(const [i,c] of b.tools.entries())if(v>=c.value&&ok[v-c.value]&&(!ok[v]||ok[v].length>ok[v-c.value].length+1))ok[v]=[...ok[v-c.value],i];return ok[need];};
function open(tier){const w=play(tier);w.owner.buy('bakery');w.owner.desk('bakery');w.owner.open();return w;}
const at=w=>{const r=w.shop('bakery').today.rush;return {easy:w.counter('bakery').first()&&r.index===0,day:w.day(),index:r.index,tier:w.learning().tier,level:levelFor(w.learning(),'fractions.measure'),make:r.make&&r.make!=='none'?r.make:undefined};};
function bake(w,make,{burn=false,slip=false}={}){
 const work=w.bakery.work;w.until(()=>work.phase==='choose');w.bakery.choose(make);const b=bakeBatch(at(w));
 if(slip){w.use('cup-0');w.use(b.parts[0].id);w.use('bowl');assert.equal(w.shop('bakery').today.rush.misses,1);assert.match(w.log.said.at(-1),/Not enough|too much|none in the bowl/);work.undo();}
 let cup=slip?0:null;for(const p of b.parts)for(const i of scoops(b,p.need)){if(cup!==i)w.use('cup-'+i);cup=i;w.use(p.id);}
 w.use('bowl');w.use('mixer');w.until(()=>work.mix>=1);w.use('mixer');for(let i=0;i<6;i++)w.use('tray');w.use('tray');w.use('oven');w.run(1);const t=formatValue(b.oven.out,'time');w.answer(r=>w.bakery.answer(r),t,t);assert.equal(work.phase,'baking');
 if(burn){w.until(()=>/too dark/.test(w.log.said.at(-1)));w.use('oven');}w.until(()=>work.heat>5.6);w.use('oven');w.use('shelf-'+make);
}
function sell(w){const work=w.bakery.work,a=at(w),shelf=w.shop('bakery').shelf,s=bakeSale({...a,make:a.make||Object.keys(shelf).sort((x,y)=>shelf[y]-shelf[x])[0],price:w.counter('bakery').price,shelf});
 w.until(()=>work.phase==='order');w.use('customer');w.use('bags');for(const i of s.items)for(let k=0;k<i.n;k++)w.use('shelf-'+i.id);w.use('customer');assert.equal(work.phase,'change');w.change(work.till,s.change);const before=w.wallet();work.give();work.give();return {...s,got:w.wallet()-before};}
test('The whole morning can be worked at every level: bake, sell and choose not to bake',()=>{
 for(const tier of ['sprout','builder','planner']){const w=open(tier),stock={...w.shop('bakery').stock};assert.match(w.last(),/What will you bake/);
  bake(w,'roll',{slip:true});assert.equal(w.shop('bakery').shelf.roll,6+BATCH);for(const k of ['flour','milk','butter'])assert.equal(w.shop('bakery').stock[k],stock[k]-1);const a=sell(w);assert.equal(a.got,a.total,'a slip costs the tip');
  w.until(()=>w.bakery.work.phase==='choose');w.bakery.choose('none');const b=sell(w);assert.equal(b.got,b.total+200);
  bake(w,'muffin',{burn:tier!=='sprout'});assert.equal(w.shop('bakery').shelf.muffin,6+(tier==='sprout'?BATCH:BURNT)-[a,b].reduce((n,s)=>n+(s.items.find(i=>i.id==='muffin')?.n||0),0),'a dark tray is lost');sell(w);
  w.until(()=>!w.hands.active());assert.match(w.last(),/rush is over/i);assert.equal(w.shop('bakery').today.served,3);for(const id of ['fractions.measure','time.order'])assert.equal(skillState(w.learning(),id).attempts.length,2);assert.ok(w.made.every(a=>!a.visible));assert.equal(globalThis.mapleBakery.people.away,false);}
});
test('With an empty shelf and no ingredients the customer leaves, and the day goes on',()=>{
 const w=open('builder');w.set(s=>({bakery:{...s.bakery,shelf:{roll:0,croissant:0,muffin:0}}}));w.bakery.choose('none');w.until(()=>w.bakery.work.phase==='order');w.use('customer');assert.equal(w.shop('bakery').today.lost,1);assert.equal(w.shop('bakery').today.rush.index,1);assert.equal(w.wallet(),500000);
 const x=play('builder');x.owner.buy('bakery');x.set(s=>({bakery:{...s.bakery,shelf:{},stock:{flour:0,milk:0,butter:0,blueberries:0}}}));x.owner.desk('bakery');x.owner.open();assert.equal(x.hands.active(),false);assert.match(x.last(),/Order supplies first/);
});
test('The step stool really lifts the player while the game keeps running',()=>{
 const chars=createCharacterSystem(new THREE.Scene(),{onError:()=>{},baseURL:'file:///nowhere/',groundHeight:()=>.21}),player=chars.create({x:0,z:0,model:'child',customizable:true});player.userData.vertical={managed:true,y:.21,grounded:true};
 const run=()=>{for(let i=0;i<5;i++)chars.update(.02,player);return player.position.y;};assert.ok(Math.abs(run()-.21)<1e-9);player.userData.character.stool=.5;assert.ok(Math.abs(run()-.71)<1e-9);player.userData.vertical.managed=false;assert.ok(Math.abs(run()-.71)<1e-9);player.userData.character.stool=0;assert.ok(Math.abs(run()-.21)<1e-9);
});
