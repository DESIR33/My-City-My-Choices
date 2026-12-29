import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {availableFleetModel} from './vehicle-fleet.js';
import {VEHICLE} from './vehicle-physics.js';
import {addVehicleShadow} from './vehicle-shadow.js';
import {vehicleLampGeometry} from './vehicle-lamps.js';

const definitions = {
  senna: {name:'McLaren Senna'},
  gls: {name:'Mercedes GLS'},
};
const palette = {
  Chrome: {color:0xaab4bb,metalness:.96,roughness:.2},
  Alloy: {color:0x65717b,metalness:.92,roughness:.27},
  Rubber: {color:0x161a1d,metalness:0,roughness:.94},
  Trim: {color:0x172024,metalness:.18,roughness:.48},
  Carbon: {color:0x242b2e,metalness:.3,roughness:.35,clearcoat:.55},
  Leather: {color:0x292421,metalness:0,roughness:.88},
  SeatAccent: {color:0x865131,metalness:0,roughness:.82},
  Headlamp: {color:0xd8e4eb,metalness:.3,roughness:.16,emissive:0xffe0b0,emissiveIntensity:.12},
  TailLamp: {color:0x8b1110,metalness:.12,roughness:.23,emissive:0xff1a0c,emissiveIntensity:.24},
  Plate: {color:0xd7d9ca,metalness:.1,roughness:.54},
  Caliper: {color:0x9c2d20,metalness:.35,roughness:.38},
  Hub: {color:0xaeb6bb,metalness:.55,roughness:.34},
};
// How strongly each surface mirrors the street: paint most, glass in between, tyres next to nothing.
export const VEHICLE_REFLECTION=Object.freeze({Paint:1.3,Chrome:1.15,Alloy:1,Hub:.9,Glass:.75,FarGlass:.75,Headlamp:.6,TailLamp:.5,Plate:.4,Carbon:.5,Trim:.35,Caliper:.4,Leather:.15,SeatAccent:.15,Rubber:.04});
export const LAMP_COLOURS=Object.freeze({head:0xffe0b0,tail:0xff1a0c});

function surfaceMaterial(category,mobile=false) {
  const m=makeSurface(category,mobile);m.name='Vehicle_'+category;m.userData.vehicleReflect=VEHICLE_REFLECTION[category]??.4;return m;
}
function makeSurface(category,mobile) {
  // Far cars have no cabin worth seeing. Solid dark glass keeps paint from showing through the windows.
  if(category==='FarGlass')return mobile?new THREE.MeshStandardMaterial({color:0x10181d,roughness:.14,metalness:.1}):new THREE.MeshPhysicalMaterial({color:0x0f171c,roughness:.08,metalness:0,ior:1.5,clearcoat:1,clearcoatRoughness:.05,side:THREE.DoubleSide});
  const {clearcoat,...basic}=palette[category]||palette.Trim;
  const m = mobile?new THREE.MeshStandardMaterial(category==='Glass'?{color:0x141e24,roughness:.14,metalness:.1,transparent:true,opacity:.86,depthWrite:false}:basic):category === 'Glass'
    ? new THREE.MeshPhysicalMaterial({color:0x141e24,roughness:.07,metalness:0,ior:1.5,
      clearcoat:1,clearcoatRoughness:.045,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide})
    : new THREE.MeshPhysicalMaterial(palette[category] || palette.Trim);
  m.name = 'Vehicle_' + category;
  // Low-contrast carbon weave is filtered away when its cells become subpixel.
  if(category === 'Carbon'&&!mobile) {
    m.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 vehicleSurface;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvehicleSurface=position;');
      shader.fragmentShader = 'varying vec3 vehicleSurface;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 weaveUV=vec2(vehicleSurface.x+vehicleSurface.z,vehicleSurface.y+vehicleSurface.z)*180.0;
        float weave=mod(floor(weaveUV.x)+floor(weaveUV.y),2.0);
        float weaveFade=1.0-smoothstep(.35,1.0,max(fwidth(weaveUV.x),fwidth(weaveUV.y)));
        diffuseColor.rgb*=mix(1.0,mix(.82,1.1,weave),weaveFade);`);
    };
    m.customProgramCacheKey = () => 'vehicle-carbon-weave-v1';
  }
  return m;
}

function paintMaterial(color,modelId,mobile=false) {
  const m=makePaint(color,modelId,mobile);m.userData.vehicleReflect=VEHICLE_REFLECTION.Paint;return m;
}
function makePaint(color,modelId,mobile) {
  if(mobile)return new THREE.MeshStandardMaterial({name:'Vehicle_Paint',color,metalness:.5,roughness:.25,envMapIntensity:1});
  const finish=modelId==='gls'?{metalness:.26,roughness:.4,clearcoat:.7,clearcoatRoughness:.29}
    :{metalness:.42,roughness:.26,clearcoat:1,clearcoatRoughness:.115};
  return new THREE.MeshPhysicalMaterial({name:'Vehicle_Paint',color,...finish,envMapIntensity:1});
}

function worldClone(object) {
  const clone = object.clone(true);
  object.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);
  clone.updateMatrixWorld(true);
  return clone;
}

// A tyre and a lighter hub: about 170 triangles a wheel, shared by every far car with that wheel size.
const farWheels=new Map();
export function farWheelGeometry(radius,side) {
  const key=radius.toFixed(4)+':'+side;if(farWheels.has(key))return farWheels.get(key);
  const w=.108,steps=20,lathe=points=>new THREE.LatheGeometry(points.map(([x,r])=>new THREE.Vector2(r*radius,x)),steps).rotateZ(-Math.PI/2);
  const tyre=mergeGeometries([lathe([[-w,.0],[-w,.9],[-w*.7,1],[w*.7,1],[w,.9],[w,.70],[w*.62,.665],[w*.5,0]]).toNonIndexed()]);
  // Five broad spokes and a rim stand in front of the dark well, so the wheel is never one flat plate.
  const parts=[lathe([[w*.98,.715],[w*1.03,.70],[w*.96,.60]]).toNonIndexed(),new THREE.CircleGeometry(radius*.17,10).rotateY(Math.PI/2).translate(w*.95,0,0).toNonIndexed()];
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5,at=(r,b)=>[Math.cos(a+b)*r*radius,Math.sin(a+b)*r*radius],x=w*.92,[p,q,s,t]=[at(.1,-.9),at(.66,-.27),at(.66,.27),at(.1,.9)],g=new THREE.BufferGeometry();
    const v=[[x,...p],[x,...q],[x,...s],[x,...p],[x,...s],[x,...t]].flat();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Array.from({length:18},(_,k)=>k%3?0:1),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(12),2));parts.push(g);}
  const hub=mergeGeometries(parts);if(side<0)for(const g of [tyre,hub])g.rotateY(Math.PI);
  for(const g of [tyre,hub]){g.computeBoundingBox();g.computeBoundingSphere();}
  const result={tyre,hub};farWheels.set(key,result);return result;
}
// Lamp faces join the medium and near bodies; the far level inherits or shares them.
function dressLamps(modelId,levels,material) {
  const split=new Map(),done=new Set();
  for(const {body} of levels) {
    if(done.has(body))continue;done.add(body);body.updateWorldMatrix(true,true);
    // The supercar's red nose panels were filed as tail lamps and glowed red at oncoming traffic.
    const front=[];
    body.traverse(o=>{if(o.isMesh&&o.material.name==='Vehicle_TailLamp'){
      if(!split.has(o.geometry))split.set(o.geometry,splitFront(o));
      const [rear,nose]=split.get(o.geometry);if(!nose)return;
      o.geometry=rear;const mesh=new THREE.Mesh(nose,material('Trim'));mesh.name='Nose panel';mesh.castShadow=mesh.receiveShadow=true;front.push([o,mesh]);
    }});
    for(const [o,mesh] of front)o.add(mesh);
    for(const [kind,category] of [['head','Headlamp'],['tail','TailLamp']]){
      const geometry=vehicleLampGeometry(modelId,kind);if(!geometry)continue;
      const mesh=new THREE.Mesh(geometry,material(category));mesh.name='Lamp face '+kind;mesh.matrix.copy(body.matrixWorld).invert();mesh.matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);body.add(mesh);
    }
    body.updateWorldMatrix(true,true);
  }
}
function splitFront(mesh) {
  const {geometry,matrixWorld}=mesh,index=geometry.index,position=geometry.attributes.position,rear=[],nose=[],v=new THREE.Vector3();if(!index)return [geometry,null];
  for(let i=0;i<index.count;i+=3){const tri=[index.getX(i),index.getX(i+1),index.getX(i+2)];let z=0;for(const k of tri)z+=v.fromBufferAttribute(position,k).applyMatrix4(matrixWorld).z;(z>0?nose:rear).push(...tri);}
  if(!nose.length||!rear.length)return [geometry,null];
  return [rear,nose].map(list=>{const g=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(geometry.attributes))g.setAttribute(name,attribute);g.setIndex(list);g.boundingBox=geometry.boundingBox?.clone()??null;g.boundingSphere=geometry.boundingSphere?.clone()??null;return g;});
}
// The authored far cars lost their tyres, wore pale metal where trim belongs, and the SUV's shell has holes.
// The SUV now shows the outer panels of its medium body, which are already in memory. Both get solid dark
// glass, dark trim and real wheels. Wheel centres are untouched.
const FAR_SKIPS=/^Vehicle_(Leather|SeatAccent|Chrome|Alloy|Caliper)$/;
function farLevel(modelId,levels,material) {
  const [,mid,far]=levels,source=modelId==='gls'?mid.body:far.body,body=new THREE.Group();body.name='far_body_dressed';source.updateWorldMatrix(true,true);
  source.traverse(o=>{
    if(!o.isMesh)return;const names=[].concat(o.material).map(m=>m.name);
    if(source===mid.body&&names.every(n=>FAR_SKIPS.test(n)))return;
    const mesh=worldClone(o);mesh.material=names.length===1?dress(names[0],o.material):o.material.map((m,i)=>dress(names[i],m));mesh.castShadow=mesh.receiveShadow=true;body.add(mesh);
  });
  function dress(name,old){return name==='Vehicle_Glass'?material('FarGlass'):name==='Vehicle_Alloy'?material('Trim'):old;}
  const wheels=far.wheels.map(w=>{const holder=new THREE.Group(),shape=farWheelGeometry(w.radius,w.side||1);holder.position.copy(w.center);
    for(const [geometry,category] of [[shape.tyre,'Rubber'],[shape.hub,'Hub']]){const mesh=new THREE.Mesh(geometry,material(category));mesh.name='Far wheel '+category.toLowerCase();mesh.castShadow=mesh.receiveShadow=true;holder.add(mesh);}
    holder.updateMatrixWorld(true);return {...w,source:holder};});
  body.updateMatrixWorld(true);return {body,wheels};
}

export function preparePremiumVehicleTemplate(scene, modelId,{mobile=false,requirePrepared=false}={}) {
  if(!definitions[modelId])throw new Error('Unknown vehicle model: ' + modelId);
  const preparation=scene.userData.vehiclePreparation;
  const prepared=preparation?.version===1&&preparation.modelId===modelId&&preparation.mobile===mobile;
  if(requirePrepared&&!prepared)throw new Error('Vehicle preparation is missing: '+modelId);
  scene.updateMatrixWorld(true);
  const materials = new Map(), originals = new Set();
  scene.traverse(o => {
    if(!o.isMesh)return;
    if(!prepared&&!mobile&&modelId==='senna'&&!Array.isArray(o.material)&&/^Vehicle_(Paint|Glass)$/.test(o.material.name)) {
      // Smooth within a surface material. Imported front/back materials stay
      // separate, and compression seams cannot turn into creases in the paint.
      const source=o.geometry,geometry=source.clone(),positions=source.attributes.position,points=new Float32Array(positions.count*3);
      for(let i=0;i<positions.count;i++){points[i*3]=positions.getX(i);points[i*3+1]=positions.getY(i);points[i*3+2]=positions.getZ(i);}
      geometry.setAttribute('position',new THREE.BufferAttribute(points,3));geometry.deleteAttribute('normal');
      o.geometry=mergeVertices(geometry,1e-5);o.geometry.computeVertexNormals();geometry.dispose();
    }
    const convert = old => {
      originals.add(old);
      const category=old.name.replace(/^Vehicle_/, '');
      if(!materials.has(category))materials.set(category,category==='Paint'?paintMaterial(0xffffff,modelId,mobile):surfaceMaterial(category,mobile));
      return materials.get(category);
    };
    o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);
    o.castShadow=o.receiveShadow=true;
  });
  originals.forEach(m=>m.dispose());
  const levels=['near','mid','far'].map(name=>{
    const assetLevel=mobile&&name==='near'?'mid':name,body=scene.getObjectByName(assetLevel+'_body');
    if(!body)throw new Error('Missing vehicle body: '+name);
    const wheels=['LF','RF','LR','RR'].map(id=>{
      const source=scene.getObjectByName(assetLevel+'_'+id);
      if(!source)throw new Error('Missing vehicle wheel: '+name+'_'+id);
      const bounds=new THREE.Box3().setFromObject(source),center=source.userData.wheelCenter
        ?new THREE.Vector3().fromArray(source.userData.wheelCenter):source.getWorldPosition(new THREE.Vector3());
      return {source,center,radius:source.userData.wheelRadius||(bounds.max.y-bounds.min.y)/2,front:id.endsWith('F'),side:Math.sign(center.x)};
    });
    return {body,wheels};
  });
  dressLamps(modelId,levels,category=>{if(!materials.has(category))materials.set(category,surfaceMaterial(category,mobile));return materials.get(category);});
  levels[2]=farLevel(modelId,levels,category=>{if(!materials.has(category))materials.set(category,surfaceMaterial(category,mobile));return materials.get(category);});
  const bounds=new THREE.Box3().setFromObject(scene),size=bounds.getSize(new THREE.Vector3());
  if(size.x>VEHICLE.width+.015||size.z>VEHICLE.length+.015)throw new Error('Vehicle exceeds its collision footprint');
  return {kind:'premium',mobile,modelId,name:definitions[modelId].name,levels,materials,size,auxiliary:prepared?Object.fromEntries(Object.entries(preparation.auxiliary).map(([key,data])=>[key,data?new THREE.BufferGeometryLoader().parse({data}):null])):null};
}

export async function loadPremiumVehicleTemplates(baseURL=new URL('./vehicles/',import.meta.url),{mobile=false,yieldFrame=()=>new Promise(resolve=>globalThis.requestAnimationFrame?globalThis.requestAnimationFrame(resolve):resolve())}={}) {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const job=async([id])=>{
    const url=new URL(id+(mobile?'-mobile-ready.glb.gz':'-ready.glb.gz'),baseURL),response=await fetch(url);
    if(!response.ok)throw new Error('Vehicle asset unavailable: '+id);
    const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const gltf=await loader.parseAsync(bytes,baseURL.href);
    return [id,preparePremiumVehicleTemplate(gltf.scene,id,{mobile,requirePrepared:true})];
  };
  const results=[];
  // Serial decode/preparation avoids two rich templates peaking together; let
  // the game present a frame before starting the next asset, on both devices.
  for(const entry of Object.entries(definitions)){
    results.push(await job(entry).then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason})));
    await yieldFrame();
  }
  const templates=new Map();
  for(const result of results) {
    if(result.status==='fulfilled')templates.set(...result.value);
    else console.warn('A premium vehicle is unavailable; retaining the existing vehicle.',result.reason);
  }
  return templates;
}

function auxiliaryLights(template) {
  if(template.auxiliary)return template.auxiliary;
  const geometries={reverse:[],hazard:[]},body=template.levels[0].body;
  body.updateWorldMatrix(true,true);
  const ray=new THREE.Raycaster(),normal=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const y=template.modelId==='senna'?.54:.67;
  for(const side of [-1,1])for(const [type,x,height,front] of [['reverse',side*.43,y,false],['hazard',side*.75,y+.08,false],['hazard',side*.75,y+.04,true]]) {
    ray.set(new THREE.Vector3(x,height,(front?1:-1)*(template.size.z/2+.4)),new THREE.Vector3(0,0,front?-1:1));
    const hit=ray.intersectObject(body,true)[0];
    if(!hit)continue;
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    rotation.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    geometries[type].push(new THREE.PlaneGeometry(type==='reverse'?.065:.045,.018).applyQuaternion(rotation).translate(...hit.point.clone().addScaledVector(normal,.003).toArray()));
  }
  template.auxiliary=Object.fromEntries(Object.entries(geometries).map(([key,parts])=>{
    const geometry=parts.length?mergeGeometries(parts):null;parts.forEach(p=>p.dispose());return[key,geometry];
  }));
  return template.auxiliary;
}

export function mountPremiumVehicle(group, template, color) {
  group.userData.vehicleVisual?.dispose?.();
  group.clear();
  const rig=new THREE.Group();rig.name=template.name+' rig';group.add(rig);
  const paint=paintMaterial(color,template.modelId,template.mobile),brakeMaterial=surfaceMaterial('TailLamp',template.mobile);
  const headlampMaterial=surfaceMaterial('Headlamp',template.mobile);
  const reverseMaterial=new THREE.MeshStandardMaterial({color:0xbac5cc,roughness:.23,emissive:0xe6f2ff,emissiveIntensity:0});
  const hazardMaterial=new THREE.MeshStandardMaterial({color:0xa45b13,roughness:.3,emissive:0xff8917,emissiveIntensity:0});
  const environment=template.materials.get('Paint').envMap;
  if(environment)paint.envMap=environment;
  const assign=object=>object.traverse(o=>{
    if(!o.isMesh)return;
    const material=m=>m.name==='Vehicle_Paint'?paint:m.name==='Vehicle_TailLamp'?brakeMaterial:m.name==='Vehicle_Headlamp'?headlampMaterial:m;
    o.material=Array.isArray(o.material)?o.material.map(material):material(o.material);
  });
  const auxiliary=auxiliaryLights(template);
  const levels=template.levels.map((source,index)=>{
    const root=new THREE.Group();root.name=['Near vehicle detail','Medium vehicle detail','Distant vehicle detail'][index];root.visible=index===2;rig.add(root);
    const body=new THREE.Group();root.add(body);
    const shell=worldClone(source.body);assign(shell);body.add(shell);
    for(const [name,geometry] of Object.entries(auxiliary))if(geometry)body.add(new THREE.Mesh(geometry,name==='reverse'?reverseMaterial:hazardMaterial));
    const wheels=source.wheels.map(w=>{
      const pivot=new THREE.Group(),spin=new THREE.Group(),mesh=worldClone(w.source);
      pivot.name='Wheel steering pivot';spin.name='Authored tire and alloy';
      pivot.position.copy(w.center);mesh.position.sub(w.center);assign(mesh);
      spin.add(mesh);pivot.add(spin);root.add(pivot);
      const fixedCalipers=[];
      mesh.traverse(o=>{if(o.isMesh&&o.material.name==='Vehicle_Caliper')fixedCalipers.push(o);});
      // Authored brake calipers steer with the hub but do not rotate with the tire.
      for(const caliper of fixedCalipers)pivot.attach(caliper);
      return {...w,pivot,spin,fixedCalipers};
    });
    return {root,body,wheels};
  });
  const front=levels[0].wheels.filter(w=>w.front),back=levels[0].wheels.filter(w=>!w.front);
  const data={kind:'premium',mobile:!!template.mobile,modelId:template.modelId,modelName:template.name,rig,levels,body:levels[2].body,wheels:levels[2].wheels,
    paint,brakeMaterial,reverseMaterial,hazardMaterial,headlampMaterial,travel:0,activeLevel:2,
    wheelbase:Math.abs(front[0].center.z-back[0].center.z),track:Math.abs(front[0].center.x-front[1].center.x),
    materials:[paint,brakeMaterial,reverseMaterial,hazardMaterial,headlampMaterial,...template.materials.values()],
    dispose(){paint.dispose();brakeMaterial.dispose();reverseMaterial.dispose();hazardMaterial.dispose();headlampMaterial.dispose();}};
  group.userData.vehicleVisual=data;
  group.userData.vehicleDimensions={width:VEHICLE.width,length:VEHICLE.length};
  addVehicleShadow(group,{width:template.size.x,length:template.size.z});
  return data;
}

export function updatePremiumVehicleVisual(group,state) {
  const data=group.userData.vehicleVisual,disabled=group.userData.disabled||state.disabled;
  const steering=state.steering||0,tan=Math.tan(steering),radius=Math.abs(tan)>.001?data.wheelbase/tan:1e6;
  for(const level of data.levels) {
    level.body.rotation.x=(state.pitch||0)+(disabled?.025:0);
    level.body.rotation.z=(state.roll||0)+(disabled?.018:0);
    level.body.position.y=-Math.min(.022,Math.abs(state.pitch||0)*.3+Math.abs(state.roll||0)*.2);
    for(const wheel of level.wheels) {
      if(wheel.front)wheel.pivot.rotation.y=Math.abs(tan)>.001?Math.atan(data.wheelbase/(radius-wheel.side*data.track/2)):0;
      wheel.spin.rotation.x=(state.wheelTravel||0)/wheel.radius;
    }
  }
  data.braking=!!(state.brake>.08||state.handbrake||disabled);
  data.brakeMaterial.emissiveIntensity=data.braking?2.6:.24+(data.nightLevel||0)*.9;
  data.reverseMaterial.emissiveIntensity=state.gear==='R'?1.4:0;
  data.hazardMaterial.emissiveIntensity=disabled?(Math.floor(performance.now()/380)%2?2.5:.05):0;
}

// Keep a bounded number of rich models nearby. Every level uses the same
// authored silhouette and independent wheel pivots, so no car turns into a box.
// Phones ship no maximum-detail model: loading it caused crashes there. Their
// "near" places are filled with medium detail, so twelve cars get the richest
// model a phone has and level 0 is never selected.
export const VEHICLE_DETAIL=Object.freeze({
  desktop:Object.freeze({near:8,mid:16,nearDistance:32,midDistance:115}),
  touch:Object.freeze({near:4,mid:8,nearDistance:18,midDistance:62}),
});
const eye=new THREE.Vector3();
export function updateVehicleDetail(refs,camera,{mobile=false,focusVehicle=null}={}) {
  const limits=VEHICLE_DETAIL[mobile?'touch':'desktop'],cameraPosition=camera.getWorldPosition(eye);
  const candidates=refs.map(ref=>ref.group||ref).filter(group=>group.userData.vehicleVisual?.kind==='premium')
    .map(group=>({group,distance:group.position.distanceTo(cameraPosition)}))
    .sort((a,b)=>(a.group===focusVehicle?-1:b.group===focusVehicle?1:a.distance-b.distance));
  let near=0,mid=0;const richest=mobile?1:0,counts=[0,0,0];
  for(const {group,distance} of candidates) {
    const data=group.userData.vehicleVisual,focus=group===focusVehicle,nearLimit=limits.nearDistance*(data.nearPlace?1.15:1),midLimit=limits.midDistance*(data.activeLevel<2?1.1:1);
    data.nearPlace=(focus||distance<nearLimit)&&near<limits.near;
    const level=data.nearPlace?(near++,richest):(focus||distance<midLimit)&&mid<limits.mid?(mid++,1):2;counts[level]++;
    if(data.activeLevel===level)continue;
    data.levels.forEach((entry,i)=>entry.root.visible=i===level);
    data.activeLevel=level;data.body=data.levels[level].body;data.wheels=data.levels[level].wheels;
  }
  return counts;
}

export function setVehicleEnvironment(refs,templates,environment) {
  const materials=new Set();
  for(const template of templates.values())for(const material of template.materials.values())materials.add(material);
  for(const ref of refs) {
    const data=(ref.group||ref).userData.vehicleVisual;
    if(data?.kind==='premium')for(const material of data.materials)materials.add(material);
    else if(data?.rig)data.rig.traverse(object=>{
      if(object.isMesh)for(const material of (Array.isArray(object.material)?object.material:[object.material]))materials.add(material);
    });
  }
  for(const material of materials)if(material.isMeshStandardMaterial) {
    material.envMap=environment;material.envMapIntensity=material.userData.vehicleReflect??1;material.needsUpdate=true;
  }
}

// Phone downloads contain no maximum-detail geometry. Start only in active
// play, load models serially, and replace at most one nearby car per frame.
export function createMobileFleet({refs,mount,load=()=>loadPremiumVehicleTemplates(undefined,{mobile:true}),onError=console.warn}){
 let started=false,templates=null,pending=Promise.resolve();const mounted=new WeakSet();
 function update(dt,position,focus=null){
  if(!(dt>0)||!position)return;
  if(!started){started=true;pending=Promise.resolve().then(load).then(value=>{templates=value;}).catch(onError);return;}
  if(!templates?.size)return;
  const candidates=refs.map((ref,index)=>({ref,index,distance:ref.group.position.distanceTo(position)})).filter(({ref,distance})=>!ref.group.userData.policeVehicle&&!mounted.has(ref.group)&&(distance<110||ref.group===focus)).sort((a,b)=>(a.ref.group===focus?-1:b.ref.group===focus?1:a.distance-b.distance));
  for(const {ref,index} of candidates){const id=availableFleetModel(ref.group.userData.fleetAppearance||{index,modelId:'gls'},templates),template=templates.get(id);if(!template)continue;mount(ref,template,index);mounted.add(ref.group);break;}
 }
 return {update,ready:()=>pending};
}
