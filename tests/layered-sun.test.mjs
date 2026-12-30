import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {CasterFrustum,LAYER_MIN_RADIUS,SHADOW_LAYERS,sliceSphere,enableThreeLayers,createLayeredSun} from '../assets/layered-sun.js';
import {newLookLight,skyChanged,lowSunHeight} from '../assets/new-look-light.js';
import {createCityAtmosphere} from '../assets/city-atmosphere.js';
import {cityLightingAt} from '../assets/city-time.js';
import {skyRichness} from '../assets/city-sky.js';
import {createCinematicRenderer,restoreGraphics,renderPixelScale,RENDER_PIXEL_BUDGET} from '../assets/cinematic-renderer.js';
import {Sky} from 'three/addons/objects/Sky.js';

const view=new THREE.PerspectiveCamera(64,16/9,.1,2600);
const tanY=Math.tan(32*Math.PI/180),tanX=tanY*16/9;

test('the shader layer count matches the shadow object and unknown shaders are refused',()=>{
 assert.ok(enableThreeLayers());assert.ok(enableThreeLayers(),'Safe to repeat');
 assert.match(THREE.ShaderChunk.shadowmap_pars_fragment,/#define SUN_LIGHT_CASCADES 3/);
 assert.equal(enableThreeLayers({shadowmap_pars_fragment:'other'}),false);
 const s=createLayeredSun().shadow;assert.equal(s.getViewportCount(),3);assert.equal(s.getFrameExtents().x,3);
});

test('every visible point within reach falls inside its own shadow layer',()=>{
 const light=createLayeredSun();light.position.set(-.5,.6,.4);light.updateMatrixWorld();
 for(const [yaw,pitch] of [[0,0],[1.1,-.4],[2.7,.5],[-2,-1.2]]){
  view.position.set(840,3,-1200);view.rotation.set(pitch,yaw,0,'YXZ');view.updateMatrixWorld();light.shadow.updateMatrices(light,view);
  for(let i=0;i<3;i++){
   const near=i?SHADOW_LAYERS[i-1]:.1,m=light.shadow.getMatrix(i);
   for(const depth of [near,(near+SHADOW_LAYERS[i])/2,SHADOW_LAYERS[i]])for(const x of [-1,1])for(const y of [-1,1]){
    const p=new THREE.Vector3(x*tanX*depth,y*tanY*depth,-depth).applyMatrix4(view.matrixWorld).applyMatrix4(m);
    assert.ok(p.x>i/3&&p.x<(i+1)/3&&p.y>0&&p.y<1&&p.z>0&&p.z<1,`Layer ${i} at ${depth} m`);
   }
  }
 }
});

test('near shadows are sharper than the classic map, none are coarser out to its edge, and size ignores turning',()=>{
 const texel=i=>2*sliceSphere(i?SHADOW_LAYERS[i-1]*.9:.1,SHADOW_LAYERS[i],tanX,tanY).radius/2048,classic=140/2048;
 assert.ok(texel(0)<classic*.4);assert.ok(texel(1)<classic*1.2);assert.equal(SHADOW_LAYERS.at(-1),200);
 const light=createLayeredSun();light.position.set(.3,.8,.2);light.updateMatrixWorld();const sizes=new Set();
 for(let a=0;a<6;a+=.7){view.rotation.set(.2,a,0,'YXZ');view.updateMatrixWorld();light.shadow.updateMatrices(light,view);sizes.add(light.shadow.getCamera(0).right.toFixed(6));}
 assert.equal(sizes.size,1);
 light.shadow.reach=.5;light.shadow.updateMatrices(light,view);assert.ok(light.shadow._cascadeData[2].y===100&&light.shadow._cascadeData[1].y===30&&light.shadow._cascadeData[0].y===18);
 for(const y of [0,1,-1]){light.position.set(0,y||.055,y?0:1);light.updateMatrixWorld();light.shadow.updateMatrices(light,view);assert.ok(light.shadow.getMatrix(2).elements.every(Number.isFinite));}
});

test('the light balance is continuous all day and rain softens the sun',()=>{
 let last=null;for(let h=0;h<=24;h+=.05){const l=newLookLight(h);for(const k of ['sun','hemi','env'])assert.ok(l[k]>0&&(!last||Math.abs(l[k]-last[k])<.2),`${k} at ${h}`);last=l;}
 const noon=newLookLight(12),late=newLookLight(23);assert.ok(noon.hemi<.4&&noon.env>.4,'Daytime fill comes from the captured sky');assert.ok(late.hemi>1,'Night keeps the even fill');
 const dry=newLookLight(15),wet=newLookLight(15,1);assert.ok(wet.sun<dry.sun&&wet.hemi>dry.hemi&&wet.fogDensity>dry.fogDensity);
 const a={x:0,y:.5,rain:0,night:0};assert.ok(skyChanged(null,a));assert.ok(!skyChanged(a,{...a,x:.01}));assert.ok(skyChanged(a,{...a,x:.05}));assert.ok(skyChanged(a,{...a,rain:.3}));
});

test('switching back restores every classic light value',()=>{
 const scene=new THREE.Scene();scene.background=new THREE.Color();scene.fog=new THREE.FogExp2();const sky=new Sky(),sun=new THREE.DirectionalLight(),hemisphere=new THREE.HemisphereLight(),renderer={toneMappingExposure:1};
 const kit=createCityAtmosphere({renderer,scene,sky,sun,hemisphere,lightDirection:new THREE.Vector3()});
 for(const hour of [7,15,18.25,22])for(const rain of [0,1]){
  const read=()=>[sun.intensity,hemisphere.intensity,scene.environmentIntensity,scene.fog.density,scene.fog.color.getHex(),scene.background.getHex()],args={hour,rain,position:new THREE.Vector3(),dt:.02};
  kit.update(args);const classic=read();kit.setNewLook(true);assert.notDeepEqual(read(),classic);assert.equal(kit.rain,rain);
  kit.setIndoors(true);assert.deepEqual(read().slice(1,3),classic.slice(1,3),'Rooms keep their designed fill');assert.notEqual(sun.intensity,classic[0]);kit.setIndoors(false);
  kit.setNewLook(false);assert.deepEqual(read(),classic);
 }
});

test('Ultra draws up to 3 million pixels on computers, steps down when slow and never runs on phones',()=>{
 assert.equal(RENDER_PIXEL_BUDGET.ultra,3e6);assert.equal(restoreGraphics({quality:'ultra'}).quality,'ultra');assert.equal(restoreGraphics({quality:'ultra'},true).quality,'basic');
 const w=1470,h=830,s=renderPixelScale(w,h,2,'ultra'),slow=renderPixelScale(w,h,2,'ultra',false,true);
 assert.ok(w*h*s*s<=3e6+1&&w*h*s*s>2.9e6);assert.ok(w*h*slow*slow<1.4e6);assert.ok(1920*1080*renderPixelScale(1920,1080,1,'ultra')**2<=1920*1080);
 let ratio=1;const renderer={getPixelRatio:()=>ratio,getSize:v=>v.set(w,h),setSize(){},setPixelRatio(v){ratio=v},getRenderTarget:()=>null,setRenderTarget(){},render(){}};
 const p=createCinematicRenderer(renderer,new THREE.Scene(),new THREE.PerspectiveCamera(),{width:w,height:h,pixelRatio:2}),names=()=>p.passes.map(x=>x.constructor.name);
 p.setQuality('cinematic');assert.equal(names().length,6);p.setQuality('ultra');assert.deepEqual(names(),['RenderPass','GTAOPass','UnrealBloomPass','ShaderPass','OutputPass']);
 for(const x of p.passes)x.render=()=>{};for(let i=0;i<130;i++)p.render(.06);assert.ok(p.adaptive&&w*h*ratio*ratio<1.4e6);
 p.setQuality('cinematic');assert.equal(names().length,6);assert.equal(names().at(-1),'ShaderPass','FXAA returns outside Ultra');p.dispose();
 const phone=createCinematicRenderer(renderer,new THREE.Scene(),new THREE.PerspectiveCamera(),{mobile:true,width:400,height:800});assert.equal(phone.setQuality('ultra'),'cinematic');phone.dispose();
});

test('far layers skip only objects too small to matter',()=>{
 const f=new CasterFrustum(1.2);f.setFromProjectionMatrix(new THREE.Matrix4().makeOrthographic(-50,50,50,-50,.1,100));
 const cup=new THREE.Mesh(new THREE.SphereGeometry(.2)),tree=new THREE.Mesh(new THREE.SphereGeometry(2)),many=new THREE.InstancedMesh(new THREE.SphereGeometry(.2),undefined,2);
 for(const o of [cup,tree,many]){o.position.z=-10;o.updateMatrixWorld();}many.setMatrixAt(0,new THREE.Matrix4());many.setMatrixAt(1,new THREE.Matrix4().makeTranslation(8,0,0));
 assert.equal(f.intersectsObject(cup),false);assert.equal(f.intersectsObject(tree),true);assert.equal(f.intersectsObject(many),true,'A wide batch of small things stays');
 tree.position.z=500;tree.updateMatrixWorld();assert.equal(f.intersectsObject(tree),false);assert.equal(LAYER_MIN_RADIUS[0],0,'Nothing is dropped beside the player');
});

test('contact shading reuses the depth of whichever buffer the scene was drawn into',()=>{
 let ratio=1,renders=0;const renderer={getPixelRatio:()=>ratio,getSize:v=>v.set(640,360),setSize(){},setPixelRatio(v){ratio=v},getRenderTarget:()=>null,setRenderTarget(){},getClearColor(c){return c},getClearAlpha:()=>1,setClearColor(){},setClearAlpha(){},clear(){},render(){renders++}};
 const p=createCinematicRenderer(renderer,new THREE.Scene(),new THREE.PerspectiveCamera(),{width:640,height:360});p.setQuality('cinematic');const ao=p.passes[1];assert.equal(ao._renderGBuffer,false,'No second pass over the city');
 for(const texture of [new THREE.DepthTexture(8,8),new THREE.DepthTexture(8,8)]){ao.render(renderer,{},{depthTexture:texture,texture:null});assert.equal(ao.gtaoMaterial.uniforms.tDepth.value,texture);assert.equal(ao.pdMaterial.uniforms.tDepth.value,texture);}
 p.dispose();
});

test('the new look keeps the daytime sun low, warm and slightly under-exposed, and leaves night alone',()=>{
 const degrees=d=>Math.atan2(d.y,Math.hypot(d.x,d.z))*180/Math.PI;let last=null;
 const scene=new THREE.Scene();scene.background=new THREE.Color();scene.fog=new THREE.FogExp2();const direction=new THREE.Vector3(),sun=new THREE.DirectionalLight(),renderer={toneMappingExposure:1};
 const kit=createCityAtmosphere({renderer,scene,sky:new Sky(),sun,hemisphere:new THREE.HemisphereLight(),lightDirection:direction});kit.setNewLook(true);
 for(let hour=0;hour<=24;hour+=.05){
  kit.update({hour,position:new THREE.Vector3(),dt:.02});const now=degrees(direction),classic=cityLightingAt(hour);
  assert.ok(last===null||hour<7||hour>18||Math.abs(now-last)<1.5,`The sun jumps at ${hour}`);last=now;
  if(hour>8&&hour<16.5)assert.ok(now>15&&now<28,`${now} degrees at ${hour}`);
  if(classic.night===1){assert.ok(Math.abs(now-degrees(classic.lightDirection))<1e-6,'Moonlight keeps its angle');assert.equal(renderer.toneMappingExposure,classic.exposure);assert.equal(sun.color.getHex(),new THREE.Color(classic.sunColor).getHex());}
 }
 const noon=cityLightingAt(12);kit.update({hour:12,position:new THREE.Vector3(),dt:.02});assert.ok(renderer.toneMappingExposure<noon.exposure);assert.ok(sun.color.r/sun.color.b>new THREE.Color(noon.sunColor).r/new THREE.Color(noon.sunColor).b);
 kit.setNewLook(false);assert.ok(Math.abs(degrees(direction)-degrees(noon.lightDirection))<1e-6,'The classic sun is unchanged');assert.equal(renderer.toneMappingExposure,noon.exposure);
 assert.equal(lowSunHeight({x:0,y:-.2,z:-.55}),-.2,'A sun below the horizon stays there');assert.equal(skyRichness(.05),0,'Sunset keeps its own sky');assert.equal(skyRichness(.4),1);
});

test('rooms with lamps lose the even fill, and contact shading is stronger indoors',()=>{
 const scene=new THREE.Scene();scene.background=new THREE.Color();scene.fog=new THREE.FogExp2();const hemisphere=new THREE.HemisphereLight(),renderer={toneMappingExposure:1},args={hour:15.5,position:new THREE.Vector3(),dt:.02};
 const kit=createCityAtmosphere({renderer,scene,sky:new Sky(),sun:new THREE.DirectionalLight(),hemisphere,lightDirection:new THREE.Vector3()}),read=()=>[hemisphere.intensity,scene.environmentIntensity,renderer.toneMappingExposure];
 kit.update(args);const classic=read();kit.setLamplit(1);assert.deepEqual(read(),classic,'The classic look ignores room lamps');kit.setLamplit(0);
 kit.setNewLook(true);kit.setIndoors(true);const even=read();kit.setLamplit(1);const lit=read();assert.ok(lit[0]<even[0]*.6&&lit[1]<even[1]*.5&&lit[2]>even[2]);kit.setLamplit(0);assert.deepEqual(read(),even);
 kit.setIndoors(false);const street=read();kit.setLamplit(1);assert.deepEqual(read(),street,'Streets are never dimmed');
 let ratio=1;const r={getPixelRatio:()=>ratio,getSize:v=>v.set(640,360),setSize(){},setPixelRatio(v){ratio=v},getRenderTarget:()=>null,setRenderTarget(){},getClearColor(c){return c},getClearAlpha:()=>1,setClearColor(){},setClearAlpha(){},clear(){},render(){}};
 const p=createCinematicRenderer(r,new THREE.Scene(),new THREE.PerspectiveCamera(),{width:640,height:360});p.setQuality('cinematic');const ao=p.passes.find(x=>x.constructor.name==='GTAOPass');for(const x of p.passes)x.render=()=>{};
 p.render(.016);const outside=ao.blendIntensity;p.setContact(1);p.render(.016);assert.ok(ao.blendIntensity>outside*2.5);p.setContact(0);p.render(.016);assert.equal(ao.blendIntensity,outside);p.dispose();
});
