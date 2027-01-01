// The cash drawer, for every shop: bills and coins lie in the open, a tap moves one into the customer's change, and
// whoever pays waits for it to come out right. The sums belong to the shop that opens it.
import * as THREE from 'three';
import {money} from './shop-props.js';
import {prop} from './shop-props.js';
const ROW=.215,tray=()=>prop('till-tray',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x23292b,0,0,0,.92,.012,.44);for(const z of [-.215,0,.215])b(0x3a4245,0,.012,z,.92,.03,.012);for(const x of [-.455,-.15,.15,.455])b(0x3a4245,x,.012,0,.012,.03,.44);});
// `at` is the middle of the drawer, which faces someone looking towards `turn`. `dish` is where the change piles up.
export function createTill({hands,root,at,turn=0,dish,view}){
 const g=new THREE.Group();g.position.set(...at);g.rotation.y=turn;g.add(tray());g.visible=false;root.add(g);
 const pile=new THREE.Group();pile.position.set(...dish);pile.rotation.y=turn;root.add(pile);let given=[],kinds=[],slots=[],on=null;
 const world=(x,y,z)=>{const c=Math.cos(turn),s=Math.sin(turn);return [at[0]+x*c+z*s,at[1]+y,at[2]-x*s+z*c];};
 const total=()=>given.reduce((n,d)=>n+d.value,0);
 function stack(){while(pile.children.length)pile.children[0].removeFromParent();given.forEach((d,i)=>{const m=money(d),bill=d.value>=100,n=given.slice(0,i).filter(q=>(q.value>=100)===bill).length;m.position.set(bill?.1+n%2*.012:-.08-(n%3)*.05,n*.0045,bill?(n%3)*.014:-.03+Math.floor(n/3)%3*.045);m.rotation.y=(n%5-2)*.07;pile.add(m);});}
 // Opens with these kinds of money. `change(total)` is told after every tap.
 function open(money_,change){
  close();kinds=money_;on=change;given=[];const bills=kinds.filter(d=>d.value>=100),coins=kinds.filter(d=>d.value<100);
  // Seen from behind the drawer, small is on the left, as people count.
  slots=[...coins.map((d,i)=>({d,x:.3-i*.3,z:-ROW/2})),...bills.map((d,i)=>({d,x:.3-i*.3,z:ROW/2}))];
  for(const s of slots)for(let k=0;k<3;k++){const m=money(s.d);m.position.set(s.x+(k-1)*.008,.014+k*.006,s.z+(k-1)*.008);m.userData.cash=true;g.add(m);}
  g.visible=true;hands.view(view);on(0,given);
 }
 function add(i){const s=slots[i];if(!s||given.length>=40)return;const from=world(s.x,.05,s.z);hands.fly(money(s.d),from,dish,null,.22);given.push(s.d);hands.cue('pickup');setTimeout(stack,200);on(total(),given);}
 function undo(){if(!given.length)return;given.pop();stack();on(total(),given);}
 function clear(){given=[];stack();on(0,given);}
 function close(){if(!g.visible)return;g.visible=false;for(const m of g.children.slice())if(m.userData.cash)m.removeFromParent();given=[];stack();slots=[];hands.view(null);}
 return {open,close,add,undo,clear,total,get kinds(){return kinds;},get given(){return given;},
  targets:()=>g.visible?slots.map((s,i)=>({id:'cash-'+i,name:s.d.name,label:'Take',at:world(s.x,.03,s.z),r:.095,tall:.03,use:()=>add(i)})):[],
  remove(){close();g.removeFromParent();pile.removeFromParent();}};
}
