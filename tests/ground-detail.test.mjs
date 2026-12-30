import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createGroundDetail,plankFloor,TURF} from '../assets/ground-detail.js';
import {createCityMaterials} from '../assets/city-materials.js';
import {createStreetWater} from '../assets/street-water.js';
import {createFacadeKit} from '../assets/facade-kit.js';
import {planWear} from '../assets/street-wear.js';
const compile=(m,lib='physical')=>{const s={uniforms:{},vertexShader:THREE.ShaderLib[lib].vertexShader,fragmentShader:THREE.ShaderLib[lib].fragmentShader};m.onBeforeCompile(s);return s;};
test('road, paving and lawn share one switch, run dry before wet, and other surfaces are left alone',()=>{
 const detail=createGroundDetail(),water=createStreetWater(),pbr=createCityMaterials({water,detail}),plain=createCityMaterials({water});
 for(const kind of ['asphalt','concrete','grass']){const s=compile(pbr.surface(kind,0x777777));assert.equal(s.uniforms.groundLook,detail.uniforms.groundLook);assert.match(s.fragmentShader,/gdSheen/);assert.notEqual(pbr.surface(kind,0x777777).customProgramCacheKey(),plain.surface(kind,0x777777).customProgramCacheKey());}
 assert.doesNotMatch(compile(pbr.surface('brick',0x777777)).fragmentShader,/groundLook/);assert.doesNotMatch(compile(plain.surface('asphalt',0x777777)).fragmentShader,/groundLook/,'phones compile none of it');
 const road=compile(pbr.surface('asphalt',0x777777)).fragmentShader;assert.ok(road.indexOf('vec4 c=gdCrack(gdAt)')<road.indexOf('float puddle=0.'),'puddles fill cracks, not the other way round');
 assert.ok(road.indexOf('normal=normalize(normal+(viewMatrix*vec4(gdTilt.x')<road.indexOf('normal=normalize(mix(normal,nonPerturbedNormal,waterUp'));
});
test('paint wears only in the new look, takes shadows there, and goes back exactly',()=>{
 const detail=createGroundDetail(),paint=new THREE.MeshStandardMaterial({color:0xe6e2d2}),mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),paint,2);detail.paint(paint,[mesh]);
 const s=compile(paint,'standard');assert.match(s.vertexShader,/instanceMatrix;\n #endif/);assert.match(s.fragmentShader,/diffuseColor\.a\*=/);assert.match(paint.customProgramCacheKey(),/worn-paint/);
 const read=()=>[paint.transparent,paint.depthWrite,mesh.receiveShadow],before=(mesh.receiveShadow=false,read()),v=paint.version;
 detail.set(true);assert.deepEqual(read(),[true,false,true]);assert.equal(paint.version,v+1);detail.set(true);assert.equal(paint.version,v+1,'no repeat compiles');assert.ok(detail.active);detail.set(false);assert.deepEqual(read(),before);assert.ok(!detail.active);
});
test('a changed three.js surface shader is reported instead of quietly losing the detail',()=>{
 assert.throws(()=>createGroundDetail().apply({fragmentShader:'void main(){}'},'asphalt'),/Unexpected surface shader/);
});
test('floorboards get grooves from the shape of each board, and only the floor does',()=>{
 const kit=createFacadeKit({visualKit:{pbr:createCityMaterials(),atmosphere:{registerGlow(){}}}}),floor=compile(kit.materials.floor,'standard');
 assert.match(floor.vertexShader,/vPlank=uv/);assert.match(floor.fragmentShader,/groove/);assert.match(floor.fragmentShader,/roomGlow/,'lamps still light it');assert.doesNotMatch(compile(kit.materials.inside,'standard').fragmentShader,/vPlank/);
 kit.box('floor',0x8f6a47,0,0,0,.17,.014,2);const g=kit.finish().group.children[0].geometry,p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)if(g.attributes.normal.getY(i)===1){assert.equal(uv.getX(i)>.5,p.getZ(i)>0,'u runs along the board');assert.equal(uv.getY(i)>.5,p.getX(i)>0);}
});
test('no crack or scuff is drawn on top of the road any more',()=>{
 assert.ok(planWear({streets:[-120,-60,0,60,120]}).every(m=>[3,4,5,8,9,10].includes(m.cell)));
 const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),html=read('index.html');assert.match(read('assets/grass-field.js'),/\+TURF\+/);assert.match(TURF,/vec3 gdTurf/);
 assert.match(html,/groundDetail=mobileGraphics\?null:createGroundDetail\(\)/);assert.match(html,/groundDetail\?\.paint\(roadPaint/);
});
