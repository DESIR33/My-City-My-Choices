import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCityMaterials} from '../assets/city-materials.js';
import {createPlannedCommunity} from '../assets/planned-community.js';
import {buildHomeExteriors,dressedHomes,homeLayout,HOME_STYLES} from '../assets/home-exteriors.js';
import {joinExteriors} from '../assets/facade-kit.js';
import {createMapleBlock} from '../assets/maple-block.js';
import {COMMUNITY_HOMES} from '../assets/world-rules.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};
globalThis.document??=document;
function world(mobile=false){
 const pbr=createCityMaterials(),surface=k=>hex=>pbr.surface(k,hex),plain=()=>new THREE.MeshStandardMaterial();
 const base={pbr,atmosphere:{registerGlow(){},addStreetLight(){}},grass:plain(),concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('asphalt',0x333333),brick:surface('brick'),masonry:surface('stone'),siding:surface('siding'),roofing:surface('roof'),wood:surface('wood'),windowMaterial:plain};
 const visualKit=new Proxy(base,{get:(t,k)=>k in t?t[k]:()=>new THREE.Group()}),scene=new THREE.Scene(),obstacles=[];
 const community=createPlannedCommunity({scene,visualKit,obstacles,buildings:[],groundSurfaces:[],mobile});return {scene,visualKit,obstacles,community};
}
const points=(group,fn)=>{const p=new THREE.Vector3();group.updateMatrixWorld(true);group.traverse(m=>{if(m.isMesh)for(let i=0;i<m.geometry.attributes.position.count;i++)fn(p.fromBufferAttribute(m.geometry.attributes.position,i).applyMatrix4(m.matrixWorld),m);});};
const local=(h,p)=>{const s=h.heading===0?1:-1;return {x:s*(p.x-h.x),y:p.y,z:s*(p.z-h.z)};},homeAt=p=>dressedHomes().find(h=>Math.abs(p.x-h.x)<h.w/2+2&&Math.abs(p.z-h.z)<h.d/2+2.6);
const tagged=scene=>{const list=[];scene.traverse(m=>{if(m.isMesh&&m.userData.classicSkin)list.push(m);});return list;};
const w=world(),built=buildHomeExteriors({visualKit:w.visualKit});

test('every home but the scanned one is dressed, in four styles',()=>{
 assert.equal(dressedHomes().length,COMMUNITY_HOMES.length-1);assert.deepEqual([...new Set(dressedHomes().map(h=>HOME_STYLES[h.plan]))].sort(),[...HOME_STYLES].sort());
});
test('doors and garages stay clear, and nothing new reaches indoors or into the way',()=>{
 let seen=0;points(built.group,(p,m)=>{if(!Number.isFinite(p.x+p.y+p.z))assert.fail(m.name);const h=homeAt(p);if(!h)assert.fail(`${m.name} at ${p.toArray()} belongs to no home`);seen++;
  const l=local(h,p),L=homeLayout(h),front=h.d/2;
  if(l.y<6.2&&Math.abs(l.x)<h.w/2&&Math.abs(l.z)<front)assert.fail(`${h.address} has ${m.name} indoors at ${JSON.stringify(l)}`);
  if(l.y>.34&&l.y<2.8){for(const [x,half,z] of [[L.garageX,2.99,1],[L.doorX,.84,1],[L.rearDoorX,.84,-1]])if(Math.abs(l.x-x)<half&&l.z*z>front&&l.z*z<front+2)assert.fail(`${h.address} opening blocked by ${m.name} at ${JSON.stringify(l)}`);}
  if(l.y>.34&&l.y<2.3&&!/planting/.test(m.name)){const o=Math.min(...w.obstacles.map(o=>Math.hypot(Math.max(o.minX-p.x,0,p.x-o.maxX),Math.max(o.minZ-p.z,0,p.z-o.maxZ))));if(o>.45)assert.fail(`${h.address}: ${m.name} at ${JSON.stringify(l)} stands ${o} from any collider`);}});
 assert.ok(seen>1000);
});
test('the see-through windows of 139 Willow Way stay open',()=>{
 const h=COMMUNITY_HOMES.find(h=>h.id==='maple-grove-20'),L=homeLayout(h),ray=new THREE.Raycaster();built.group.updateMatrixWorld(true);
 for(const o of L.front){ray.set(new THREE.Vector3(h.x+o.x,o.y+o.h/2,h.z+h.d/2+1.2),new THREE.Vector3(0,0,-1));ray.far=1.6;assert.equal(ray.intersectObject(built.group,true).length,0,JSON.stringify(o));}
});
test('address plaques stay readable beside the porch post',()=>{
 for(const plaque of w.community.addressPlaques){const h=COMMUNITY_HOMES.find(h=>h.id===plaque.homeId);if(h.id==='maple-grove-1')continue;const x=local(h,{x:plaque.position.x,y:0,z:plaque.position.z}).x;assert.ok(h.w*.08-.25-x>.05,h.address+" number is centred behind the post");assert.ok(x-.61>-h.w*.23+3.17,h.address+' plaque overlaps the garage');}
});
test('triangles and draw calls stay inside the budget',()=>{
 let triangles=0,meshes=0;built.group.traverse(m=>{if(m.isMesh){meshes++;triangles+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;}});
 console.log('Homes:',triangles,'triangles,',meshes,'meshes');assert.ok(triangles<340000,String(triangles));assert.ok(meshes<110,String(meshes));
});
test('classic outsides swap out and back; doors, rooms and colliders never do',()=>{
 const classic=tagged(w.scene);assert.ok(classic.length>5);for(const d of w.community.doors)for(const m of classic)assert.notEqual(m,d.mesh);
 const before=JSON.stringify(w.obstacles),block=createMapleBlock({scene:w.scene,buildings:[{x:18,z:90,w:14,d:20,height:13,shop:true,mapleBlock:true}],visualKit:w.visualKit,document,civic:{classic,build:()=>joinExteriors(buildHomeExteriors({visualKit:w.visualKit}))}});
 block.set(true);assert.ok(classic.every(m=>!m.visible));block.update(1);block.set(false);assert.ok(classic.every(m=>m.visible));assert.equal(JSON.stringify(w.obstacles),before);
});
test('phones keep one undivided classic neighbourhood',()=>{assert.equal(tagged(world(true).scene).length,0);});
test('the game joins the homes to the other new places',()=>{assert.match(html,/joinExteriors\(buildCivicExteriors\(\{visualKit,document\}\),buildHomeExteriors\(\{visualKit\}\)\)/);});
