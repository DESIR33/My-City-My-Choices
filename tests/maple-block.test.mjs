import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {BLOCK_STYLES,NATURAL_PALETTE,isMapleBlock,blockLayout,createMapleBlock} from '../assets/maple-block.js';
import {createCityMaterials} from '../assets/city-materials.js';
import {createArchitectureDetail} from '../assets/architecture-detail.js';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true});
const document={createElement:()=>({getContext:()=>ctx})};
const blocks=()=>[[-102,13],[-78,16],[-42,13],[-18,16]].map(([x,height])=>({x,z:30,w:14,d:20,height,shop:true,mapleBlock:true}));
function fixture(buildings=blocks()){
 const scene=new THREE.Scene(),pbr=createCityMaterials(),visualKit={pbr,masonry:hex=>pbr.surface('stone',hex),atmosphere:{registerGlow(){}}},ledges=new Map(),ledge=hex=>{if(!ledges.has(hex))ledges.set(hex,new THREE.MeshStandardMaterial({color:new THREE.Color(hex).multiplyScalar(.74)}));return ledges.get(hex);};
 const classic=new THREE.Mesh(new THREE.BoxGeometry());classic.userData.classicSkin=true;const other=new THREE.Mesh(new THREE.BoxGeometry());scene.add(classic,other);
 const detail=createArchitectureDetail({scene,buildings:[...buildings,{x:18,z:90,w:14,d:20,height:13}],materials:pbr});
 return {scene,pbr,visualKit,ledge,classic,other,detail,block:createMapleBlock({scene,buildings,visualKit,detail,ledge,document})};
}

test('the four styled buildings are the ones the city places, and phones never split them out',()=>{
 for(const key of Object.keys(BLOCK_STYLES)){const [x,z]=key.split(',').map(Number);assert.ok(isMapleBlock(x,z));assert.ok([-90,-30].some(c=>c-12===x||c+12===x)&&z===30);}
 assert.equal(isMapleBlock(18,30),false);assert.match(html,/const mapleBlock=!mobileGraphics&&isMapleBlock\(x,z\)/);
});

test('new buildings keep the classic outline, stay hollow-proof and fit a fixed budget',()=>{
 const f=fixture();f.block.set(true);const {group,panes}=f.block.built;let triangles=0;const at=new THREE.Vector3();
 for(const mesh of group.children){const g=mesh.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;const paving=mesh.material.name==='PBR concrete';
  for(let i=0;i<g.attributes.position.count;i++){at.fromBufferAttribute(g.attributes.position,i);assert.ok(Number.isFinite(at.x+at.y+at.z));if(paving){assert.ok(at.y<.12);continue;}
   // Below head height nothing passes the .35 m collision margin.
   const b=blocks().reduce((a,c)=>Math.abs(c.x-at.x)<Math.abs(a.x-at.x)?c:a),dx=Math.abs(at.x-b.x)-b.w/2,dz=Math.abs(at.z-b.z)-b.d/2;
   assert.ok(Math.max(dx,dz)<=(at.y<2.4?.35:1.2),`${mesh.name} at ${at.toArray()}`);assert.ok(at.y<=b.height+2.8);}}
 assert.ok(triangles<60000,String(triangles));assert.ok(group.children.length<=18,String(group.children.length));assert.ok(panes.length>200);
 assert.ok(group.children.find(m=>m.name.endsWith('windows')).castShadow,'Glass stops sun crossing the building');assert.equal(group.userData.cameraIgnore,true);
 assert.equal(new Set(panes.map(p=>p.seed)).size,panes.length);for(const p of panes)assert.ok(p.width>.3&&p.height>.3);
 for(const b of blocks()){const l=blockLayout(b);assert.ok(l.storey>2.7&&l.storey<3.4);}
});

test('switching looks swaps buildings and colours, and switching back restores them',()=>{
 const f=fixture(),hex=0x3d6458,wall=f.visualKit.masonry(hex),trim=f.ledge(hex),before=[wall.color.getHex(),trim.color.getHex()];f.detail.update({x:-60,z:0});
 const classicDetail=f.detail.meshes.filter(m=>m.userData.classicDetail);assert.ok(classicDetail.length>0&&classicDetail.every(m=>m.visible));
 assert.equal(f.block.built,null,'Nothing is built until the new look is used');
 f.block.set(true);f.detail.update({x:-60,z:0});assert.equal(f.classic.visible,false);assert.equal(f.other.visible,true);assert.ok(classicDetail.every(m=>!m.visible));assert.ok(f.detail.meshes.some(m=>m.visible));
 assert.equal(wall.color.getHex(),NATURAL_PALETTE[hex]);const built=f.block.built;f.block.update(.5);
 f.block.set(false);f.detail.update({x:-60,z:0});assert.equal(f.classic.visible,true);assert.equal(built.group.visible,false);assert.ok(classicDetail.every(m=>m.visible));assert.deepEqual([wall.color.getHex(),trim.color.getHex()],before);
 f.block.set(true);assert.equal(f.block.built,built,'The second switch reuses the first build');
});

test('a failed build keeps the classic buildings on screen',()=>{
 const f=fixture(),warn=console.warn;console.warn=()=>{};f.visualKit.pbr={...f.pbr,surface(){throw new Error('no memory');}};
 try{assert.equal(f.block.set(true),false);assert.equal(f.block.set(true),false);}finally{console.warn=warn;}assert.equal(f.classic.visible,true);f.block.update(1);
});

test('weathered surfaces are separate from plain ones and still receive scanned textures',()=>{
 const pbr=createCityMaterials(),plain=pbr.surface('brick',0xffffff),worn=pbr.surface('brick',0xffffff,{weathered:true});assert.notEqual(plain,worn);assert.equal(plain.vertexColors,false);assert.equal(worn.vertexColors,true);assert.notEqual(plain.customProgramCacheKey(),worn.customProgramCacheKey());
 const t=new THREE.Texture();pbr.upgrade('brick',{map:t,normalMap:t,packed:t,tile:1});assert.equal(worn.map,t);
 const shader={vertexShader:THREE.ShaderLib.physical.vertexShader,fragmentShader:THREE.ShaderLib.physical.fragmentShader};worn.onBeforeCompile(shader);assert.match(shader.fragmentShader,/upright\*smoothstep/);
});
