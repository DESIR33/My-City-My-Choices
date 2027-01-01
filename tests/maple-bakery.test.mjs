import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document=globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {createCityMaterials}=await import('../assets/city-materials.js'),{createCivicWorld}=await import('../assets/civic-world.js'),{createCafeActivity}=await import('../assets/cafe-activity.js'),{createMapleCafe}=await import('../assets/maple-cafe.js'),{createMapleBakery}=await import('../assets/maple-bakery.js'),{BAKERY_LIGHT:L}=await import('../assets/bakery-light.js'),{CAFE_LIGHT}=await import('../assets/cafe-light.js'),{orderModel,biteModel,FOOD}=await import('../assets/cafe-food.js'),{PICTURED,foodPicture}=await import('../assets/cafe-counter.js'),{CAFE_MENU,BAKERY_MENU,menuPrice,buyBakeryOrder,freshCityLife,restoreCityLife}=await import('../assets/city-rules.js');
const file=name=>new URL('../assets/bakery/'+name,import.meta.url),html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function world(){
 const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},scene=new THREE.Scene(),actors=[];
 const characters={actors,create(o){const a=new THREE.Group();a.position.set(o.x,.21,o.z);a.userData.character={};actors.push(a);return a;},setAppearance(){},setSeated(a,s){a.userData.character.seated=s;},setActivity(a,type,held){a.userData.character.activity={type,held};}};
 const obstacles=[],civicWorld=createCivicWorld({scene,visualKit,obstacles,buildings:[],groundSurfaces:[],characters});return {scene,visualKit,characters,obstacles,civicWorld,cafeActivity:createCafeActivity({scene,characters,civicWorld})};
}
const at=(x,z)=>{const p=new THREE.Group();p.position.set(x,.21,z);p.userData.character={};return p;},triangles=g=>{let n=0;g.traverse(m=>{if(m.isMesh)n+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3;});return n;};

test('Every device gets the finished bakery, lighter on phones, without touching the cafe or the fire station',()=>{
 const count={};for(const mobile of [false,true]){const w=world(),b=createMapleBakery({...w,document,mobile,load:async()=>false});assert.ok(b.group.parent&&b.shop.parent);assert.ok(b.classic.length>30&&b.classic.every(o=>!o.visible));
  assert.ok([...w.civicWorld.cafeClassic,...w.civicWorld.classic].every(o=>o.visible));count[mobile]=triangles(b.group);}
 console.log('Bakery room triangles:',count);assert.ok(count.true<75000&&count.true<count.false*.5);
 assert.match(html,/createMapleBakery\(\{[^}]*mobile:mobileGraphics\}\)/);assert.match(html,/mapleBakery\?\.lampRoom\(player\.position\)/);
});

test('If the finished bakery cannot be built, the plain one stays',()=>{
 const w=world(),warn=console.warn;console.warn=()=>{};const b=createMapleBakery({...w,civicWorld:{...w.civicWorld,furniture:null},document});console.warn=warn;assert.equal(b.group,null);assert.ok(b.classic.every(o=>o.visible));b.update(at(-42,-85),{},0,.1);assert.equal(b.lampRoom({x:-42,z:-85}),null);
});

test('A baker stands at the counter and guests sit with their order, leaving a chair at every table',()=>{
 for(const mobile of [false,true]){const w=world(),b=createMapleBakery({...w,document,mobile,load:async()=>false}),before=w.characters.actors.length;
  b.update(at(80,40),{},0,.1);assert.equal(w.characters.actors.length,before,'nobody is made until someone comes near');
  for(let i=0;i<200;i++)b.update(at(-42,-85),{},0,.1);const baker=b.baker(),{guests}=b.people;assert.equal(guests.length,mobile?2:3);assert.ok(baker.visible&&baker.position.z<-97.65&&baker.position.z>-99.3,'between the counter and the shelves');
  for(const g of guests){assert.ok(g.actor.userData.character.seated&&g.seat.occupiedBy);assert.equal(g.order.userData.id,g.item);const table=w.civicWorld.furniture.find(t=>t.kind==='table'&&Math.hypot(t.x-g.seat.x,t.z-g.seat.z)<1.6);assert.ok(w.civicWorld.seats.some(s=>s!==g.seat&&!s.occupiedBy&&Math.hypot(s.x-table.x,s.z-table.z)<1.6));}
  b.update(at(-38,-95.5),{},0,.1);assert.ok(baker.userData.character.lookAt);b.handOver();b.update(at(-38,-95.5),{},0,.1);assert.equal(baker.userData.character.activity.type,'handoff');
  b.update(at(-42,-20),{},0,.1);assert.ok(!baker.visible&&guests.every(g=>!g.actor.visible));}
});

test('Walking from one shop to the other hands the people over, and only the nearest shop has them',()=>{
 const w=world(),game={...w,document,load:async()=>false},cafe=createMapleCafe(game),bakery=createMapleBakery(game),guest=w.cafeActivity.cashier,go=z=>{const p=at(-34,z);for(let i=0;i<25;i++){cafe.update(p);bakery.update(p,{},0,.05);}};
 go(-34);assert.ok(guest.userData.character.lively);go(-88);assert.ok(!guest.userData.character.lively&&bakery.baker().userData.character.lively);go(-34);assert.ok(guest.userData.character.lively&&!bakery.baker().userData.character.lively);go(90);assert.ok(!guest.userData.character.lively);
});

test('What you buy is in your hands, survives a reload, and cannot be invented by a save',()=>{
 for(const {id,price} of BAKERY_MENU){const r=buyBakeryOrder(freshCityLife(),menuPrice({price}),id,2);assert.equal(r.wallet,0);assert.deepEqual(r.state.cafeService.held,{id,remaining:35});assert.deepEqual(restoreCityLife(JSON.parse(JSON.stringify(r.state))).cafeService.held,{id,remaining:35});}
 const s=freshCityLife();s.cafeService.held={id:'cake',remaining:5};assert.equal(restoreCityLife(s).cafeService.held,undefined);assert.equal(buyBakeryOrder(freshCityLife(),0,'roll').state.cafeService.held,undefined);
 const w=world(),state=buyBakeryOrder(freshCityLife(),5000,'muffin').state,p=at(-37.6,-85);w.cafeActivity.update(.1,state,p);assert.equal(p.userData.character.activity.type,'carry');
});

test('Each bakery item looks like itself, is the size of the real thing and has its own picture',()=>{
 const seen=new Set();for(const {id} of BAKERY_MENU){const o=orderModel(id),g=o.children[0].geometry,b=g.boundingBox;seen.add(g);assert.ok(b.max.y<.13&&b.max.x-b.min.x<.2,id);assert.ok(b.min.y>-.001);assert.ok(g.attributes.position.count/3<2500);if(id!=='milk'){assert.ok(FOOD.has(id));assert.notEqual(biteModel(id).children[0].geometry,g);}}
 assert.equal(seen.size,BAKERY_MENU.length);assert.equal(new Set(PICTURED).size,CAFE_MENU.length+BAKERY_MENU.length);assert.match(foodPicture('milk'),/--food:10"/);assert.match(html,new RegExp(`100%/${PICTURED.length-1}\\) 0/${PICTURED.length}00%`));
});

test('The stored light belongs to the room as it is now, at full quality, and never mixes with the cafe',()=>{
 const bake=JSON.parse(readFileSync(file('bake.json')));assert.equal(bake.layout,L.layout(world().civicWorld.furniture),'run node tools/bake-shop-light.mjs bakery after moving anything');assert.equal(bake.quality,'full');assert.ok(existsSync(file('floor.webp')));
 const {a,b}=L.decode(gunzipSync(readFileSync(file('light.bin.gz')))),{lo,size,cells:[nx,ny,nz]}=L.grid,see=(d,x,y,z)=>d[(Math.floor((z-lo[2])/size[2]*nz)*nx*ny+Math.floor((y-lo[1])/size[1]*ny)*nx+Math.floor((x-lo[0])/size[0]*nx))*4+3];
 assert.ok(see(a,-45,1.6,-88)>see(a,-41.5,1.6,-91.5),'brighter under a lamp');assert.ok(see(b,-42,1.2,-81)>see(b,-42,1.2,-97)*1.3,'daylight comes from the front');
 const compile=light=>{const m=light.surface(new THREE.MeshStandardMaterial()),s={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s);return {s,key:m.customProgramCacheKey()};},x=compile(L),y=compile(CAFE_LIGHT);
 assert.notEqual(x.key,y.key);assert.notEqual(x.s.uniforms.cafeA,y.s.uniforms.cafeA);assert.ok(x.s.fragmentShader.includes('vCafe.z<(vCafeN.z<-.5?-79.700:-80.020)'));
});
test('The grocery store’s stored light belongs to the room as it is now, at full quality',async()=>{
 const {MARKET_LIGHT}=await import('../assets/market-light.js'),at=name=>new URL('../assets/market/'+name,import.meta.url),bake=JSON.parse(readFileSync(at('bake.json')));
 assert.equal(bake.layout,MARKET_LIGHT.layout(world().civicWorld.furniture),'run node tools/bake-shop-light.mjs market after moving anything');assert.equal(bake.quality,'full');assert.ok(existsSync(at('floor.webp')));
 const {a,b}=MARKET_LIGHT.decode(gunzipSync(readFileSync(at('light.bin.gz'))));assert.ok(a.some(v=>v>0)&&b.some(v=>v>0));
});
