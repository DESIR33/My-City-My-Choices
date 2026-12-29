import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createGrassField,bladeGeometry,lawnRole,GRASS_RINGS,MASK_SPAN} from '../assets/grass-field.js';
import {createStreetTrees,treeWood,treeCrown,TREE_KINDS,TREE_NEAR} from '../assets/street-trees.js';
import {planWear,WEAR_AREA} from '../assets/street-wear.js';
import {createNewLookGround,grassShare,inGround} from '../assets/new-look-ground.js';
import {createCityMaterials} from '../assets/city-materials.js';

const ctx=new Proxy({},{get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};
const streets=[-120,-60,0,60,120];
function gpu(){const log=[];let target=null,auto=true;const colour=new THREE.Color(0x123456);return {log,shadowMap:{needsUpdate:true},getRenderTarget:()=>target,setRenderTarget(t){target=t;},getClearColor:c=>c.copy(colour),getClearAlpha:()=>.7,setClearColor(c){colour.set(c);},get autoClear(){return auto;},set autoClear(v){auto=v;},clear(){},render(scene,camera){log.push({mask:camera.layers.mask,override:scene.overrideMaterial,shadow:this.shadowMap.needsUpdate,target});}};}
function city(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(1,0,0);const pbr=createCityMaterials(),visualKit={pbr,lightDirection:new THREE.Vector3(0,1,0),sun:new THREE.DirectionalLight()},renderer=gpu();
 const lawn=new THREE.Mesh(new THREE.BoxGeometry(100,.1,100),pbr.surface('grass',0x3c6335)),path=new THREE.Mesh(new THREE.BoxGeometry(2,.2,20),pbr.surface('concrete',0x999999)),ring=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()),person=new THREE.Group();person.userData.character={};person.add(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial()));
 const trees=[[-71,-15,.8,0],[-40,-11,.8,1],[90,20,.55,2],[900,0,1,0]].map(([x,z,size,species])=>{const g=new THREE.Group();g.position.set(x,-.07,z);g.userData.tree={size,species};return g;});
 const range=new THREE.Group(),hill=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());hill.userData.hill=true;range.add(hill);scene.add(lawn,path,ring,person,...trees,range);
 return {scene,renderer,visualKit,lawn,path,ring,person,trees,hill};
}

test('only lawns count as grass, and people, markers and glass are left out of the picture',()=>{
 const c=city();assert.equal(lawnRole(c.lawn),'grass');assert.equal(lawnRole(c.path),'solid');assert.equal(lawnRole(c.ring),null);assert.equal(lawnRole(new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({transparent:true}))),null);assert.equal(lawnRole(new THREE.Group()),null);
});

test('the lawn picture is taken rarely and leaves the renderer and scene as they were',()=>{
 const c=city(),field=createGrassField({scene:c.scene,renderer:c.renderer}),p=new THREE.Vector3(-83,.05,-22),background=c.scene.background;
 field.update(p);assert.equal(field.captures,1);assert.equal(c.renderer.log.length,2);assert.ok(c.renderer.log.every(l=>l.shadow===false&&l.override&&l.target===field.target));
 assert.equal(c.scene.background,background);assert.equal(c.scene.overrideMaterial,null);assert.equal(c.renderer.getRenderTarget(),null);assert.equal(c.renderer.autoClear,true);assert.equal(c.renderer.getClearColor(new THREE.Color()).getHex(),0x123456);assert.equal(c.renderer.shadowMap.needsUpdate,true);
 c.scene.traverse(o=>assert.equal(o.layers.mask,1,'Layers are restored'));
 for(let i=0;i<200;i++)field.update(p);assert.equal(field.captures,1,'Standing still costs nothing');
 for(let x=-83;x<57;x+=1)field.update(new THREE.Vector3(x,.05,-22));assert.ok(field.captures<=7);
 assert.ok(MASK_SPAN/2-34>=GRASS_RINGS.at(-1).size*.49,'Blades never reach the edge of the picture');
 c.renderer.render=()=>{throw new Error('lost');};field.refresh();assert.throws(()=>field.update(p));assert.equal(c.scene.overrideMaterial,null);c.scene.traverse(o=>assert.equal(o.layers.mask,1));
});

test('blade counts stay within budget and thin evenly',()=>{
 const total=GRASS_RINGS.reduce((n,r)=>n+r.count,0);assert.ok(total*3<700000);const g=bladeGeometry(1000);assert.equal(g.index.count/3,3);const xs=Array.from({length:200},(_,i)=>g.attributes.blade.getX(i));assert.ok(Math.abs(xs.reduce((a,b)=>a+b)/200-.5)<.08);
 assert.equal(grassShare('ultra',false),1);assert.ok(grassShare('ultra',true)<.5);assert.ok(grassShare('smooth',false)<1);assert.equal(grassShare('basic',false),0);
 const c=city(),f=createGrassField(c);f.setShare(.35);assert.equal(f.meshes[0].geometry.instanceCount,Math.round(GRASS_RINGS[0].count*.35));f.setShare(0);assert.ok(f.meshes.every(m=>!m.visible));f.setShare(1);assert.ok(f.meshes.every(m=>m.visible));
});

test('every tree is drawn once, near or far, in a fixed number of draws',()=>{
 const c=city(),trees=Array.from({length:60},(_,i)=>({x:-150+i*5,y:-.07,z:(i%7)*9,size:.8,species:i%3})),t=createStreetTrees({scene:c.scene,trees,visualKit:c.visualKit,document});
 for(const x of [-150,0,140]){t.update(new THREE.Vector3(x,0,20));const crowns=t.kinds.flatMap(k=>[k.near[1],k.far[1]]);assert.equal(crowns.reduce((n,m)=>n+m.count,0),60);assert.equal(t.kinds.reduce((n,k)=>n+k.near[1].count,0),trees.filter(q=>Math.hypot(q.x-x,q.z-20)<=TREE_NEAR).length);}
 assert.equal(t.group.children.length,12);assert.equal(t.update(new THREE.Vector3(141,0,20)),false,'Small moves upload nothing');
 TREE_KINDS.forEach((k,i)=>{for(const far of [false,true]){const wood=treeWood(k,i+2,far),crown=treeCrown(k,i+2,far);for(const g of [wood,crown]){g.computeBoundingBox();assert.ok([...g.attributes.position.array].every(Number.isFinite));assert.ok(g.boundingBox.max.y<k.height*1.35&&g.boundingBox.min.y>=-.2,k.name);assert.ok(Math.max(g.boundingBox.max.x,-g.boundingBox.min.x)<k.crown[0]*1.6,k.name+' '+g.boundingBox.max.x);}assert.ok(crown.boundingBox.min.y>1.2,'Crowns clear a walking adult');assert.ok(wood.index.count/3+crown.index.count/3<(far?600:3000));}});
});

test('street wear stays on lanes and pavements inside its area',()=>{
 const marks=planWear({streets,trees:[{x:-71,z:-15}]});assert.ok(marks.length>600&&marks.length<2400,String(marks.length));
 for(const m of marks){assert.ok(m.x>=WEAR_AREA.minX&&m.x<=WEAR_AREA.maxX&&m.z>=WEAR_AREA.minZ&&m.z<=WEAR_AREA.maxZ);const near=Math.min(...streets.flatMap(s=>[Math.abs(m.x-s),Math.abs(m.z-s)]));assert.ok(near<=(m.y>.2?9.01:9.8),JSON.stringify(m));assert.ok(m.y<.22);}
 // A repair patch never covers a crossing or a painted line's junction.
 for(const m of marks.filter(q=>q.cell===3))assert.ok(streets.every(s=>Math.abs(s-m.x)<3||Math.abs(s-m.x)>13)&&streets.every(s=>Math.abs(s-m.z)<3||Math.abs(s-m.z)>13),JSON.stringify(m));
 assert.deepEqual(planWear({streets}),planWear({streets}),'The same street every visit');
});

test('switching looks swaps trees and hills and restores them; other districts are untouched',()=>{
 const c=city(),ground=createNewLookGround({scene:c.scene,renderer:c.renderer,visualKit:c.visualKit,streets,document}),classic=c.hill.material,p=new THREE.Vector3(-83,.05,-22);
 ground.update(p);assert.equal(ground.parts,null);ground.set(true);ground.update(p,{quality:'ultra'});assert.deepEqual(c.trees.map(t=>t.visible),[false,false,false,true]);assert.notEqual(c.hill.material,classic);assert.equal(ground.parts.grass.share,1);
 ground.update(p,{quality:'ultra',adaptive:true});assert.ok(ground.parts.grass.share<.5);ground.update(new THREE.Vector3(900,0,0),{quality:'ultra'});assert.equal(ground.parts.grass.share,0);assert.equal(inGround({x:900,z:0}),false);
 const parts=ground.parts;ground.set(false);assert.ok(c.trees.every(t=>t.visible));assert.equal(c.hill.material,classic);assert.ok(!parts.trees.group.visible&&!parts.wear.mesh.visible&&!parts.grass.group.visible);ground.set(true);assert.equal(ground.parts,parts);
});

test('a part that fails leaves its classic version and the other parts working',()=>{
 const c=city(),warnings=[];c.visualKit.pbr={...c.visualKit.pbr,surface(){throw new Error('no memory');}};const ground=createNewLookGround({scene:c.scene,renderer:c.renderer,visualKit:c.visualKit,streets,document,warn:m=>warnings.push(m)});
 ground.set(true);assert.ok(c.trees.every(t=>t.visible));assert.ok(ground.parts.wear&&ground.parts.grass);assert.equal(warnings.length,1);
 c.renderer.render=()=>{throw new Error('lost');};ground.update(new THREE.Vector3(-83,0,-22),{quality:'ultra'});assert.equal(ground.parts.grass,null);ground.update(new THREE.Vector3(-83,0,-22),{quality:'ultra'});ground.set(false);ground.set(true);assert.equal(warnings.length,2);
});
