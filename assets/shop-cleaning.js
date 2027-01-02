// Cleaning her own shop by hand: flatten empty boxes and carry them to the recycling bin, mop up spills, wipe tables and
// take out the trash. Rules are in cleaning-rules.js. The mess stands in the shop all day, whether she cleans or not.
import * as THREE from 'three';
import {kindOf,messList} from './cleaning-rules.js';
import {CAFE_FLOOR} from './cafe-hands.js';
import {BAKERY_FLOOR} from './bakery-hands.js';
import {STAFF_FLOOR} from './market-rules.js';
import {prop} from './shop-props.js';
const R=(minX,maxX,minZ,maxZ)=>({minX,maxX,minZ,maxZ}),GROUND=.21,TABLE=1.078;
// Where everything is in each shop, and where one can walk to reach it.
export const PLACES=Object.freeze({
 cafe:{floor:[...CAFE_FLOOR,R(-31.6,-27.3,-39.7,-37.15),R(-31.6,-20.95,-37.85,-37.15),R(-24.3,-20.95,-37.85,-27.6),R(-33,-20.95,-32.45,-29.8)],start:{at:[-29.4,-37.5],yaw:-1.1,pitch:-.4},park:[-32.6,-32.2],
  box:[[-32.1,-37.9],[-32.1,-37.35],[-32.1,-36.8],[-32.75,-37.6]],spot:[[-23.3,-35.8],[-22.3,-33.2],[-28.6,-31.2],[-24.3,-30.9],[-22.6,-28.9]],wipe:[[-29.9,TABLE,-36.5],[-26.3,TABLE,-33.05],[-20.48,TABLE,-31.6],[-20.48,TABLE,-35.4]],bag:[[-27.45,-38.5]],paper:[-32.1,-39.3],trash:[-32.1,-39.85],cart:[-32.7,-38.6]},
 bakery:{floor:[...BAKERY_FLOOR,R(-47.3,-46.2,-98.3,-93.4),R(-42.8,-36.2,-96.05,-92.85),R(-42.2,-39.3,-96.05,-80.9),R(-42.2,-36.2,-92.85,-90.3),R(-47.5,-36.2,-86.85,-84.6)],start:{at:[-41.9,-95.4],yaw:0,pitch:-.35},park:[-41.9,-90],
  box:[[-47.9,-94.6],[-47.9,-94.05],[-47.9,-93.5],[-47.9,-92.95]],spot:[[-40.7,-93.6],[-38.3,-94.7],[-40.9,-89.4],[-41.2,-85.6],[-44,-85.7]],wipe:[[-37.6,TABLE,-89.78],[-37.6,TABLE,-84.28],[-45,TABLE,-87.45],[-46.5,TABLE,-84.08]],bag:[[-40.7,-96.1]],paper:[-43.6,-94.95],trash:[-43.6,-94.4],cart:[-43.6,-95.6]},
 market:{floor:[...STAFF_FLOOR],start:{at:[-19,-96.9],yaw:Math.PI,pitch:-.35},park:[-18,-84],
  box:[[-19.6,-98.75],[-19,-98.75],[-18.4,-98.75],[-19.3,-99.3]],spot:[[-18.1,-92],[-22.3,-93.5],[-13.7,-90.3],[-18,-86.8],[-19.6,-82]],wipe:[[-22.54,1.115,-84.5],[-22.6,1.115,-82.25]],bag:[[-23.7,-81.6]],paper:[-17.2,-98.95],trash:[-16.6,-98.95],cart:[-15.9,-98.95]}});
const SCRUBS=3,CARRY=3,CARD=0xb98a56,B=(t,c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);
const MESH={
 box:()=>prop('empty-box',t=>{for(const e of [-1,1]){B(t,CARD,e*.225,0,0,.012,.3,.36);B(t,CARD,0,0,e*.18,.45,.3,.012);B(t,0xc79a66,e*.3,.27,0,.16,.01,.35);}B(t,0x9d7446,0,0,0,.45,.01,.36);}),
 flat:()=>prop('flat-box',t=>{B(t,CARD,0,0,0,.62,.014,.44);B(t,0x9d7446,0,.014,0,.01,.002,.44);B(t,0xe6d6ac,.16,.014,0,.06,.002,.44);}),
 bag:()=>prop('trash-bag',t=>{t.ball(0x2b3033,0,.2,0,.2,1);t.ball(0x343a3d,.03,.16,.04,.19,.8);t.turned(0x2b3033,[[.05,.37],[.03,.42],[.07,.48],[0,.47]]);}),
 paper:()=>prop('bin-paper',t=>{t.turned(0x2f6ea8,[[0,0],[.17,0],[.2,.56],[0,.56]]);t.turned(0x255a8a,[[.21,.56],[.21,.6],[.08,.6],[.08,.57]]);B(t,0xf2f2ec,0,.28,.19,.16,.12,.012);}),
 trash:()=>prop('bin-trash',t=>{t.turned(0x3b4143,[[0,0],[.17,0],[.2,.56],[0,.56]]);t.turned(0x2a2f31,[[.21,.56],[.21,.6],[.08,.66],[0,.66]]);}),
 cart:()=>prop('mop-bucket',t=>{t.turned(0xe0b23c,[[0,0],[.13,0],[.17,.26],[.155,.26],[.13,.2],[0,.2]]);B(t,0x7fb6c9,.02,.24,.17,.16,.05,.012);}),
 mop:()=>prop('mop',t=>{t.turned(0xb98a56,[[0,.1],[.013,.1],[.013,1.25],[0,1.25]]);t.turned(0xe9e6dc,[[0,0],[.12,0],[.1,.05],[.03,.12],[0,.12]]);}),
 cloth:()=>prop('cloth',t=>{B(t,0x7fb6c9,0,0,0,.2,.018,.15);B(t,0x9accdb,.02,.018,.01,.15,.014,.11);}),
 wipe:()=>prop('crumbs',t=>{for(let k=0;k<22;k++){const a=k*2.4,r=.16*Math.sqrt(k/22);t.ball([0xb07a3c,0xd9a860,0x7a4a24][k%3],Math.cos(a)*r,.006,Math.sin(a)*r*.7,.007+k%4*.003);}t.ring(0x8a5a34,.05,.002,.045,.004);})};
const SPILL=[0x5a3416,0xf3e7cf,0x8c3b2a,0xd9a441,0x4a2a14];
// One wavy puddle in one piece, so that nothing shows through.
function spill(n){
 const shape=new THREE.Shape();for(let k=0;k<=40;k++){const a=k/40*Math.PI*2,r=.25*(1+.2*Math.sin(a*3+n)+.12*Math.sin(a*5+n*2));k?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);}
 const m=new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({name:'Shop spill',color:SPILL[n%5],transparent:true,opacity:.9,roughness:.55,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.name='Spill';return m;
}
export function createCleaning(game){
 const {scene,player,hands}=game,groups={};let at=null,carry=null,count=0,scrubs={},flat=new Set(),meshes={},home=null,after=null;
 const shop=()=>game.shop(at),mess=()=>shop()?.shop()?.mess||[],say=(t,k)=>hands.say(t,k),P=()=>PLACES[at],pos=(id,shop=at)=>{const [k,n]=id.split('-'),p=PLACES[shop][k][n];return p.length===3?p:[p[0],k==='spot'?GROUND+.012:GROUND,p[1]];};
 // Puts the mess of every shop she owns in its place.
 function sync(){
  for(const id of Object.keys(PLACES)){const list=game.shop(id).shop()?.mess||[],busy=hands.active()&&at===id&&home;if(busy)continue;groups[id]?.removeFromParent();delete groups[id];if(!list.length)continue;build(id,list);}
 }
 function build(id,list){
  const g=groups[id]=new THREE.Group();g.name='Mess in '+id;scene.add(g);const made={};
  for(const m of list){const k=kindOf(m),o=k==='spot'?spill(Number(m.split('-')[1])):MESH[k]();o.position.set(...pos(m,id));o.rotation.y=(m.charCodeAt(m.length-1)*1.7)%3*(k==='box'?.15:1);g.add(o);made[m]=o;}
  for(const k of ['paper','trash','cart']){const o=MESH[k]();o.position.set(PLACES[id][k][0],GROUND,PLACES[id][k][1]);o.name='Cleaning '+k;g.add(o);made[k]=o;}
  const mop=MESH.mop(),c=PLACES[id].cart;mop.position.set(c[0],GROUND+.06,c[1]);mop.rotation.z=.12;g.add(mop);made.mop=mop;return made;
 }
 function take(what,mesh,pose){carry=what;hands.hold(mesh,pose);if(meshes.mop)meshes.mop.visible=what!=='mop';card();}
 const empty=()=>{carry=null;count=0;hands.hold(null);if(meshes.mop)meshes.mop.visible=true;card();};
 function tool(id){if(carry===id){empty();say('Back in the bucket.');return;}if(carry==='flat'||carry==='bag'){say('Your hands are full. Bring that to a bin first.');return;}game.cue('pickup');if(id==='mop')take('mop',MESH.mop(),{x:.3,y:-1.15,z:.75,tilt:.25});else take('cloth',MESH.cloth(),{x:.2,y:-.26,z:.5});say(id==='mop'?'Now mop up the spills.':at==='market'?'Now wipe the counters.':'Now wipe the tables.');}
 function done(...ids){for(const id of ids)shop().clean(id);}
 function scrub(id,need){
  if(carry!==need){say(need==='mop'?'This needs the mop. It stands in the yellow bucket.':'This needs the cloth. It hangs on the yellow bucket.');return;}
  const n=scrubs[id]=(scrubs[id]||0)+1,o=meshes[id];game.cue(need==='mop'?'pour':'tap');if(n<SCRUBS){o.scale.setScalar(1-n*.27);if(need==='mop')o.material.opacity=.9-n*.25;say(n===1?'Keep going!':'Almost gone.');card();return;}
  o.removeFromParent();done(id);finish(need==='mop'?'Clean and dry. Nobody will slip here.':at==='market'?'The counter shines.':'This table shines.');
 }
 function box(id){
  if(carry==='mop'||carry==='cloth')empty();if(carry==='bag'){say('Bring the trash bag away first.');return;}
  if(!flat.has(id)){flat.add(id);const o=meshes[id],p=o.position.toArray(),turn=o.rotation.y;o.removeFromParent();const f=meshes[id]=MESH.flat();f.position.set(...p);f.rotation.y=turn;groups[at].add(f);game.cue('tap');say('Flat as a pancake. Now it takes up hardly any room. Pick it up.');card();return;}
  if(count>=CARRY){say('That is all you can carry. Bring them to the blue bin.');return;}
  meshes[id].removeFromParent();count++;held.push(id);const g=new THREE.Group();for(let k=0;k<count;k++){const f=MESH.flat();f.position.y=k*.018;g.add(f);}game.cue('pickup');g.scale.setScalar(.72);take('flat',g,{x:.12,y:-.52,z:.72,turn:.25});say(left('box').length>held.length&&count<CARRY?'You can carry up to '+CARRY+' at once.':'Cardboard goes in the blue bin.');
 }
 let held=[];
 function bag(id){if(carry==='flat'){say('Put the boxes in the blue bin first.');return;}if(carry&&carry!=='bag')empty();held=[id];meshes[id].removeFromParent();game.cue('pickup');take('bag',MESH.bag(),{x:.1,y:-.62,z:.62});say('Phew. Bring it to the gray trash bin.');}
 function binUse(kind){
  if(carry!=='flat'&&carry!=='bag'){say(kind==='paper'?'The blue bin is for cardboard and paper. They become new boxes.':'The gray bin is for trash.');return;}
  if(carry==='flat'&&kind==='trash'){say('Cardboard can become a new box. It goes in the blue bin.');return;}if(carry==='bag'&&kind==='paper'){say('Trash would spoil the clean paper. It goes in the gray bin.');return;}
  const ids=held,was=carry;held=[];hands.fly(hands.hold(null),hands.hand(),[P()[kind][0],GROUND+.5,P()[kind][1]]);empty();done(...ids);finish(was==='bag'?'Trash is out!':ids.length>1?ids.length+' boxes on their way to become new ones.':'One box on its way to become a new one.');
 }
 const left=k=>mess().filter(id=>kindOf(id)===k);
 function finish(t){game.cue('save');if(mess().length){say(t,'yes');card();return;}say('Everything shines! Customers will notice.','yes');if(carry)empty();card();after=1.8;}
 function card(){if(!hands.active()||!home)return;const l=mess();hands.ticket('<div class="label">Clean your shop</div>'+(l.length?'<b>Still to do</b><ul class="cleanList">'+[['box','Empty boxes'],['spot','Spills'],['wipe',at==='market'?'Counters to wipe':'Tables to wipe'],['bag','Trash bag']].filter(([k])=>left(k).length).map(([k,t])=>'<li><span>'+t+'</span><b>'+left(k).length+'</b></li>').join('')+'</ul>':'<b>All clean!</b>'));}
 // The next thing: what the tool in her hands is for, then boxes, trash, spills and tables.
 const near=list=>{const w=hands.where;return [...list].sort((a,b)=>Math.hypot(pos(a)[0]-w.x,pos(a)[2]-w.z)-Math.hypot(pos(b)[0]-w.x,pos(b)[2]-w.z))[0];};
 function guide(){
  const to=id=>id?{id,always:true}:null,boxes=left('box').filter(id=>!held.includes(id));if(carry==='bag')return to('trash');if(carry==='flat')return to(boxes.length&&count<CARRY?near(boxes):'paper');
  if(carry==='mop'&&left('spot').length)return to(near(left('spot')));if(carry==='cloth'&&left('wipe').length)return to(near(left('wipe')));
  return to(near(boxes)||left('bag')[0]||(left('spot').length?'mop':left('wipe').length?'cloth':null));
 }
 function coach(){const g=guide();if(!g)return '';const k=kindOf(g.id);return {trash:'Bring the bag to the gray trash bin',paper:'Bring the cardboard to the blue bin',mop:'Take the mop',cloth:'Take the cloth',spot:'Mop up the spill',wipe:at==='market'?'Wipe the counter':'Wipe the table',bag:'Pick up the trash bag',box:flat.has(g.id)?'Pick up the flat box':'Flatten the empty box'}[k];}
 const T=(id,y,r,name,label,use,extra={})=>({id,at:[pos(id)[0],pos(id)[1]+y,pos(id)[2]],r,name,label,use,...extra}),spotAt=(k,y)=>[P()[k][0],GROUND+y,P()[k][1]];
 function targets(){
  return [...mess().filter(id=>!held.includes(id)).map(id=>({box:()=>T(id,flat.has(id)?.05:.17,.3,flat.has(id)?'Pick up the flat box':'Flatten the box','Use',()=>box(id),{tall:.35}),spot:()=>T(id,.02,.3,'Mop up the spill','Mop',()=>scrub(id,'mop'),{tall:.2}),wipe:()=>T(id,.02,.24,at==='market'?'Wipe the counter':'Wipe the table','Wipe',()=>scrub(id,'cloth'),{tall:.16}),bag:()=>T(id,.22,.26,'Pick up the trash bag','Take',()=>bag(id),{tall:.35})})[kindOf(id)]()),
   {id:'paper',at:spotAt('paper',.45),r:.24,tall:.3,plain:true,name:'Blue bin: cardboard and paper',label:'Use',use:()=>binUse('paper')},{id:'trash',at:spotAt('trash',.45),r:.24,tall:.3,plain:true,name:'Gray bin: trash',label:'Use',use:()=>binUse('trash')},
   {id:'mop',at:spotAt('cart',.85),r:.16,tall:.4,name:()=>carry==='mop'?'Put the mop back':'Take the mop',label:'Take',use:()=>tool('mop')},{id:'cloth',at:spotAt('cart',.24),r:.16,tall:.16,name:()=>carry==='cloth'?'Put the cloth back':'Take the cloth',label:'Take',use:()=>tool('cloth')}];
 }
 function enter(id){
  if(hands.active()||!game.shop(id).shop())return;if(!game.shop(id).shop().mess.length){game.desk(id,'Your shop is clean already.');return;}
  game.close();at=id;home={at:player.position.toArray(),turn:player.rotation.y};carry=null;count=0;scrubs={};flat=new Set();held=[];after=null;groups[id]?.removeFromParent();meshes=build(id,mess());
  hands.begin({id:'cleaning',pause:()=>leave(),floor:P().floor,start:P().start,targets,guide,coach,update(dt){if(after!==null&&(after-=dt)<=0){after=null;hands.end();game.desk(id,'Everything shines! Customers like a clean shop.');}},end});
  player.position.set(P().park[0],player.position.y,P().park[1]);player.userData.character.last?.set?.(...P().park);hands.tools([{label:'Done for now',use:()=>leave()}]);say('Your shop needs '+(mess().length===1?'one thing':mess().length+' things')+' done.');card();
 }
 function leave(){if(!hands.active()||!home)return;const id=at,l=mess();hands.end();game.desk(id,l.length?'Still to clean: '+messList(l,id)+'.':'Everything shines! Customers like a clean shop.');}
 function end(){if(home){player.position.set(...home.at);player.rotation.y=home.turn;player.userData.character.last?.set?.(home.at[0],home.at[2]);home=null;}carry=null;count=0;held=[];sync();}
 return {enter,leave,sync,get carry(){return carry;}};
}
