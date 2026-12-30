import assert from 'node:assert/strict';
import test from 'node:test';
import {clothSheet,drapeCloth} from '../assets/gown-cloth.js';
import {selfContact,layerContact} from '../assets/gown-contact.js';

const pattern=(i,j)=>[i*.06,-j*.1,0];
function guide(x,y,z,out,i){
 out[i]=x;out[i+1]=y;out[i+2]=z;
}

test('A local tug spreads through the cloth, leaving the pinned edge fixed',()=>{
 const {offset,at,advance}=clothSheet('cape',pattern,8,6,false);
 const corner=at(0,6)*3;
 const tug=(x,y,z,out,i)=>guide(x,y,i===corner?.15:z,out,i);
 advance(0,-.6,guide);
 for(let i=0;i<12;i++)advance(1/60,-.6,tug);
 assert.ok(offset.slice(0,27).every(n=>n===0));
 assert.ok(offset[corner+2]<-.01,'The edge trails the moving guide');
 assert.ok(offset[corner+5]>.001,'An adjacent point moves without being pulled directly');
 assert.ok(Math.abs(offset[at(8,6)*3+2])<offset[corner+5]*.5);
 for(let j=0;j<=6;j++)for(let i=0;i<=8;i++){
  assert.ok(offset[at(i,j)*3+1]-j*.1>=-.60001);
 }
 // Pause while resting on the floor, then let the corner hang free.
 const held=offset.slice();
 advance(0,-.6,guide);
 assert.deepEqual(offset,held);
 for(let k=0;k<100;k++)advance(k%2?1/30:1/60,-.72,guide);
 assert.ok(Math.abs(offset[corner+2])<.001);
 advance(1/60,-.6,tug);
 advance(0,-.6,guide,true);
 assert.ok(offset.every(n=>n===0));
});

test('Closed skirts transfer tension across the back seam and reset after a long pause',()=>{
 const tube=(x,y)=>[.3*Math.sin(x*Math.PI/6),-y*.1,.3*Math.cos(x*Math.PI/6)];
 const {offset,at,advance}=clothSheet('emerald',tube,12,8,true);
 const seam=3*at(0,7);
 advance(0,-.8,guide);
 for(let k=0;k<12;k++)advance(1/60,-.8,(x,y,z,out,i)=>guide(x+(i===seam?.12:0),y,z,out,i));
 for(const col of [1,11])assert.ok(offset[at(col,7)*3]>.001);
 advance(1,-.8,guide);
 assert.ok(offset.every(n=>n===0));
});

test('The two open cape panels can move independently of the lining and each other',async()=>{
 const {makeGown}=await import('../assets/gowns.js');
 const {CLOTHES}=await import('../assets/wardrobe.js');
 const gown=makeGown(CLOTHES.find(item=>item.gown==='gold'));
 const advance=drapeCloth(gown);
 const cape=gown.panels.find(p=>p.sheet==='cape');
 const lining=gown.panels.find(p=>p.sheet==='lining');
 advance(0,-.83,guide,true);
 for(let k=0;k<14;k++)advance(1/60,-.83,(x,y,z,out,i)=>{
  // Only the right half of the cape extends this far out at the back.
  guide(x+(x>.53&&z<-.45?.1:0),y,z,out,i);
 });
 const shaken=cape.drift.slice();
 advance(0,-.83,guide,true);
 for(let k=0;k<14;k++)advance(1/60,-.83,guide);
 const half=cape.drift.length/2;
 assert.deepEqual(shaken.subarray(0,half),cape.drift.subarray(0,half));
 assert.ok(shaken.subarray(half).some((v,i)=>Math.abs(v-cape.drift[half+i])>.005));
 assert.ok(lining.drift.every(Number.isFinite));
});

test('A folded corner stays on its previous side of the cloth and shares pressure with movable stitches',()=>{
 const p=new Float32Array(4*4*3),mass=new Float32Array(16);
 for(let i=0;i<16;i++)p.set(pattern(i%4,Math.floor(i/4)),3*i);
 // Bring the last corner across a pinned triangle, then let the
 // triangle give way under it. The normal points along positive Z.
 const tip=45;
 p.set([.015,-.025,.001],tip);
 const old=p.slice();old[tip+2]=-.006;
 mass[15]=1;
 const resolve=selfContact(3,3,false,mass,.008);
 resolve(p,old);
 assert.ok(Math.abs(p[tip+2]+.008)<1e-6);
 assert.deepEqual(p.slice(0,tip),old.slice(0,tip));
 p[tip+2]=.001;
 mass[4]=1;
 resolve(p,old);
 assert.ok(p[14]>0&&p[tip+2]>-.008);
 assert.ok(Math.abs(p[tip+2]-.25*p[14]+.008)<1e-6);
 assert.deepEqual(p.slice(0,12),old.slice(0,12));
});

test('A sewn neighbour is excluded across a wrapped seam and collapsed faces stay finite',()=>{
 const mass=new Float32Array(12);mass[5]=1;
 const p=new Float32Array(36);
 for(let i=0;i<12;i++)p.set(pattern(i%6,Math.floor(i/6)),3*i);
 p.set([.015,-.02,.001],15);
 p.set(p.subarray(6,9),9);
 const old=p.slice();
 selfContact(6,1,true,mass,.008)(p,old);
 assert.deepEqual(p,old);
 selfContact(5,1,false,mass,.008)(p,old);
 assert.ok(p[17]>.0079&&p.every(Number.isFinite));
});

test('The two lining triangles provide sliding support without pulling raised fabric down',()=>{
 const support=layerContact({widthSegments:1,heightSegments:1},[.25,.25,.75,.75,1.25,.25]);
 const base=[0,0,.1,0,0,.3,0,-1,.3,0,-1,.9];
 const shell=[.12,0,.1,.14,-1,.3,.2,0,.76];
 for(let i=0;i<9;i+=3)support(shell,i,base,.006);
 assert.ok(Math.abs(shell[2]-.206)<1e-6);
 assert.ok(Math.abs(shell[5]-.606)<1e-6);
 assert.equal(shell[0],.12);
 assert.equal(shell[8],.76);
 base[2]+=.1;
 support(shell,0,base,.006);
 assert.ok(Math.abs(shell[2]-.256)<1e-6);
});

test('An open overskirt can move at its free edge while its waist and lining stay in place',async()=>{
 const {makeGown}=await import('../assets/gowns.js');
 const {CLOTHES}=await import('../assets/wardrobe.js');
 const gown=makeGown(CLOTHES.find(item=>item.gown==='black'));
 const advance=drapeCloth(gown);
 const drape=gown.panels.find(p=>p.sheet==='drape');
 const lining=gown.panels.find(p=>p.sheet==='lining');
 const {widthSegments:w,heightSegments:h}=drape.patterns[0];
 const edge=3*h*(w+1);
 assert.ok(drape.contact);
 const pull=(force)=>{
  advance(0,-.83,guide,true);
  for(let k=0;k<9;k++)advance(1/60,-.83,(x,y,z,out,i)=>{
   const corner=x===drape.cut[edge]&&y===drape.cut[edge+1]&&z===drape.cut[edge+2];
   guide(x,y,z+(corner?force:0),out,i);
  });
 };
 pull(0);
 const resting=lining.drift.slice(),before=drape.drift.slice();
 pull(.13);
 assert.deepEqual(lining.drift,resting);
 assert.ok(drape.drift.slice(0,3*(w+1)).every(x=>x===0));
 assert.ok(Math.abs(drape.drift[edge+2]-before[edge+2])>.003);
});

test('The turn drags opposite sides of a grounded hem in opposite directions',()=>{
 const tube=(x,y)=>[.3*Math.sin(x*Math.PI/6),-y*.1,.3*Math.cos(x*Math.PI/6)];
 function rotate(turn,floor){
  const {offset,at,advance}=clothSheet('emerald',tube,12,8,true);
  advance(0,floor,guide);
  for(let k=0;k<12;k++)advance(1/60,floor,guide,false,{turn});
  assert.ok(offset.subarray(0,36).every(x=>x===0));
  return [offset[3*at(0,8)],offset[3*at(6,8)]];
 }
 for(const direction of [-1,1]){
  const [front,back]=rotate(.04*direction,-.8);
  assert.ok(front*direction<-.0005&&back*direction>.0005);
 }
 assert.deepEqual(rotate(.04,-1),rotate(0,-1),'A lifted hem has no floor drag');
});

test('A tug at one flounce moves its free edge independently of the lining and other tiers',async()=>{
 const {makeGown}=await import('../assets/gowns.js');
 const {CLOTHES}=await import('../assets/wardrobe.js');
 const gown=makeGown(CLOTHES.find(item=>item.gown==='ruby'));
 const advance=drapeCloth(gown),tiers=gown.panels.find(p=>p.sheet==='flounce');
 const {widthSegments:w,heightSegments:h}=tiers.patterns[0];
 const span=(w+1)*(h+1)*3;
 function move(pull){
  advance(0,-.83,guide,true);
  const edge=tiers.cut.subarray(span-3,span);
  for(let k=0;k<6;k++)advance(1/60,-.83,(x,y,z,out,i)=>{
   const moved=pull&&Math.hypot(x-edge[0],y-edge[1],z-edge[2])<.00001;
   guide(x+(moved?.03:0),y,z,out,i);
  });
  return tiers.drift.slice();
 }
 const rest=move(false),pulled=move(true);
 assert.deepEqual(rest.subarray(0,(w+1)*3),pulled.subarray(0,(w+1)*3));
 assert.ok(rest.subarray(span-3,span).some((n,j)=>Math.abs(n-pulled[span-3+j])>.001));
 assert.deepEqual(rest.subarray(span),pulled.subarray(span));
});
