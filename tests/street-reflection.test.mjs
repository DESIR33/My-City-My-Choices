import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createStreetReflection,createEnvironmentFade,captureSpot,wallColour,groundPlan,LIMIT,CLEARANCE} from '../assets/street-reflection.js';
import {BLOCK_STYLES} from '../assets/downtown-styles.js';
import {COMMUNITY_HOMES} from '../assets/world-rules.js';
import {skyJumped} from '../assets/new-look-light.js';
import {cityLightingAt} from '../assets/city-time.js';
import {HOME_PALETTES} from '../assets/home-exteriors.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const shops=Object.keys(BLOCK_STYLES).map(k=>{const [x,z]=k.split(',').map(Number);return {x,z,w:14,d:20,height:13,shop:true};}),homes=COMMUNITY_HOMES.map(h=>({...h,height:9.05,residential:true})),city=[...shops,...homes];
test('stand-ins take the wall colour of the building they stand for',()=>{
 for(const b of shops)assert.equal(wallColour(b),BLOCK_STYLES[b.x+','+b.z].wall[1]);
 for(const h of homes)assert.equal(wallColour(h),HOME_PALETTES[h.palette].siding);
});
test('nearby buildings stand where they really are, in one bounded draw call',()=>{
 const street=createStreetReflection(city),at={x:-4,y:0,z:60},m=new THREE.Matrix4(),p=new THREE.Vector3(),s=new THREE.Vector3(),q=new THREE.Quaternion();street.place(at);
 assert.ok(street.mesh.isInstancedMesh&&street.mesh.count<=LIMIT);const walls=[];
 for(let i=0;i<street.mesh.count;i++){street.mesh.getMatrixAt(i,m);m.decompose(p,q,s);assert.ok(Number.isFinite(p.x+p.z+s.x+s.y+s.z));if(s.y>1.01)walls.push(p.x+','+p.z);}
 assert.ok(walls.includes('-18,30')&&walls.includes('18,90'));assert.ok(!walls.includes('-272,-204'),'distant homes are left out');
 assert.equal(street.mesh.position.x,-at.x);assert.equal(street.moved(at),0);assert.equal(street.moved({x:0,z:60}),4);
});
test('captures are taken clear of walls',()=>{
 for(const b of shops)for(const [dx,dz] of [[0,0],[b.w/2+.3,0],[0,-b.d/2-.3],[3,b.d/2+1]]){const p=captureSpot({x:b.x+dx,z:b.z+dz},[b]);assert.ok(Math.max(Math.abs(p.x-b.x)-b.w/2,Math.abs(p.z-b.z)-b.d/2)>=CLEARANCE-1e-6);}
});
test('ground layers never share a height',()=>{const tops=[...new Set(groundPlan().map(g=>g[4]))].sort((a,b)=>a-b);for(let i=1;i<tops.length;i++)assert.ok(tops[i]-tops[i-1]>=.035);});
test('light eases between captures, snaps on a jump and frees what it replaces',()=>{
 let draws=0;const renderer={autoClear:true,coordinateSystem:THREE.WebGLCoordinateSystem,xr:{enabled:false},getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,setRenderTarget(){},render(){draws++;assert.equal(renderer.autoClear,false);},state:{buffers:{depth:{getReversed:()=>false}}}};
 const freed=[],capture=name=>{const t=new THREE.WebGLCubeRenderTarget(256);t.texture.mipmaps=[1,2,3,4,5].map(()=>({}));t.addEventListener('dispose',()=>freed.push(name));return t;},fade=createEnvironmentFade(renderer);
 const a=capture('a'),b=capture('b'),c=capture('c'),d=capture('d');fade.show(a);assert.equal(fade.texture,a.texture);assert.ok(!fade.fading);
 fade.show(b);assert.equal(fade.texture,a.texture,'materials keep one texture while it changes');fade.update(1/60);assert.equal(draws,30,'six faces at five roughness levels');assert.ok(renderer.autoClear);
 fade.show(c);assert.deepEqual(freed,['b']);for(let i=0;i<200;i++)fade.update(1/60);assert.ok(!fade.fading);assert.deepEqual(freed,['b','c']);const settled=draws;fade.update(1/60);assert.equal(draws,settled,'standing still costs nothing');
 fade.show(d,true);assert.equal(fade.texture,d.texture);assert.deepEqual(freed,['b','c','a']);
});
test('presets switch the light at once while the clock and showers ease it',()=>{
 const at=h=>{const {sunDirection:s,skyNight}=cityLightingAt(h);return {x:s.x,y:s.y,rain:0,night:skyNight};};
 for(const [a,b] of [[15,18.25],[18.25,22],[22,15]])assert.ok(skyJumped(at(a),at(b)),a+' to '+b);
 for(let h=0;h<24;h+=.05)assert.ok(!skyJumped(at(h),at(h+.05)),'clock at '+h);assert.ok(!skyJumped(at(15),{...at(15),rain:.1}));
});
test('only desktops build the stand-in, and only the new look uses it',()=>{
 assert.match(read('index.html'),/if\(!mobileGraphics\)visualKit\.setStreet\(createStreetReflection\(buildings\)\)/);const v=read('assets/city-visuals.js');assert.match(v,/function setStreet\(next\)\{if\(!mobile\)/);assert.ok(v.indexOf('if(!on){scene.environment=environment.texture')<v.indexOf('fade??='));
});
