import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {BLOCK_STYLES,NATURAL_PALETTE,isMapleBlock,blockLayout,createMapleBlock,forecourtDepth} from '../assets/maple-block.js';
import {SHOP_KINDS,shopKind,roomPane,roomPanesGeometry} from '../assets/room-windows.js';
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

// Every shop building that index.html places, read from its own source.
function placed(){
 const list=[],line=html.split('\n').find(l=>l.startsWith('const coords=[')),towers=html.split('\n').find(l=>l.startsWith('/* Taller downtown landmarks')),building=(x,z,w,d,height)=>list.push({x,z,w,d,height,shop:true,mapleBlock:true});
 for(const src of [line,towers])new Function('building','glassTower','cube','scene','concrete','buildings',src)(building,()=>{},()=>{},null,null,[]);return list;
}
test('every downtown shop building has a style, no style is left over, and phones never split them out',()=>{
 const keys=placed().map(b=>b.x+','+b.z);assert.equal(keys.length,23);assert.deepEqual([...keys].sort(),Object.keys(BLOCK_STYLES).sort());
 for(const b of placed())assert.ok(isMapleBlock(b.x,b.z));assert.equal(isMapleBlock(42,30),false,'The clothing store is its own building');assert.match(html,/const mapleBlock=!mobileGraphics&&isMapleBlock\(x,z\)/);
 for(const [x,z] of [[18,90],[-42,30],[78,-38],[143,90],[-90,90]])assert.ok(html.includes(','+x+','+z+','),'Mission business keeps its name');
});

test('new buildings keep the classic outline, stay hollow-proof and fit a fixed budget',()=>{
 const all=placed(),f=fixture(all),start=performance.now();f.block.set(true);assert.ok(f.block.active);assert.ok(performance.now()-start<6000);const {group,panes}=f.block.built;let triangles=0;const at=new THREE.Vector3();
 for(const mesh of group.children){const g=mesh.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;const paving=mesh.material.name==='PBR concrete';
  for(let i=0;i<g.attributes.position.count;i++){at.fromBufferAttribute(g.attributes.position,i);if(!Number.isFinite(at.x+at.y+at.z))assert.fail(mesh.name);if(paving){if(at.y>.12)assert.fail('paving');continue;}
   // Below head height nothing passes the .35 m collision margin.
   let near=Infinity,b;for(const c of all){const o=Math.max(Math.abs(at.x-c.x)-c.w/2,Math.abs(at.z-c.z)-c.d/2);if(o<near){near=o;b=c;}}
   if(near>(at.y<2.4?.35:1.2)||at.y>b.height+4.5)assert.fail(`${mesh.name} at ${at.toArray()}`);}}
 console.log('Downtown:',triangles,'triangles,',group.children.length,'meshes,',panes.length,'windows');
 assert.ok(triangles<24*15000,String(triangles));assert.ok(group.children.length<=150,String(group.children.length));assert.ok(panes.length>1200);
 assert.ok(group.children.filter(m=>m.name.endsWith('windows')).every(m=>m.castShadow),'Glass stops sun crossing the building');assert.equal(group.userData.cameraIgnore,true);
 assert.equal(new Set(panes.map(p=>p.seed)).size,panes.length);for(const p of panes)assert.ok(p.width>.3&&p.height>.3);
 for(const b of all){const l=blockLayout(b);assert.ok(l.storey>2.7&&l.storey<3.4,b.height+' '+l.storey);}
});

test('shop windows are stocked to match the name over the door',()=>{
 for(const [name,kind] of [['CITY FLORIST','flowers'],['MAPLE DINER','dining'],['PARKSIDE DELI','dining'],['MAPLE MOTORS · SERVICE','workshop'],['MAPLE HOMES','office'],['BOOK NOOK','books'],['QUILL PAPER CO','books'],['GREENLEAF MARKET','market'],['HARBOR MUSIC','goods']])assert.equal(shopKind(name),kind);
 const g=roomPanesGeometry([roomPane({centre:[0,0,0],normal:[0,1],width:2,height:2,shop:'dining'}),roomPane({centre:[0,0,0],normal:[0,1],width:2,height:2})]);assert.equal(g.attributes.room.getY(0),SHOP_KINDS.dining);assert.equal(g.attributes.room.getY(4),0);
});

test('forecourts stop before the pavement and never cross a road',()=>{
 const streets=[-120,-60,0,60,120];
 for(const b of placed())for(const side of [-1,1]){const deep=forecourtDepth(b,side,streets),edge=b.z+side*(b.d/2+.15+deep);assert.ok(deep>=0&&deep<=9.4);if(deep>.5)assert.ok(streets.every(s=>Math.abs(edge-s)>=10.4),b.x+','+b.z);}
 assert.equal(forecourtDepth({z:145,d:18},1,streets),0,'No road beyond, no forecourt');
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
