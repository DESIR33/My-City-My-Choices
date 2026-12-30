import * as THREE from 'three';
import {cityLightingAt} from './city-time.js';
import {installCitySky,applySkyLook} from './city-sky.js';
import {newLookLight,lowSunHeight,GOLDEN} from './new-look-light.js';

import {installHorizonFog,updateHorizon,hazeAt} from './horizon-fog.js';

// Practical lighting uses fixed pools of non-shadow-casting lights. There are
// never hundreds of real lights following the city's hundreds of fixtures.
// Newer environment filtering returns about a tenth more light from the same sky.
const ENVIRONMENT_MATCH=.9;
export const ROOM_FILL=Object.freeze({hemi:.3,env:.13,exposure:1});
export function createCityAtmosphere({renderer, scene, sky, sun, hemisphere, lightDirection, mobile=false}) {
  const streetLamps=[], glows=new Map(), vehicleCache=new WeakMap();
  const lampLights=[], headLights=[], vector=new THREE.Vector3(), target=new THREE.Vector3();
  const overcastColor=new THREE.Color(0x78868d),goldenSun=new THREE.Color(GOLDEN.sun),neutralFill=new THREE.Color(0xf4ebdd),roomFill=new THREE.Color(0xffe2bd);
  const skyUniforms=installCitySky(sky),nightSky=skyUniforms.cityNight;let newLook=false,indoors=false,lamplit=0;const horizon=!mobile&&installHorizonFog();

  function radialTexture() {
    const size=64, bytes=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const r=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1),i=(y*size+x)*4;
      bytes[i]=bytes[i+1]=bytes[i+2]=255;bytes[i+3]=Math.round(Math.pow(Math.max(0,1-r*r),2)*255);
    }
    const texture=new THREE.DataTexture(bytes,size,size);texture.needsUpdate=true;
    texture.magFilter=texture.minFilter=THREE.LinearFilter;
    return texture;
  }
  const poolMaterial=new THREE.MeshBasicMaterial({name:'Soft street light pools',map:radialTexture(),color:0xffd6a0,
    transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  let poolMesh=null;
  function addStreetLight({x,y,z,groundY=.23,pitch=0}) {
    if(![x,y,z,groundY].every(Number.isFinite))return;
    streetLamps.push({x,y,z,groundY,pitch});
  }
  function registerGlow(material,{day=0,night=1,color}={}) {
    if(!material?.emissive)return;
    if(color!==undefined)material.emissive.setHex(color);
    glows.set(material,{day,night});
    // Lamps that arrive after the hour was set, such as on a game opened at night, light up at once.
    if(Number.isFinite(lastHour))material.emissiveIntensity=day+(night-day)*sample.night;
  }
  function finalizeStreetLights() {
    if(poolMesh){scene.remove(poolMesh);poolMesh.geometry.dispose();poolMesh.dispose();poolMesh=null;}
    if(!streetLamps.length)return;
    poolMesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),poolMaterial,streetLamps.length);
    const dummy=new THREE.Object3D();
    streetLamps.forEach((p,i)=>{
      dummy.position.set(p.x,p.groundY,p.z);dummy.rotation.set(-Math.PI/2+p.pitch,0,0);dummy.scale.set(14,14,1);dummy.updateMatrix();poolMesh.setMatrixAt(i,dummy.matrix);
    });
    poolMesh.computeBoundingSphere();poolMesh.name='Batched pools under city street lamps';poolMesh.renderOrder=2;poolMesh.visible=false;scene.add(poolMesh);
  }
  function pooledLight(name,color,distance,angle,penumbra) {
    const light=new THREE.SpotLight(color,0,distance,angle,penumbra,1.5);light.name=name;light.castShadow=false;light.visible=false;
    scene.add(light,light.target);return light;
  }
  for(let i=0;i<(mobile?2:4);i++)lampLights.push(pooledLight('Nearby street illumination',0xffdeb1,24,1.05,.7));
  for(let i=0;i<2;i++)headLights.push(pooledLight('Working vehicle low beam',0xe2efff,55,.32,.65));
  // Phones keep a constant zero practical-spotlight layout. Adding two lights
  // on car entry otherwise changes the lighting program of every lit surface.
  // Two unlit road pools preserve visible low beams with a fixed tiny buffer.
  let headBeamMesh=null;
  if(mobile){
    const material=poolMaterial.clone();material.name='Mobile vehicle road beams';material.color.setHex(0xc6e2ff);material.opacity=0;
    headBeamMesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),material,2);const dummy=new THREE.Object3D();
    for(let i=0;i<2;i++){dummy.position.set((i?1:-1)*.7,.11,12);dummy.rotation.x=-Math.PI/2;dummy.scale.set(4.6,22,1);dummy.updateMatrix();headBeamMesh.setMatrixAt(i,dummy.matrix);}
    headBeamMesh.computeBoundingSphere();headBeamMesh.matrixAutoUpdate=false;headBeamMesh.visible=false;headBeamMesh.renderOrder=2;headBeamMesh.name='Mobile vehicle road beams';headBeamMesh.userData.cameraIgnore=true;scene.add(headBeamMesh);
  }

  // One inexpensive sky batch; stars follow the observer instead of remaining
  // behind in the southern neighborhood during a trip to Northstar.
  const points=[];let seed=781;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<(mobile?180:360);i++) {
    const azimuth=random()*Math.PI*2,y=.14+random()*.85,r=Math.sqrt(1-y*y);
    points.push(Math.cos(azimuth)*r*2100,y*2100,Math.sin(azimuth)*r*2100);
  }
  const starGeometry=new THREE.BufferGeometry();starGeometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const stars=new THREE.Points(starGeometry,new THREE.PointsMaterial({color:0xd8e7ff,size:1.35,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false}));
  stars.name='Night sky stars';stars.visible=false;scene.add(stars);
  const moon=new THREE.Mesh(new THREE.SphereGeometry(11,16,10),new THREE.MeshBasicMaterial({color:0xd8e4f2,fog:false,toneMapped:false,transparent:true,opacity:0}));
  moon.name='Moon';moon.visible=false;scene.add(moon);

  let sample=cityLightingAt(15), lastHour=NaN,lastRain=NaN, selectClock=Infinity;
  let selectedLamps=[],extraLamps=[];
  // New look only: lamps that light people and cars nearby but bring their own light on the ground.
  function setExtraLamps(list){extraLamps=list;selectClock=Infinity;}
  function applyPalette(hour,rain=0) {
    rain=THREE.MathUtils.clamp(Number(rain)||0,0,1);lastRain=rain;
    sample=cityLightingAt(hour);lastHour=hour;
    renderer.toneMappingExposure=sample.exposure*(1-rain*.12);scene.environmentIntensity=sample.env*ENVIRONMENT_MATCH;
    scene.background.setHex(sample.fog);scene.fog.color.setHex(sample.fog);scene.fog.density=sample.fogDensity*(1+rain*.6);overcastColor.setHex(0x78868d).multiplyScalar(1-sample.night*.9);scene.background.lerp(overcastColor,rain*.4);scene.fog.color.copy(scene.background);
    sun.color.setHex(sample.sunColor);sun.intensity=sample.sun*(1-rain*.65);
    hemisphere.color.setHex(sample.top);hemisphere.groundColor.setHex(sample.ground);hemisphere.intensity=sample.hemi;
    if(newLook){
      // The moon has its own height; lower only the share of light that is the sun.
      const {sunDirection,lightDirection:light0}=sample,height=lowSunHeight(sunDirection),moonlit=THREE.MathUtils.clamp((sample.skyNight-.4)/.6,0,1);
      sample.lightDirection={...light0,y:light0.y-(sunDirection.y-height)*(1-moonlit)};sample.sunDirection={...sunDirection,y:height};
      const golden=1-sample.night;sun.color.lerp(goldenSun,GOLDEN.tint*golden*(1-rain));renderer.toneMappingExposure*=1-(1-GOLDEN.exposure)*golden;
      const light=newLookLight(sample.hour,rain,scene.fog.color);scene.background.copy(scene.fog.color);scene.fog.density=light.fogDensity;
      sun.intensity=sample.sun*light.sun;
      // Rooms were lit against the classic fill; open sky would tint their walls blue.
      if(!indoors){
        hemisphere.intensity=sample.hemi*light.hemi;scene.environmentIntensity=light.env;
        // The sky reflection already brings the blue; keep this fill near neutral.
        hemisphere.color.lerp(neutralFill,.65*(1-sample.night));hemisphere.groundColor.lerp(neutralFill,.18*(1-sample.night));
      }else if(lamplit){
        // Rooms with their own lamps: little even light, and exposure opens up as eyes do on coming inside.
        const mix=THREE.MathUtils.lerp;hemisphere.intensity=mix(hemisphere.intensity,ROOM_FILL.hemi,lamplit);scene.environmentIntensity=mix(scene.environmentIntensity,ROOM_FILL.env,lamplit);
        hemisphere.color.lerp(roomFill,.8*lamplit);hemisphere.groundColor.lerp(roomFill,.35*lamplit);renderer.toneMappingExposure=mix(renderer.toneMappingExposure,ROOM_FILL.exposure,lamplit);
      }
    }
    lightDirection.set(sample.lightDirection.x,sample.lightDirection.y,sample.lightDirection.z).normalize();
    sky.material.uniforms.sunPosition.value.set(sample.sunDirection.x,sample.sunDirection.y,sample.sunDirection.z);
    sky.material.uniforms.turbidity.value=2.2+sample.night*1.3+rain*7;nightSky.value=sample.skyNight;applySkyLook(skyUniforms,newLook,rain,sample.sunDirection.y);if(horizon)updateHorizon(skyUniforms,{on:newLook,haze:hazeAt(sample.night,rain)});
    stars.material.opacity=sample.skyNight*.78*(1-rain*.8);stars.visible=sample.skyNight>.02;
    moon.material.opacity=sample.skyNight*(1-rain*.65);moon.visible=sample.skyNight>.02;
    for(const [material,values] of glows)material.emissiveIntensity=values.day+(values.night-values.day)*sample.night;
    poolMaterial.opacity=sample.night*.26;if(poolMesh)poolMesh.visible=sample.night>.02;
  }
  // What cars mirror: a picture, and its strength when that picture already changes with the hour.
  // A replaced picture is swapped at once: the one before it may already be freed.
  let vehicleReflection={texture:null,level:null},vehicleMaterials=new Set();const parkedMaterials=new Set();
  // Parked cars are drawn in one batch and have no rig, but mirror the same street.
  function addVehicleMaterial(material){parkedMaterials.add(material);}
  function setVehicleReflection(texture,level=null){const swap=texture!==vehicleReflection.texture;vehicleReflection={texture,level};if(swap)reflectOnVehicles();}
  function reflectOnVehicles(){
    const {texture,level}=vehicleReflection,base=level??(1-sample.night*.94)*.6;
    // Phones included. Models that load later are caught on the next frame.
    for(const material of vehicleMaterials){
      if(texture)material.envMap=texture;else if(!material.envMap)continue;
      const want=base*(material.userData.vehicleReflect??1);if(Math.abs(material.envMapIntensity-want)>.004)material.envMapIntensity=want;
    }
  }
  function updateVehicles(refs,focusVehicle) {
    const shared=new Set(),lowBeam=Math.max(sample.night,lastRain*.8);
    for(const ref of refs) {
      const car=ref.group||ref, data=car.userData.vehicleVisual;if(!data)continue;
      let cached=vehicleCache.get(car);
      if(!cached||cached.rig!==data.rig) {
        const materials=new Set();
        data.rig.traverse(o=>{if(o.isMesh)for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m.isMeshStandardMaterial)materials.add(m);});
        cached={rig:data.rig,materials};vehicleCache.set(car,cached);
      }
      // Moving/response vehicles and the player's vehicle use auto low beams.
      const running=car===focusVehicle||car.userData.traffic||car.userData.responding;
      const enabled=!!running&&!car.userData.disabled;
      data.nightLevel=enabled?lowBeam:0;
      if(data.headlampMaterial)data.headlampMaterial.emissiveIntensity=enabled?.35+lowBeam*2.4:.06;
      if(data.brakeMaterial&&!data.braking)data.brakeMaterial.emissiveIntensity=.24+data.nightLevel*.9+(enabled||car.userData.disabled?0:lowBeam*.25);
      for(const material of cached.materials)shared.add(material);
    }
    for(const material of parkedMaterials)shared.add(material);
    vehicleMaterials=shared;reflectOnVehicles();
  }
  function update({hour,position,vehicles=[],focusVehicle=null,dt=0,rain=0}) {
    if(!Number.isFinite(lastHour)||Math.abs(hour-lastHour)>.001||Math.abs(rain-lastRain)>.001)applyPalette(hour,rain);
    if(newLook)skyUniforms.time.value+=Math.max(0,dt);
    sky.position.set(position.x,0,position.z);stars.position.set(position.x,0,position.z);moon.position.set(position.x-820,900,position.z-1480);
    selectClock+=Math.max(0,dt);
    if(!mobile&&selectClock>=.2) {
      selectedLamps=(newLook?[...streetLamps,...extraLamps]:streetLamps).map(lamp=>({lamp,distance:Math.hypot(lamp.x-position.x,lamp.z-position.z)}))
        .filter(entry=>entry.distance<32).sort((a,b)=>a.distance-b.distance).slice(0,lampLights.length).map(entry=>entry.lamp);
      selectClock=0;
    }
    lampLights.forEach((light,i)=>{
      const lamp=selectedLamps[i];light.visible=!mobile&&(!!lamp||newLook)&&sample.night>.02;
      // In the New look the count stays at four after dark: a changing count recompiles every material mid-walk.
      const near=lamp?.fade?1-THREE.MathUtils.smoothstep(Math.hypot(lamp.x-position.x,lamp.z-position.z),...lamp.fade):1;
      light.intensity=light.visible&&lamp?145*sample.night*near:0;
      if(lamp){light.position.set(lamp.x,lamp.y,lamp.z);light.target.position.set(lamp.x,lamp.groundY,lamp.z);light.target.updateMatrixWorld();}
    });
    updateVehicles(vehicles,focusVehicle);
    if(focusVehicle)focusVehicle.updateWorldMatrix(true,false);
    headLights.forEach((light,i)=>{
      const lowBeam=Math.max(sample.night,lastRain*.8),active=!!focusVehicle&&!focusVehicle.userData.disabled&&lowBeam>.02;
      light.visible=!mobile&&active;light.intensity=light.visible?210*lowBeam:0;
      if(light.visible){const side=i?1:-1,height=focusVehicle.userData.vehicleVisual?.modelId==='gls'?.86:.61;
        vector.set(side*.7,height,2.18);target.set(side*.95,.10,31);
        light.position.copy(focusVehicle.localToWorld(vector));light.target.position.copy(focusVehicle.localToWorld(target));light.target.updateMatrixWorld();}
    });
    if(headBeamMesh){const lowBeam=Math.max(sample.night,lastRain*.8),active=!!focusVehicle&&!focusVehicle.userData.disabled&&lowBeam>.02;
      headBeamMesh.visible=active;headBeamMesh.material.opacity=active?.2*lowBeam:0;
      if(active){headBeamMesh.matrix.copy(focusVehicle.matrixWorld);headBeamMesh.matrixWorldNeedsUpdate=true;}}
    return sample;
  }
  function captureDaylight(capture) {
    const hour=Number.isFinite(lastHour)?lastHour:15,rain=Number.isFinite(lastRain)?lastRain:0,lights=[...lampLights,...headLights],visible=lights.map(light=>light.visible),beamVisible=headBeamMesh?.visible,look=newLook;
    // Reflections stay on the classic sky so either look shares one capture.
    newLook=false;applyPalette(15);lights.forEach(light=>light.visible=false);if(headBeamMesh)headBeamMesh.visible=false;
    try{return capture();}
    finally{newLook=look;applyPalette(hour,rain);lights.forEach((light,i)=>light.visible=visible[i]);if(headBeamMesh)headBeamMesh.visible=beamVisible;}
  }
  function setNewLook(value){value=!!value;if(value===newLook)return;newLook=value;if(Number.isFinite(lastHour))applyPalette(lastHour,lastRain);}
  function setIndoors(value){value=!!value;if(value===indoors)return;indoors=value;if(newLook&&Number.isFinite(lastHour))applyPalette(lastHour,lastRain);}
  function setLamplit(value){if(Math.abs(value-lamplit)<.004&&(value>0)===(lamplit>0))return;lamplit=value;if(newLook&&Number.isFinite(lastHour))applyPalette(lastHour,lastRain);}
  return {setExtraLamps,setVehicleReflection,addVehicleMaterial,setNewLook,setIndoors,setLamplit,get indoors(){return indoors;},get newLook(){return newLook;},addStreetLight,registerGlow,finalizeStreetLights,update,captureDaylight,
    get sample(){return sample;},get rain(){return Number.isFinite(lastRain)?lastRain:0;},get streetLamps(){return streetLamps;},get lampLights(){return lampLights;},get headLights(){return headLights;},get poolMesh(){return poolMesh;},get headBeamMesh(){return headBeamMesh;}};
}
