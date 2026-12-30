import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {fittingRoom} from '../assets/boutique.js';
import * as THREE from 'three';
import {CLOTHES,outfitWith,freshWardrobe,wardrobeAppearance} from '../assets/wardrobe.js';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),start=html.indexOf('let wardrobePreview=null'),end=html.indexOf('function wardrobePanel(',start),code=html.slice(start,end);
const scene=new THREE.Scene(),player=new THREE.Group();player.position.set(-275,3.45,-200);player.rotation.y=1.2;scene.add(player);const initial=player.position.clone(),outfit=freshWardrobe(),saved=JSON.stringify(outfit),classes=new Set(['show']);let look,restores=0,draws=0,throwDraw=false;const viewports=[];
const context={THREE,fittingRoom,clothesTab:"top",scene,player,wardrobe:outfit,CLOTHES,outfitWith,wardrobeAppearance,wardrobeMode:'owned',wardrobePanel(){},driving:null,riding:null,avatarSkin:0xc99472,avatarHair:0x483c35,avatarStyle:'curls',innerWidth:1200,innerHeight:800,modal:{classList:{contains:v=>classes.has(v),add:v=>classes.add(v),remove:v=>classes.delete(v)}},characters:{setAppearance(a,value){assert.equal(a,player);look=value}},setAvatarAppearance(){restores++},renderer:{shadowMap:{enabled:true},setViewport(...v){viewports.push(v)},setScissor(){},setScissorTest(){},render(s,c){assert.equal(player.parent,s);assert.ok(c.isPerspectiveCamera);draws++;if(throwDraw)throw Error('render failure')}},window:null};context.window=context;vm.createContext(context);vm.runInContext(code,context);
for(const id of ['shirt-stripe','hat-rose','backpack-clay','pants-olive','shoes-coral']){
 context.previewClothing(id);const item=CLOTHES.find(i=>i.id===id);assert.equal(look[item.slot==='top'?'shirt':item.slot==='bottom'?'pants':item.slot==='hat'?'hatColor':item.slot==='backpack'?'backpackColor':'shoes'],item.color);assert.equal(JSON.stringify(outfit),saved,'Try-on changes neither ownership nor equipped/save data');context.renderWardrobePreview();assert.equal(player.parent,scene);assert.deepEqual(player.position,initial);context.turnClothingPreview();context.renderWardrobePreview();context.endWardrobePreview();assert.equal(classes.has('wardrobe-preview'),false);
}
assert.equal(restores,5);assert.equal(draws,10);assert.deepEqual(viewports.at(-1),[0,0,1200,800]);context.innerWidth=390;context.innerHeight=844;context.previewClothing('hat');context.renderWardrobePreview();assert.ok(viewports.some(v=>v[2]===390&&v[3]===422),'Portrait preview leaves half the screen for the real wardrobe controls');throwDraw=true;assert.throws(()=>context.renderWardrobePreview());assert.equal(player.parent,scene,'Renderer failures always restore the live actor parent');assert.deepEqual(player.position,initial);assert.equal(context.renderer.shadowMap.enabled,true);context.endWardrobePreview();assert.equal(JSON.stringify(outfit),saved);
throwDraw=false;
player.userData.character={ready:false};
context.previewClothing('hat');const priorDraws=draws;context.renderWardrobePreview();
assert.equal(draws,priorDraws);assert.ok(classes.has('fitting-wait'));
player.userData.character.ready=true;player.visible=false;context.renderWardrobePreview();
assert.ok(!classes.has('fitting-wait'));assert.equal(player.visible,false);assert.equal(draws,priorDraws+1);
context.endWardrobePreview();
assert.ok(!html.includes('function clothesIcon('),'Silhouette cards are removed');assert.match(html,/#modal\.wardrobe-preview\{[^}]*backdrop-filter:none/,'Keep the character sharp behind the wardrobe panel');
console.log('Wardrobe preview passed: actual actor rendering, catalogue appearance, front/side/back, no purchases/save changes, portrait viewport and finally cleanup. GPU garment appearance remains unverified.');

// A fitting turn changes only the preview camera and the local pose clock.
context.previewClothing('gown-amethyst');
const yaw=player.rotation.y,walkButton={setAttribute(k,v){this[k]=v;}};
context.walkClothingPreview(walkButton);
const pose=vm.runInContext('wardrobePreview.gesture',context);
assert.equal(pose.playing,true);
assert.equal(walkButton['aria-pressed'],'true');
pose.turn=1.15;
context.renderWardrobePreview();
assert.ok(Math.abs(vm.runInContext('wardrobeRoom.rotation.y-wardrobePreview.yaw',context)-yaw+pose.turn)<1e-6);
context.walkClothingPreview(walkButton);
assert.equal(pose.playing,false);
assert.equal(walkButton['aria-pressed'],'false');
context.renderWardrobePreview();
assert.equal(player.rotation.y,yaw);
assert.deepEqual(player.position,initial);
context.endWardrobePreview();
assert.equal(JSON.stringify(outfit),saved);
assert.equal(vm.runInContext('wardrobePreview',context),null);

// The tip used to leave the frame when a long train swung out to one
// side. Include depth and the nonzero gameplay heading in this check.
const detailRoot=new THREE.Group(),gown=new THREE.Group();
const train=new THREE.Mesh(new THREE.PlaneGeometry(1,.1));
train.name='Skirt and train';
const edge=train.geometry.attributes.position;
edge.setUsage(THREE.DynamicDrawUsage);
for(let i=0;i<4;i++)edge.setXYZ(i,i%2?.6:-.6,-.81,i<2?-1.45:.6);
gown.position.y=.82;
player.add(detailRoot);detailRoot.add(gown);gown.add(train);
player.userData.character={ready:true,appearance:{garment:{gown:'emerald'}},detailRoot};
context.innerWidth=900;context.innerHeight=590;
context.previewClothing('gown-emerald');
context.walkClothingPreview(walkButton);
const camera=vm.runInContext('wardrobePreviewCamera',context);
const moving=vm.runInContext('wardrobePreview.gesture',context);
const point=new THREE.Vector3();
for(let i=0;i<36;i++){
 moving.turn=i*Math.PI/18;
 context.renderWardrobePreview(.05);
 camera.updateMatrixWorld(true);player.updateMatrixWorld(true);
 for(let j=0;j<edge.count;j++){
  point.fromBufferAttribute(edge,j).applyMatrix4(train.matrixWorld).project(camera);
  assert.ok(Math.abs(point.x)<.99&&Math.abs(point.y)<.99,'The train stays inside the full outfit view');
 }
}
context.endWardrobePreview();

// The room refreshes its own shadows even when city shadows are cached,
// and a failed frame must leave a pending city update intact.
context.previewClothing('gown-gold');
const shadows=context.renderer.shadowMap;
for(const enabled of [true,false]){
 shadows.enabled=enabled;
 for(const pending of [true,false]){
  shadows.needsUpdate=pending;
  let observed;
  context.renderer.render=()=>{observed=shadows.needsUpdate;shadows.needsUpdate=false;throw Error('interrupted');};
  assert.throws(()=>context.renderWardrobePreview(),/interrupted/);
  assert.equal(observed,enabled||pending);
  assert.equal(shadows.enabled,enabled);
  assert.equal(shadows.needsUpdate,pending);
  assert.equal(player.parent,scene);
 }
}
context.endWardrobePreview();
