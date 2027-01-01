import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document=globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {createCityMaterials}=await import('../assets/city-materials.js'),{createCivicWorld}=await import('../assets/civic-world.js'),{createCafeActivity}=await import('../assets/cafe-activity.js'),{createMapleCafe}=await import('../assets/maple-cafe.js'),{CAFE_LIGHT}=await import('../assets/cafe-light.js'),{grid:CAFE_GRID,layout:cafeLayout,decode:decodeCafeLight,surface:storedCafeLight,setHour:setCafeHour}=CAFE_LIGHT,{orderModel,biteModel,FOOD}=await import('../assets/cafe-food.js'),{CAFE_MENU,freshCityLife}=await import('../assets/city-rules.js'),{createFacadeKit}=await import('../assets/facade-kit.js');
const file=name=>readFileSync(new URL('../assets/cafe/'+name,import.meta.url)),html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function world(){
 const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},scene=new THREE.Scene(),actors=[];
 const characters={actors,create(o){const a=new THREE.Group();a.position.set(o.x,.21,o.z);a.userData.character={};actors.push(a);return a;},setAppearance(){},setSeated(a,s){a.userData.character.seated=s;},setActivity(a,type,held){a.userData.character.activity={type,held};}};
 const civicWorld=createCivicWorld({scene,visualKit,obstacles:[],buildings:[],groundSurfaces:[],characters});return {scene,visualKit,characters,civicWorld,cafeActivity:createCafeActivity({scene,characters,civicWorld})};
}
const triangles=g=>{let n=0;g.traverse(m=>{if(m.isMesh)n+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;});return n;};

test('Every device gets the finished cafe, lighter on phones, and the plain furniture steps aside',()=>{
 const count={};for(const mobile of [false,true]){const w=world(),cafe=createMapleCafe({...w,document,mobile,load:async()=>false});assert.ok(cafe.group.parent&&cafe.shop.parent);assert.ok(cafe.classic.length>40&&cafe.classic.every(o=>!o.visible));assert.ok(w.civicWorld.bakeryClassic.every(o=>o.visible),'the bakery keeps its own');count[mobile]=triangles(cafe.group);
  const player=new THREE.Group();player.position.set(-300,0,0);cafe.update(player);assert.equal(cafe.group.visible,false,'not drawn from far away');player.position.set(-30,.21,-32);cafe.update(player);assert.equal(cafe.group.visible,true);}
 console.log('Cafe room triangles:',count);assert.ok(count.true<75000&&count.true<count.false*.45);assert.ok(count.false<230000);
 assert.match(html,/createMapleCafe\(\{[^}]*mobile:mobileGraphics\}\)/);assert.match(html,/without:\['cafe','bakery','market'\]/);
});

test('If the finished cafe cannot be built, the plain one stays',()=>{
 const w=world(),warn=console.warn;console.warn=()=>{};const cafe=createMapleCafe({...w,civicWorld:{...w.civicWorld,furniture:null},document});console.warn=warn;assert.equal(cafe.group,null);assert.ok(cafe.classic.every(o=>o.visible));cafe.update({});assert.equal(cafe.lampRoom({x:-30,z:-32}),null);
});

test('The stored light belongs to the room as it is now, at full quality',()=>{
 const bake=JSON.parse(file('bake.json'));assert.equal(bake.layout,cafeLayout(world().civicWorld.furniture),'run node tools/bake-shop-light.mjs cafe after moving anything');assert.equal(bake.quality,'full');assert.ok(file('light.bin.gz').length<750000&&file('floor.webp').length<150000);
 const {a,b}=decodeCafeLight(gunzipSync(file('light.bin.gz'))),{lo,size,cells:[nx,ny,nz]}=CAFE_GRID,at=(d,x,y,z)=>d[(Math.floor((z-lo[2])/size[2]*nz)*nx*ny+Math.floor((y-lo[1])/size[1]*ny)*nx+Math.floor((x-lo[0])/size[0]*nx))*4+3];
 assert.ok(at(a,-36,1.6,-34)>at(a,-33,1.6,-31.5),'brighter under a lamp');assert.ok(at(b,-30,1.2,-28)>at(b,-30,1.2,-39.5)*1.3,'daylight comes from the front');assert.throws(()=>decodeCafeLight(new ArrayBuffer(8)));
});

test('Daylight follows the hour and the lamps stay on',()=>{
 const m=storedCafeLight(new THREE.MeshStandardMaterial()),shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(shader);const {cafeDay,cafeLamp}=shader.uniforms;
 setCafeHour({night:0,sun:.8});const noon=cafeDay.value.g;setCafeHour({night:0,sun:0});assert.ok(cafeDay.value.r>cafeDay.value.b,'low sun is warm');setCafeHour({night:1});assert.equal(cafeDay.value.g,0);assert.ok(noon>1&&cafeLamp.value.g>1);
 assert.ok(shader.fragmentShader.includes('cafeLight(vCafe,cn)')&&shader.vertexShader.includes('vCafe=position'));
 const kit=createFacadeKit({visualKit:world().visualKit}),s2={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};storedCafeLight(kit.materials.inside).onBeforeCompile(s2);assert.match(s2.fragmentShader,/mix\(roomCorners.*,1\.,cafeOn\);/);assert.match(s2.fragmentShader,/roomGlow\*\(1\.-cafeOn\)/);
});

test('Each menu item looks like itself and is the size of the real thing',()=>{
 const seen=new Set();for(const {id} of CAFE_MENU){const o=orderModel(id),g=o.children[0].geometry,b=g.boundingBox;seen.add(g);assert.ok(b.max.y<.19&&b.max.x-b.min.x<.26,id);assert.ok(b.min.y>-.001);assert.ok(g.attributes.position.count/3<2500);assert.equal(o.userData.foot===0,FOOD.has(id));if(FOOD.has(id))assert.notEqual(biteModel(id).children[0].geometry,g);}
 assert.equal(seen.size,CAFE_MENU.length);
});

test('Guests put their order on the table, lift it to enjoy it, and leave empty-handed',()=>{
 const {civicWorld,cafeActivity:cafe}=world(),state=freshCityLife(),player=new THREE.Group();player.position.set(-30,.21,-32);player.userData.character={};let set=0,lifted=0;
 for(let i=0;i<9000;i++){cafe.update(.05,state,player);for(const c of cafe.customers){const act=c.actor.userData.character.activity;
  if(c.phase==='dining'){assert.equal(c.order.userData.id,c.item);if(act.type==='idle'){set++;const y=c.actor.position.y+c.order.position.y-c.order.userData.foot;assert.ok(Math.abs(y-1.072)<.01);const w=c.actor.position,h=c.actor.rotation.y||c.seat.heading,p=c.order.position,x=w.x+p.x*Math.cos(h)+p.z*Math.sin(h),z=w.z-p.x*Math.sin(h)+p.z*Math.cos(h);assert.ok(civicWorld.furniture.some(t=>t.kind==='table'&&Math.hypot(t.x-x,t.z-z)<(t.size<1.2?.43:.77)),`order beside the table at ${x},${z}`);}
   else{lifted++;assert.ok(act.held===(FOOD.has(c.item)?c.bite:c.order));}}
  if(['outside','returning','arriving','queue'].includes(c.phase)){assert.equal(c.order,null);assert.notEqual(act?.type,'carry');}}}
 assert.ok(set>500&&lifted>500);
});
