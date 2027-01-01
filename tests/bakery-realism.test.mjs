import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document=globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {createCityMaterials}=await import('../assets/city-materials.js'),{createCivicWorld}=await import('../assets/civic-world.js'),{buildCivicInteriors}=await import('../assets/civic-interiors.js'),{createFacadeKit}=await import('../assets/facade-kit.js'),{SURFACES,shopSurface}=await import('../assets/shop-surfaces.js'),{bakerClothes,bodyFront}=await import('../assets/bakery-people.js'),{BAKERY_LIGHT}=await import('../assets/bakery-light.js'),{createShopLight}=await import('../assets/shop-light.js');
const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},obstacles=[];
const characters={create:o=>{const g=new THREE.Group();g.position.set(o.x,.21,o.z);return g;},setAppearance(){},setActivity(){},setSeated(){}};
const civic=createCivicWorld({scene:new THREE.Scene(),visualKit,obstacles,buildings:[],groundSurfaces:[],characters});

test('The oven, back counter and bread table are solid, and a child can still walk to the till and every seat',()=>{
 const blocked=(x,z,r=.36)=>obstacles.some(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r),step=.12,key=(x,z)=>Math.round(x/step)+','+Math.round(z/step),seen=new Set(),queue=[[-42,-81]];
 for(const [x,z] of [[-46.75,-99.1],[-43.72,-92],[-48.2,-96.6],[-42,-99.4]])assert.ok(blocked(x,z,0),`${x},${z} can be walked through`);
 assert.ok(!blocked(-42,-81));while(queue.length){const [x,z]=queue.pop(),k=key(x,z);if(seen.has(k)||!civic.bakeryInside({x,z})||blocked(x,z))continue;seen.add(k);queue.push([x+step,z],[x-step,z],[x,z+step],[x,z-step]);}
 const reached=(x,z,r)=>[...seen].some(k=>{const [a,b]=k.split(',');return Math.hypot(a*step-x,b*step-z)<r;});
 assert.ok(reached(-38,-95.6,.25),'the till');assert.ok(reached(-46.7,-97.6,.3),'the front of the oven');for(const s of civic.seats.filter(s=>civic.roomAt(s)==='bakery'))assert.ok(reached(s.x,s.z,1.5),'seat at '+[s.x,s.z]);
});

test('The room fits its kit: ovens, flour and tables stay inside the walls and off the customer side of the till',()=>{
 for(const lite of [false,true]){const {group}=buildCivicInteriors({visualKit,document,furniture:civic.furniture,only:'bakery',lite}),names=new Set(),p=new THREE.Vector3();group.updateMatrixWorld(true);
  group.traverse(m=>{if(!m.isMesh)return;names.add(m.material.name);const at=m.geometry.attributes.position;for(let i=0;i<at.count;i++){p.fromBufferAttribute(at,i).applyMatrix4(m.matrixWorld);if(p.z<-80.5&&!/planting|contact shadows/.test(m.material.name))assert.ok(p.x>-48.75&&p.x<-35.2&&p.z>-99.78,m.material.name+' at '+p.toArray());
   // Orders and mixing bowls are set down on this board.
   if(p.y>1.4&&p.y<1.7)assert.ok(!(Math.abs(p.x+38)<.34&&Math.abs(p.z+96.45)<.18),m.material.name+' on the order board');}});
  for(const n of ['Bread crust','Lamplit timber','Lamplit marble'])assert.ok(names.has(n),n);}
});

test('Crust, timber and marble keep the room light they had, and take the stored light too',()=>{
 const {materials}=createFacadeKit({visualKit}),light=createShopLight(BAKERY_LIGHT),keys=new Set();
 for(const kind of Object.keys(SURFACES)){const m=materials[kind];keys.add(m.customProgramCacheKey());light.surface(m);const s={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(s);
  assert.ok(s.fragmentShader.includes(SURFACES[kind])&&s.fragmentShader.includes('roughnessFactor=shopRough'));assert.match(s.fragmentShader,/mix\(roomCorners/,'dark corners give way to the stored light');assert.match(s.fragmentShader,/cafeLight\(vCafe,cn\)/);assert.equal(s.fragmentShader.match(/varying vec3 vRoomAt/g).length,1);}
 assert.equal(keys.size,Object.keys(SURFACES).length,'each needs its own program');
});

test('The apron is cut to the body and never sinks into it',()=>{
 const body=new THREE.Group(),torso=new THREE.Group();body.position.set(-38,.21,-98);const chest=new THREE.Mesh(new THREE.SphereGeometry(.2,40,60));chest.scale.set(1,2.4,.9);body.add(chest,torso);
 const front=bodyFront(body,torso),{cap,apron}=bakerClothes(front);assert.ok(Math.abs(front(0,0)-.18)<.01,'measured from the model: '+front(0,0));
 let worn=0;for(const m of apron.children.filter(m=>m.geometry.index&&m.geometry.type==='BufferGeometry')){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){assert.ok(p.getZ(i)>=front(p.getX(i),p.getY(i)));worn++;}}
 assert.ok(worn>600);assert.ok(cap.children.length===2&&new THREE.Box3().setFromObject(cap).min.y>.1,'the cap sits above the eyes');
});

test('Signs and the chalkboard are lit by the room, so they can be read in the evening',async()=>{
 const {createMapleBakery}=await import('../assets/maple-bakery.js'),{createCafeActivity}=await import('../assets/cafe-activity.js'),scene=new THREE.Scene(),civicWorld=createCivicWorld({scene,visualKit,obstacles:[],buildings:[],groundSurfaces:[],characters}),b=createMapleBakery({scene,visualKit,characters,civicWorld,cafeActivity:createCafeActivity({scene,characters,civicWorld}),document,load:async()=>false}),signs=[];
 b.group.traverse(m=>{if(m.isMesh&&m.material.name==='Mounted letters')signs.push(m);});assert.ok(signs.length>=7);
 for(const m of signs){assert.match(m.material.customProgramCacheKey(),/^stored-/);m.geometry.computeBoundingBox();const c=m.geometry.boundingBox.getCenter(new THREE.Vector3());assert.ok(c.x>-48.7&&c.x<-35.3&&c.z>-99.7&&c.z<-80,m.name+' at '+c.toArray());assert.equal(m.position.lengthSq(),0);}
});

test('The cafe cashier puts on an apron once, when she stands still and someone is near',async()=>{
 const {createMapleCafe}=await import('../assets/maple-cafe.js'),{createCafeActivity}=await import('../assets/cafe-activity.js'),scene=new THREE.Scene(),civicWorld=createCivicWorld({scene,visualKit,obstacles:[],buildings:[],groundSurfaces:[],characters}),cafeActivity=createCafeActivity({scene,characters,civicWorld}),maya=cafeActivity.cashier,visual=new THREE.Group(),torso=new THREE.Group();
 visual.add(new THREE.Mesh(new THREE.SphereGeometry(.2,30,30)));maya.add(visual,torso);const cafe=createMapleCafe({scene,visualKit,characters:{...characters,actors:[]},civicWorld,cafeActivity,document,load:async()=>false}),player=new THREE.Group();player.userData.character={};
 maya.userData.character={visual,accessories:{torso},activity:{type:'brew'}};player.position.set(-25,.21,-36);cafe.update(player);assert.equal(torso.children.length,0,'not with her arms out');
 maya.userData.character.activity.type='idle';player.position.set(80,.21,0);cafe.update(player);assert.equal(torso.children.length,0,'not from far away');
 player.position.set(-25,.21,-36);cafe.update(player);cafe.update(player);assert.equal(torso.children.length,1);
});

test('Phones draw the shops with the finest pattern layers left out',()=>{
 for(const lite of [false,true]){const {materials}=createFacadeKit({visualKit,lite});for(const kind of Object.keys(SURFACES))assert.equal('SHOP_LITE' in (materials[kind].defines||{}),lite,kind);}
 for(const kind of ['rug','fabric','plastered'])assert.equal(SURFACES[kind].split('#ifndef SHOP_LITE\n').length,SURFACES[kind].split('\n#endif\n').length,kind);
});
