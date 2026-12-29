import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {preparePremiumVehicleTemplate,updateVehicleDetail,VEHICLE_DETAIL,VEHICLE_REFLECTION,setVehicleEnvironment} from '../assets/premium-vehicles.js';
import {mountVehicle} from '../assets/vehicles.js';import {decodeVehicleTemplate} from '../assets/vehicle-template.js';
globalThis.self=globalThis;globalThis.ProgressEvent??=class{};
const read=name=>{const b=gunzipSync(readFileSync(new URL('../assets/vehicles/'+name,import.meta.url)));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};
async function premium(id,mobile){const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(read(id+(mobile?'-mobile':'')+'-ready.glb.gz'),'');return preparePremiumVehicleTemplate(gltf.scene,id,{mobile,requirePrepared:true});}
const must=decodeVehicleTemplate(read('mustang-template.bin.gz')),WHITE=0xf2f0e8,light=c=>(c.r+c.g+c.b)/3;
const meshes=root=>{const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
const templates=[];for(const id of ['gls','senna'])for(const mobile of [false,true])templates.push([id,mobile,await premium(id,mobile)]);
const mount=(template,color=WHITE)=>{const g=new THREE.Group();mountVehicle(g,template,color);return g;};

test('A white car keeps paint, dark glass, black tyres and lighter hubs at every distance',()=>{
 for(const [id,mobile,template] of templates){const data=mount(template).userData.vehicleVisual;
  data.levels.forEach((level,i)=>{const label=[id,mobile?'touch':'desktop','level',i].join(' '),used=new Set(meshes(level.root).flatMap(o=>[].concat(o.material)));
   assert.ok(used.has(data.paint),label+' paint');
   const glass=[...used].filter(m=>/Glass$/.test(m.name));assert.ok(glass.length,label+' glass');
   for(const m of glass){assert.notEqual(m,data.paint);assert.ok(light(m.color)<.02,label+' dark glass');assert.ok(!m.transparent||m.opacity>.8,label+' tint');}
   for(const w of level.wheels){const m=meshes(w.pivot).flatMap(o=>[].concat(o.material)),tyre=m.filter(x=>x.name==='Vehicle_Rubber'),hub=m.filter(x=>/Hub|Alloy/.test(x.name));
    assert.ok(tyre.length&&hub.length,label+' two-part wheel');assert.ok(light(hub[0].color)>light(tyre[0].color)*6,label+' hub is visibly lighter');}
  });}
});
test('Far wheels turn about the authored centres and keep the authored size',()=>{
 for(const [id,,template] of templates)template.levels[2].wheels.forEach((w,i)=>{const mid=template.levels[1].wheels[i];
  assert.ok(w.center.distanceTo(mid.center)<.02,id+' centre');assert.equal(w.front,mid.front);assert.equal(w.side,mid.side);
  const size=new THREE.Box3().setFromObject(w.source).getSize(new THREE.Vector3());assert.ok(Math.abs(size.y/2-w.radius)<.012,id+' radius');});
});
test('Every level shows warm head lamps in front and red tail lamps behind',()=>{
 const check=(data,root,label)=>{const box=new THREE.Box3();root.updateWorldMatrix(true,true);
  for(const [material,sign] of [[data.headlampMaterial,1],[data.brakeMaterial,-1]]){const lamps=meshes(root).filter(o=>o.material===material);assert.ok(lamps.length,label);
   assert.ok(lamps.some(o=>{box.setFromObject(o);return sign>0?box.max.z>1.8:box.min.z<-1.8;}),label+' lamp end');
   if(sign<0)for(const o of lamps){const v=new THREE.Vector3(),p=o.geometry.attributes.position,index=o.geometry.index;for(let i=0;i<(index?.count??p.count);i++){v.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(o.matrixWorld);assert.ok(v.z<.2,label+' has no red lamp on its nose');}}}
  const h=data.headlampMaterial.emissive,t=data.brakeMaterial.emissive;assert.ok(h.r>h.b&&h.g>h.b,'warm white');assert.ok(t.r>.9&&t.g<.1,'red');};
 for(const [id,mobile,template] of templates){const data=mount(template).userData.vehicleVisual;data.levels.forEach((l,i)=>check(data,l.root,id+mobile+i));}
 const data=mount(must).userData.vehicleVisual;check(data,data.rig,'mustang');
});
test('One soft shadow is shared by the whole fleet and never casts',()=>{
 const shades=[...templates.map(t=>t[2]),must].map(t=>{const g=mount(t),all=g.children.filter(o=>o.name==='Vehicle contact shadow');assert.equal(all.length,1);return all[0];});
 assert.equal(new Set(shades.map(s=>s.geometry)).size,1);assert.equal(new Set(shades.map(s=>s.material)).size,1);
 for(const s of shades){assert.equal(s.castShadow,false);assert.equal(s.material.depthWrite,false);assert.ok(s.position.y>.06&&s.position.y<.1);assert.ok(s.scale.x>1.9&&s.scale.x<2.8&&s.scale.z>4&&s.scale.z<5.6);}
});
test('Paint mirrors most, glass less and tyres almost nothing',()=>{
 assert.ok(VEHICLE_REFLECTION.Paint>VEHICLE_REFLECTION.Glass&&VEHICLE_REFLECTION.Glass>VEHICLE_REFLECTION.Rubber*5&&VEHICLE_REFLECTION.Rubber<.1);
 const group=mount(templates[0][2]),map=new THREE.Texture();setVehicleEnvironment([{group}],new Map([['gls',templates[0][2]]]),map);
 for(const m of new Set(meshes(group.userData.vehicleVisual.rig).map(o=>o.material)))if(m.userData.vehicleReflect!==undefined&&m.envMap)assert.equal(m.envMapIntensity,m.userData.vehicleReflect);
 assert.equal(group.userData.vehicleVisual.paint.envMap,map);
});
test('A busy street fills the raised limits',()=>{
 assert.ok(VEHICLE_DETAIL.desktop.near>=8&&VEHICLE_DETAIL.desktop.mid>=16&&VEHICLE_DETAIL.touch.near>=4&&VEHICLE_DETAIL.touch.mid>=8);
 assert.ok(VEHICLE_DETAIL.desktop.nearDistance>24&&VEHICLE_DETAIL.desktop.midDistance>72&&VEHICLE_DETAIL.touch.midDistance>42);
 const camera=new THREE.PerspectiveCamera();
 for(const mobile of [false,true]){const refs=Array.from({length:30},(_,i)=>{const group=mount(templates[mobile?1:0][2]);group.position.z=1+i*.5;return{group};});
  assert.deepEqual(updateVehicleDetail(refs,camera,{mobile}),mobile?[0,12,18]:[8,16,6]);}
});
