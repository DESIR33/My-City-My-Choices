import {setEconomyTier} from '../assets/economy.js';
import * as cameraRules from '../assets/city-camera.js';
import {cameraArchitectureBoxes} from '../assets/camera-geometry.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {CLOTHES,isWorn,shopDepartment,freshWardrobe,restoreWardrobe,buyClothes,wearClothing,wardrobeAppearance} from '../assets/wardrobe.js';
import {createClothingWorld} from '../assets/clothing-world.js';
setEconomyTier('sprout'); // The amounts below are the catalogue's own, before the town's prices.
const paid=CLOTHES.filter(i=>i.price>0);assert.equal(paid.length,41);for(const slot of ['top','bottom','shoes','hat','backpack'])assert.ok(paid.filter(i=>i.slot===slot).length>=5,'At least five actual items in '+slot);
for(const item of paid){const s=freshWardrobe(),r=buyClothes(s,item.price,[item.id,item.id]);assert.ok(r.ok);assert.equal(r.wallet,0);assert.equal(r.total,item.price);assert.equal(r.state.owned.filter(id=>id===item.id).length,1);assert.equal(r.state.equipped[item.slot],item.id);assert.equal(buyClothes(r.state,999,[item.id]).ok,false);assert.equal(buyClothes(s,item.price-1,[item.id]).ok,false);assert.equal(buyClothes(s,NaN,[item.id]).ok,false);const saved=restoreWardrobe(JSON.parse(JSON.stringify(r.state)));assert.equal(saved.equipped[item.slot],item.id);assert.equal(saved.receipts[0].total,item.price);}
let s=freshWardrobe({shirt:0x80698e});assert.equal(wardrobeAppearance(s).shirt,0x80698e);assert.equal(wearClothing(s,'shirt-stripe').ok,false);
s=buyClothes(s,1000,['shirt-stripe','pants-sand','hat']).state;assert.equal(wardrobeAppearance(s).topPattern,1);assert.equal(wardrobeAppearance(s).pants,0xb8a381);assert.ok(wardrobeAppearance(s).wardrobe.hat);
s=wearClothing(s,'starter-top').state;assert.equal(wardrobeAppearance(s).shirt,0x80698e);assert.equal(wardrobeAppearance(s).topPattern,0);s=wearClothing(s,'none-hat').state;assert.equal(wardrobeAppearance(s).wardrobe.hat,false);assert.ok(s.owned.includes('hat'));
const migrated=restoreWardrobe(null,{shirt:true,shoes:true,hat:true,backpack:true});assert.equal(migrated.equipped.top,'shirt');assert.equal(migrated.owned.length,9);assert.equal(wardrobeAppearance(migrated).wardrobe.backpack,true);
const tampered=restoreWardrobe({owned:['shirt','unknown'],equipped:{top:'shirt-stripe',bottom:'shirt'}});assert.equal(tampered.equipped.top,'starter-top');assert.equal(tampered.equipped.bottom,'starter-bottom');assert.equal(tampered.owned.includes('unknown'),false);
assert.equal(buyClothes(s,1000,['unknown']).ok,false);

// Dresses cover separates. Both basket orderings, accessories and reloading
// retain the underlying choices without granting unpurchased items.
const order=['shirt-stripe','skirt-check','dress-night','heels-pearl','hat-rose'];
const paired=buyClothes(freshWardrobe(),2000,order);
assert.equal(paired.total,1850);
const clothed=restoreWardrobe(JSON.parse(JSON.stringify(paired.state)));
const visible=(state,id)=>isWorn(state.equipped,CLOTHES.find(i=>i.id===id));
assert.ok(visible(clothed,'dress-night')&&!visible(clothed,'shirt-stripe')&&!visible(clothed,'skirt-check'));
assert.equal(wardrobeAppearance(clothed).topPattern,0);
assert.equal(wardrobeAppearance(clothed).heel,'pump');
assert.equal(wardrobeAppearance(clothed).garment.cut,'star');
assert.equal(wearClothing(clothed,'dress-meadow').ok,false);
assert.equal(wearClothing(clothed,'none-hat').state.equipped.dress,'dress-night');
const separates=wearClothing(clothed,'shirt-stripe').state;
assert.ok(visible(separates,'skirt-check')&&visible(separates,'shirt-stripe'));
assert.equal(wardrobeAppearance(separates).topPattern,1);
assert.equal(wardrobeAppearance(separates).garment.cut,'check');
assert.equal(separates.spent,clothed.spent);
assert.equal(wearClothing(separates,'starter-bottom').state.equipped.dress,undefined);
const reverse=buyClothes(freshWardrobe(),2000,['dress-meadow','skirt-rose']).state;
assert.ok(visible(reverse,'skirt-rose')&&!visible(reverse,'dress-meadow'));
assert.equal(restoreWardrobe({...reverse,equipped:{dress:'dress-night'}}).equipped.dress,undefined);

// Real interior construction: clear doorway, racks, cashier, bounded indoor camera.
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
const scene=new THREE.Scene(),obstacles=[],buildings=[],surfaces=[];let clerk;
const store=createClothingWorld({scene,visualKit:{concrete:new THREE.MeshStandardMaterial()},obstacles,buildings,groundSurfaces:surfaces,characters:{create({x,z}){clerk=new THREE.Group();clerk.position.set(x,.21,z);scene.add(clerk);return clerk;},setAppearance(){}}});
const blocked=(x,z)=>obstacles.some(o=>x>o.minX-.5&&x<o.maxX+.5&&z>o.minZ-.5&&z<o.maxZ+.5);
for(let z=45;z>=25;z-=.1)assert.equal(blocked(42,z),false,'The door and central aisle remain clear');for(let x=42;x<=45;x+=.1)assert.equal(blocked(x,25),false);for(let z=25;z>=23.6;z-=.1)assert.equal(blocked(45,z),false,'The cashier can be approached');assert.ok(store.inside({x:45,z:23.6}));assert.equal(surfaces[0].top,.21);
// Walk the two side aisles and return across the shop between displays.
for(const x of [38.15,45.78])for(let z=24;z<=37.2;z+=.1)
 assert.ok(!blocked(x,z),`Side passage blocked at ${x}, ${z}`);
for(const z of [31.9,37.2])for(let x=38.15;x<45.78;x+=.1)
 assert.ok(!blocked(x,z),`Cross passage blocked at ${x}, ${z}`);
for(const [x,z,expected] of [[40.96,35.2,'top'],[43,35.2,'backpack'],[40.96,28.7,'bottom'],[43,28.7,'hat'],[47.5,24.7,'shoes'],[47.35,36.93,'heels'],[45.85,35,'skirt'],[38.1,27,'dress'],[38.1,33,'top'],[45,23.6,'checkout'],[42,35.2,null]]){
 assert.ok(!blocked(x,z));
 assert.equal(shopDepartment({x,z})?.slot??null,expected);
}
// Only draw the mirror when nearby, and always return the renderer and
// the real player to their original state even on a failed reflection.
const mirror=store.root.getObjectByName('Thread & Sole · fitting mirror');
const shopper=new THREE.Group();scene.add(shopper);
shopper.position.set(46.5,.21,31.51);
store.update(shopper.position,shopper);
assert.equal(mirror.visible,true);
const view=new THREE.PerspectiveCamera(50,1,.05,50);
view.position.set(44.5,1.7,31.51);view.lookAt(mirror.position);view.updateMatrixWorld();
scene.updateMatrixWorld(true);
let target=null,draws=0;
const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,xr:{enabled:false},shadowMap:{autoUpdate:true},state:{buffers:{depth:{setMask(){}}}},autoClear:true,render(room){
 draws++;assert.ok(room.children.includes(shopper)&&room.children.includes(store.root));
 assert.equal(shopper.parent,scene);assert.equal(mirror.visible,false);
 if(draws===2)throw Error('reflection failed');
}};
mirror.onBeforeRender(renderer,scene,view);
assert.throws(()=>mirror.onBeforeRender(renderer,scene,view),/reflection failed/);
assert.equal(draws,2);assert.equal(target,null);assert.equal(shopper.parent,scene);
assert.ok(mirror.visible&&renderer.shadowMap.autoUpdate);
store.update({x:42,z:39},shopper);assert.equal(mirror.visible,false);
const boxes=cameraArchitectureBoxes(scene);
for(const x of [39.55,44.45])for(const z of [28.7,35.2]){
 assert.ok(blocked(x,z),'Stocked tables are solid');
 assert.ok(boxes.some(b=>b.minX<x&&x<b.maxX&&b.minZ<z&&z<b.maxZ&&b.maxY>1.3),'Camera avoids each table');
}
assert.ok(!boxes.some(b=>b.minX<42&&b.maxX>42&&b.minZ<32&&b.maxZ>32&&b.minY<2&&b.maxY>.4),'Merged fixtures must not enclose the aisle');
const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),camera=new THREE.PerspectiveCamera(),player=new THREE.Group();player.position.set(42,.21,38);const cameraContext={...cameraRules,cameraRig:cameraRules.createCameraRig(cameraRules.createCameraWorld(cameraArchitectureBoxes(scene)).resolve),cameraPreferences:cameraRules.restoreCamera(),THREE,player,civicWorld:{interior:()=>null},clothingWorld:store,coastWorld:{interior:()=>null},riding:null,twoWheelWorld:{vehicles:[]},driving:null,camera,carSpeed:0,yaw:0,pitch:.12,camDist:5.3,performance:{now:()=>0}};vm.createContext(cameraContext);vm.runInContext(html.split('\n').filter(l=>l.startsWith('function cameraFollow(')||l.startsWith('function applyCameraView(')).join('\n'),cameraContext);for(let yaw=0;yaw<6.3;yaw+=.1){cameraContext.yaw=yaw;cameraContext.cameraFollow(.04);const r=store.interior(player.position);assert.ok(camera.position.x>=r.minX&&camera.position.x<=r.maxX);assert.ok(camera.position.z>=r.minZ&&camera.position.z<=r.maxZ);assert.ok(camera.position.y<r.ceiling);assert.ok(store.root.visible);}

// Exercise the actual avatar appearance and shader functions, not a second model.
const chars=await readFile(new URL('../assets/characters.js',import.meta.url),'utf8'),context={THREE,masks:{body:{},head:{}}};vm.createContext(context);const {makeAvatarMaterial}=await import('../assets/character-looks.js');
const uniforms={avatarPants:{value:new THREE.Color()},avatarPantsEnabled:{value:1},avatarTopPattern:{value:1}},mat=makeAvatarMaterial(new THREE.MeshStandardMaterial(),'body',uniforms,{}),shader={...THREE.ShaderLib.standard,uniforms:{}};mat.onBeforeCompile(shader);assert.equal(shader.uniforms.avatarPants,uniforms.avatarPants);assert.ok(shader.fragmentShader.includes('pantsRegion*avatarPantsEnabled'));assert.ok(shader.fragmentShader.includes('avatarShirt*clothShade.x*stripes'));
vm.runInContext(chars.slice(chars.indexOf('  function setAppearance('),chars.indexOf('  function create({')),context);
const actor=new THREE.Group(),fallback=new THREE.Group();for(let i=0;i<6;i++)fallback.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()));
const colorUniform=()=>({value:new THREE.Color()});const data={appearance:{},fallback,uniforms:{...uniforms,avatarSkinRatio:colorUniform(),avatarShirt:colorUniform(),avatarHair:colorUniform(),avatarShoes:colorUniform(),avatarHairStyle:{value:0}},accessories:{hat:new THREE.Group(),backpack:new THREE.Group(),hatMaterial:new THREE.MeshStandardMaterial(),backpackMaterial:new THREE.MeshStandardMaterial(),hair:{curls:new THREE.Group(),bun:new THREE.Group(),material:new THREE.MeshStandardMaterial()}}};actor.userData.character=data;
context.setAppearance(actor,{shirt:0x9274ab,pants:0xb8a381,topPattern:1,shoes:0xe5e1d8,hatColor:0xe7d9b9,backpackColor:0x66734a,style:'curls',wardrobe:{hat:true,backpack:true}});assert.equal(data.uniforms.avatarShirt.value.getHex(),0x9274ab);assert.equal(data.uniforms.avatarPants.value.getHex(),0xb8a381);assert.equal(data.uniforms.avatarShoes.value.getHex(),0xe5e1d8);assert.equal(data.accessories.hatMaterial.color.getHex(),0xe7d9b9);assert.equal(data.accessories.backpackMaterial.color.getHex(),0x66734a);assert.ok(data.accessories.hat.visible);context.setAppearance(actor,{pants:null,topPattern:0,wardrobe:{hat:false,backpack:false}});assert.equal(data.uniforms.avatarPantsEnabled.value,0);assert.equal(data.uniforms.avatarTopPattern.value,0);assert.equal(data.accessories.hat.visible,false);
console.log('Wardrobe passed: all 41 paid items, exact-cent baskets, duplicate/overspend refusal, owned-only free switching, original outfits, old saves, receipts, real store clearance/camera and actual avatar material bindings.');
