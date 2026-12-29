import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,existsSync,statSync} from 'node:fs';
import * as THREE from 'three';
import {SHOP_KINDS,HOME_ROOMS,ROOM_LAYERS,ROOM_ART_URL,BAKED,COVERS,roomPane,paneLook,roomPanesGeometry,buildingGlass,shopLight,createRoomGlass,loadWindowRooms,stackLayers} from '../assets/room-windows.js';
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const pane=(o={})=>roomPane({centre:[0,1,0],normal:[0,1],width:1.4,height:1.8,...o});
const shaded=m=>{const s={uniforms:{},vertexShader:THREE.ShaderLib.physical.vertexShader,fragmentShader:THREE.ShaderLib.physical.fragmentShader};m.onBeforeCompile(s);return s;};
const picture=(value,extra={})=>{const t=new THREE.CompressedTexture([{data:new Uint8Array(32).fill(value),width:8,height:4},{data:new Uint8Array(16).fill(value),width:4,height:4}],8,4,THREE.RGBA_BPTC_Format);return Object.assign(t,extra);};
const quiet=async run=>{const warn=console.warn;console.warn=()=>{};try{return await run();}finally{console.warn=warn;}};

test('every kind of shop and home room has its pictures, sized for the game',()=>{
 assert.equal(ROOM_LAYERS.backs.length,Object.keys(SHOP_KINDS).length+HOME_ROOMS.length/2);assert.equal(ROOM_LAYERS.cards.length,Object.keys(SHOP_KINDS).length*2+HOME_ROOMS.length/2);
 assert.deepEqual(Object.values(SHOP_KINDS),Object.keys(SHOP_KINDS).map((_,i)=>i+1),'The shader finds a layer from the number');
 let bytes=0;for(const [set,list] of Object.entries(ROOM_LAYERS))for(const i of list.keys()){const f=new URL(ROOM_ART_URL+set+'-'+i+'.ktx2',root);assert.ok(existsSync(f),f.pathname);bytes+=statSync(f).size;const b=readFileSync(f);assert.equal(b.readUInt32LE(20),2048);assert.equal(b.readUInt32LE(24),512);}
 assert.ok(bytes<7e6,String(bytes));
});
test('the bake tool and the game agree on room sizes and names',()=>{
 const py=read('tools/bake-window-rooms.py');assert.match(py,new RegExp(`^EYE = ${BAKED.eye}\\.0$`,'m'));
 for(const [name,b] of [['SHOP',BAKED.shop],['HOME',BAKED.home]])assert.match(py,new RegExp(`^${name} = dict\\(w=${b.w}, h=${b.h}, d=${b.d.toFixed(1)},`,'m'));
 for(const k of [...Object.keys(SHOP_KINDS),...HOME_ROOMS])assert.match(py,new RegExp(`\\b${k}=\\((SHOP|HOME), `));
});
test('windows vary, stay inside their room and never change between visits',()=>{
 const looks=Array.from({length:600},(_,i)=>paneLook(pane({seed:i+1})));assert.deepEqual(paneLook(pane({seed:7})),looks[6]);
 for(const l of looks){assert.ok(Math.abs(l.x)<=BAKED.home.w/2-.7);assert.ok(l.amount>=.1&&l.amount<=1);}
 const share=f=>looks.filter(f).length/looks.length;for(const k of Object.values(COVERS))assert.ok(share(l=>l.kind===k)>.08,'cover '+k);assert.ok(share(l=>l.light>0)>.4&&share(l=>l.light>0)<.7);assert.equal(new Set(looks.map(l=>l.room)).size,HOME_ROOMS.length);
 const shop=paneLook(pane({seed:3,shop:'dining',x:40}));assert.ok(Math.abs(shop.x)<=BAKED.shop.w/2-.7);assert.equal(shop.kind,COVERS.none);assert.equal(shop.light,1);
});
test('buildings differ in shine, and places the player visits stay open and bright',()=>{
 const g=Array.from({length:40},(_,i)=>buildingGlass(i));assert.deepEqual(buildingGlass(5),g[5]);assert.ok(new Set(g.map(v=>v.mirror.toFixed(2))).size>25);assert.ok(Math.max(...g.map(v=>v.mirror))>2.5*Math.min(...g.map(v=>v.mirror)));
 for(const v of g)assert.ok(v.mirror>=.5&&v.mirror<=2.2&&v.blur>=.02&&v.blur<=.2);for(let i=0;i<40;i++)assert.equal(shopLight(i,true),1);assert.ok(new Set(Array.from({length:40},(_,i)=>shopLight(i))).size===3);
 const style=buildingGlass(9),geometry=roomPanesGeometry([pane({seed:1,glass:style}),pane({seed:2,glass:style})]),a=geometry.attributes.glass;assert.equal(a.getX(0),a.getX(4),'one building, one shine');assert.notEqual(a.getZ(0),a.getZ(4),'panes lean differently');
 for(const n of ['look','cover','glass'])assert.ok(geometry.attributes[n].array.every(Number.isFinite));
 assert.ok(geometry.attributes.look.getW(0)<0,'homes and shops are told apart by sign');
});
test('drawn rooms stay until every picture has arrived, then all glass changes over once',async()=>{
 const glass=createRoomGlass(),s=shaded(glass.material);assert.equal(glass.material.defines.BAKED_ROOMS,undefined);for(const w of ['bakedRoom(drape','material.specularColor*=vGlass.x','roughnessFactor=vGlass.y','vAcross*(vGlass.z'])assert.ok(s.fragmentShader.includes(w),w);
 assert.throws(()=>stackLayers([picture(1),picture(2,{format:THREE.RGBA_ASTC_4x4_Format})]));
 const stack=stackLayers([picture(1),picture(2),picture(3)]);assert.equal(stack.image.depth,3);assert.deepEqual([stack.mipmaps[0].data[0],stack.mipmaps[0].data[32],stack.mipmaps[1].data[47]],[1,2,3]);
 const asked=[];assert.equal(await loadWindowRooms(async url=>{asked.push(url);return picture(5);}),true);assert.equal(asked.length,ROOM_LAYERS.backs.length+ROOM_LAYERS.cards.length);
 assert.equal(glass.material.defines.BAKED_ROOMS,'');assert.equal(s.uniforms.roomBacks.value.image.depth,ROOM_LAYERS.backs.length);assert.equal(createRoomGlass().material.defines.BAKED_ROOMS,'','glass built later starts furnished');
 await loadWindowRooms(async()=>{throw Error('asked twice');});
});
test('a missing picture keeps the drawn rooms',async()=>{
 const fresh=await import('../assets/room-windows.js?missing'),glass=fresh.createRoomGlass();assert.equal(await quiet(()=>fresh.loadWindowRooms(async url=>{if(url.endsWith('cards-3.ktx2'))throw Error('404');return picture(1);})),false);assert.equal(glass.material.defines.BAKED_ROOMS,undefined);
});
test('phones never fetch the pictures and the classic look waits until it is needed',()=>{
 assert.match(read('index.html'),/function furnishWindows\(\)\{if\(mobileGraphics\|\|!look\.newLook\|\|windowRoomsAsked\)return;/);
});
