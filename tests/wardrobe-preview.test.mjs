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
