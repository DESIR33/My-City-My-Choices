import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({width:1})})})};
const {LIGHT_GRID,decodeLight,grainPixels,layoutKey,lightPeople,roomSurface}=await import('../assets/party-light.js'),{HALL_LAYOUT}=await import('../assets/party-hall.js'),{decorateHall}=await import('../assets/party-decor.js');
const file=name=>readFileSync(new URL('../assets/party/'+name,import.meta.url));

test('The stored light belongs to the room as it is now, at full quality',()=>{
 const work=decorateHall({...HALL_LAYOUT,mobile:true});let step=work.next();while(!step.done)step=work.next();const bake=JSON.parse(file('bake.json'));
 assert.equal(bake.layout,layoutKey(HALL_LAYOUT,step.value.userData.lamps),'run node tools/bake-party-light.mjs after moving anything');assert.equal(bake.quality,'full');
 assert.ok(file('light.bin.gz').length<750000&&file('floor.webp').length<120000);
});

test('Light is brightest by the chandeliers, darkest in the corners, and comes from above',()=>{
 const {a,b}=decodeLight(gunzipSync(file('light.bin.gz'))),{lo,size,cells:[nx,ny,nz]}=LIGHT_GRID,at=(x,y,z)=>{const i=Math.floor((x-lo[0])/size[0]*nx),j=Math.floor((y-lo[1])/size[1]*ny),k=Math.floor((z-lo[2])/size[2]*nz);return (k*nx*ny+j*nx+i)*4;},level=i=>a[i]+a[i+1]+a[i+2];
 assert.ok(level(at(3.2,2.4,-1.1))>level(at(0,1,0)));assert.ok(level(at(0,1,0))>level(at(7.8,.3,6.3))*1.3);assert.ok(b[at(3.2,1.5,-1.1)+1]>150,'upwards to the lamp');
 // Under the piano is darker than the open floor in front of it.
 assert.ok(level(at(HALL_LAYOUT.piano.x,.35,HALL_LAYOUT.piano.z))<level(at(3.4,.35,-1))*.8);assert.throws(()=>decodeLight(new ArrayBuffer(8)));
});

test('The detail tile repeats without a seam',()=>{
 const n=256,d=grainPixels(n),jump=(axis,c)=>{let edge=0,inner=0;for(let i=0;i<n;i++){const p=(x,y)=>d[(y*n+x)*4+c];edge+=Math.abs(axis?p(i,0)-p(i,n-1):p(0,i)-p(n-1,i));inner+=Math.abs(axis?p(i,1)-p(i,0):p(1,i)-p(0,i));}return edge/Math.max(1,inner);};
 for(const c of [0,1,2,3])for(const axis of [0,1])assert.ok(jump(axis,c)<2.5,c+' '+axis+' '+jump(axis,c));
});

test('Shader hooks still find their place, and people keep the shading they already had',()=>{
 for(const kind of ['matte','gold','floor']){const m=roomSurface(new THREE.MeshStandardMaterial(),{strength:1,kind}),shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};m.onBeforeCompile(shader);assert.ok(shader.fragmentShader.includes('vec3 lit=diffuseColor.rgb')&&shader.vertexShader.includes('vRoom=position'));assert.ok(shader.uniforms.roomBaked);}
 let kept=0;const m=new THREE.MeshStandardMaterial();m.onBeforeCompile=()=>{kept++;};const mesh=new THREE.Mesh(new THREE.BoxGeometry(),m);lightPeople([mesh,null],true);assert.equal(kept,0,'nothing is touched before the light has loaded');lightPeople([mesh],false);
});
