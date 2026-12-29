import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCityMaterials} from '../assets/city-materials.js';
import {buildCivicExteriors,CIVIC_SHOPS} from '../assets/civic-exteriors.js';
import {solidSpans} from '../assets/facade-kit.js';
import {createMapleBlock} from '../assets/maple-block.js';
import {createCivicWorld} from '../assets/civic-world.js';
import {createClothingWorld} from '../assets/clothing-world.js';
import {shopKind} from '../assets/room-windows.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};
globalThis.document??=document;
function world(){
 const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:hex=>pbr.surface('brick',hex),masonry:hex=>pbr.surface('stone',hex),atmosphere:{registerGlow(){}}},scene=new THREE.Scene(),obstacles=[];
 const stub={scene,visualKit,obstacles,buildings:[],groundSurfaces:[],characters:{create:()=>new THREE.Group(),setAppearance(){}}},civic=createCivicWorld(stub),store=createClothingWorld(stub);
 obstacles.push({minX:139.5,maxX:160.5,minZ:-42.5,maxZ:-17.5});return {scene,visualKit,obstacles,civic,store};
}
const points=(group,fn)=>{const p=new THREE.Vector3();group.updateMatrixWorld(true);group.traverse(m=>{if(m.isMesh)for(let i=0;i<m.geometry.attributes.position.count;i++)fn(p.fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrixWorld),m);});};

test('openings leave exactly the masonry around them',()=>{
 const door={u:0,y:0,w:2,h:3};assert.deepEqual(solidSpans(-5,5,[door],1),[[-5,-1],[1,5]]);assert.deepEqual(solidSpans(-5,5,[door],4),[[-5,5]]);assert.deepEqual(solidSpans(-1,1,[door],1),[]);
});
test('doorways stay open and nothing new stands in the rooms or the way',()=>{
 const w=world(),{group}=buildCivicExteriors({visualKit:w.visualKit,document}),box=new THREE.Box3();let triangles=0;
 points(group,(p,m)=>{if(!Number.isFinite(p.x+p.y+p.z))assert.fail(m.name);
  if(p.y<.12||p.y>2.35)return;                       // paving and overhead pieces
  const o=Math.min(...w.obstacles.map(o=>Math.hypot(Math.max(o.minX-p.x,0,p.x-o.maxX),Math.max(o.minZ-p.z,0,p.z-o.maxZ))));
  if(o>.4&&p.y>.24)assert.fail(`${m.name} at ${p.toArray()} stands ${o} from any collider`);});
 for(const s of CIVIC_SHOPS){const [g0]=s.glass;points(group,(p,m)=>{if(p.y>.24&&p.y<2.6&&Math.abs(p.x-s.x)<g0-.1&&Math.abs(p.z-s.front)<1.2)assert.fail(s.id+' doorway blocked by '+m.name);});}
 group.traverse(m=>{if(m.isMesh)triangles+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;});let meshes=0;group.traverse(m=>meshes+=!!m.isMesh);
 console.log('Civic:',triangles,'triangles,',meshes,'meshes');assert.ok(triangles<140000,String(triangles));assert.ok(meshes<90,String(meshes));
});
test('the fire extinguisher outside the station keeps a clear patch of wall',()=>{
 const w=world(),{group}=buildCivicExteriors({visualKit:w.visualKit,document});
 points(group,(p,m)=>{if(p.x<140.45&&p.x>139&&Math.abs(p.z+90)<.45&&p.y>.7&&p.y<2.4)assert.fail(m.name);});
});
test('classic pieces swap out and back, while shopfront glass, floors and colliders never do',()=>{
 const w=world(),classic=[...w.civic.classic,...w.store.classic];assert.ok(classic.length>30);assert.equal(new Set(classic).size,classic.length);
 const clear=m=>m.material?.transparent;assert.equal(classic.filter(clear).length,4,'only the bakery upstairs panes and its counter case are replaced glass');
 const before=JSON.stringify(w.obstacles),block=createMapleBlock({scene:w.scene,buildings:[{x:18,z:90,w:14,d:20,height:13,shop:true,mapleBlock:true}],visualKit:w.visualKit,document,civic:{classic,build:()=>buildCivicExteriors({visualKit:w.visualKit,document})}});
 block.set(true);assert.ok(block.built.civic.group.parent);assert.ok(classic.every(m=>!m.visible));block.update(1);block.set(false);assert.ok(classic.every(m=>m.visible));assert.equal(block.built.group.visible,false);assert.equal(JSON.stringify(w.obstacles),before);
});
test('a failed civic build keeps every classic building',()=>{
 const w=world(),warn=console.warn;console.warn=()=>{};const block=createMapleBlock({scene:w.scene,buildings:[{x:18,z:90,w:14,d:20,height:13,shop:true,mapleBlock:true}],visualKit:w.visualKit,document,civic:{classic:w.civic.classic,build(){throw new Error('no');}}});
 assert.equal(block.set(true),false);console.warn=warn;assert.ok(w.civic.classic.every(m=>m.visible));
});
test('the game wires the new exteriors, and only desktops can hide the police station',()=>{
 assert.match(html,/station\.userData\.classicSkin=!mobileGraphics/);assert.match(html,/classic:\[\.\.\.civicWorld\.classic,\.\.\.cafeActivity\.classic,\.\.\.clothingWorld\.classic\]/);assert.equal(shopKind('THREAD & SOLE CLOTHES'),'fashion');
});
