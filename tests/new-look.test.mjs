import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {installCitySky,skyGain} from '../assets/city-sky.js';
import {createCityAtmosphere} from '../assets/city-atmosphere.js';
import {restoreLook,LOOK_STORAGE} from '../assets/new-look.js';
import {createFrameStats,createPerformanceReadout} from '../assets/performance-readout.js';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const pinned=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).devDependencies.three;

function fixture(mobile=false){
 const scene=new THREE.Scene();scene.background=new THREE.Color();scene.fog=new THREE.FogExp2();
 const sky=new Sky(),sun=new THREE.DirectionalLight(),hemisphere=new THREE.HemisphereLight(),renderer={toneMappingExposure:1};
 const kit=createCityAtmosphere({renderer,scene,sky,sun,hemisphere,lightDirection:new THREE.Vector3(),mobile});
 return {kit,u:sky.material.uniforms,renderer};
}

test('browser modules, KTX2 transcoder and Node tests use one Three.js version',()=>{
 const versions=[...html.matchAll(/npm\/three@([\d.]+)\//g)].map(m=>m[1]);
 assert.equal(versions.length,3);assert.deepEqual([...new Set(versions)],[pinned]);
 assert.equal(pinned,THREE.REVISION.replace(/^(\d+).*/,'0.$1.0'));
});

test('the sky keeps the classic response curve and night colour, and refuses an unknown shader',()=>{
 const sky=new Sky();installCitySky(sky);const f=sky.material.fragmentShader;
 assert.match(f,/varying float vSunfade;/);
 assert.match(f,/pow\( texColor, vec3\( 1\.0 \/ \( 1\.2 \+ \( 1\.2 \* vSunfade \) \) \) \)/);
 assert.ok(f.includes('mix(retColor, nightColor, cityNight)'));
 assert.equal(f.match(/gl_FragColor =/g).length,1);
 assert.equal(sky.material.uniforms.cloudCoverage.value,0,'The classic look has no clouds');
 assert.equal(sky.material.uniforms.citySkyFill.value,0,'The visible sky keeps its colour');assert.match(f,/citySkyFill\)/);
 const once=f;installCitySky(sky);assert.equal(sky.material.fragmentShader,once,'Installing twice changes nothing');
 const changed=new Sky();changed.material.fragmentShader='void main(){}';
 assert.throws(()=>installCitySky(changed),/sky shader/i);
});

test('the new look switches both ways at a fixed hour and leaves reflections alone',()=>{
 const {kit,u}=fixture(),args={hour:15,position:new THREE.Vector3(),dt:.04,rain:0};
 kit.update(args);assert.equal(u.cityLook.value,0);assert.equal(u.cloudCoverage.value,0);const still=u.time.value;
 kit.setNewLook(true);kit.update(args);assert.equal(u.cityLook.value,1);assert.ok(u.cloudCoverage.value>0);assert.ok(u.time.value>still);
 const clear=u.cloudCoverage.value;kit.update({...args,rain:1});assert.ok(u.cloudCoverage.value>clear,'Rain brings heavier cloud');
 const paused=u.time.value;kit.update({...args,dt:0});assert.equal(u.time.value,paused,'Clouds stop while the game is paused');
 kit.captureDaylight(()=>assert.equal(u.cityLook.value,0,'Car reflections are captured from the classic sky'));assert.equal(u.cityLook.value,1);
 kit.setNewLook(false);kit.update(args);assert.equal(u.cityLook.value,0);assert.equal(u.cloudCoverage.value,0);
});

test('sky exposure falls smoothly as the sun climbs',()=>{
 let last=Infinity;for(let y=-1;y<=1;y+=.01){const g=skyGain(y);assert.ok(g<=last&&last-g<.12||last===Infinity,`Step at ${y}`);last=g;}
 assert.ok(skyGain(.05)>skyGain(.9)*4);assert.ok(Number.isFinite(skyGain(NaN)));
});

test('the reflection capture happens after the sky response is installed',()=>{
 const visuals=readFileSync(new URL('../assets/city-visuals.js',import.meta.url),'utf8');
 assert.match(visuals,/citySkyFill\.value=SKY_FILL_NEUTRAL;[\s\S]{0,120}fromScene[\s\S]{0,120}citySkyFill\.value=0;/);
 assert.ok(visuals.indexOf('installCitySky(sky)')>0&&visuals.indexOf('installCitySky(sky)')<visuals.indexOf('pmrem.fromScene('));
});

test('look preferences are off by default, tolerate bad data and never turn on for phones',()=>{
 for(const bad of [null,undefined,'x',{newLook:'yes',performance:1}])assert.deepEqual(restoreLook(bad),{newLook:false,performance:false});
 assert.deepEqual(restoreLook({newLook:true,performance:true}),{newLook:true,performance:true});
 assert.deepEqual(restoreLook({newLook:true,performance:true},true),{newLook:false,performance:false});
 assert.notEqual(LOOK_STORAGE,'mapleStreetGraphicsV1');
});

test('frame statistics report average, slowest frame and the worst full second',()=>{
 const s=createFrameStats({warmup:0});for(let i=0;i<300;i++)s.push(1/60);
 assert.equal(Math.round(s.snapshot().fps),60);assert.equal(Math.round(s.snapshot().lowest),60);
 for(let i=0;i<30;i++)s.push(1/20);const dip=s.snapshot();
 assert.ok(dip.lowest<21);assert.equal(Math.round(dip.slowestMs),50);
 for(let i=0;i<600;i++)s.push(1/60);assert.ok(s.snapshot().lowest<21,'The worst second is remembered');assert.ok(s.snapshot().slowestMs<17,'The slowest frame covers recent play only');
 const before=s.snapshot().lowest;s.push(40);s.push(NaN);s.push(-1);assert.equal(s.snapshot().lowest,before,'A hidden tab is not a slow frame');
 s.reset();assert.equal(s.snapshot().fps,0);
 const w=createFrameStats({warmup:2});for(let i=0;i<10;i++)w.push(.1);assert.equal(w.snapshot().fps,0,'Shader compilation at the start is ignored');
});

test('settings expose the switch on computers only and the frame loop counts every pass',()=>{
 assert.match(html,/chooseNewLook\(/);assert.match(html,/togglePerformance\(/);
 assert.match(html,/renderer\.info\.autoReset=false/);assert.match(html,/renderer\.info\.reset\(\);renderer\.shadowMap\.needsUpdate=visualKit\.shadowsDue\(\);if\(!renderWardrobePreview\(frameTime\)\)cinema\.render/);
});

test('the frame-rate display reports real numbers, never blocks clicks and removes itself',()=>{
 const body=[],document={createElement:()=>({style:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},remove(){body.splice(body.indexOf(this),1);}}),body:{append:e=>body.push(e)}};
 const renderer={info:{render:{calls:321,triangles:1500000}},domElement:{width:2000,height:1200}};
 const readout=createPerformanceReadout({document,renderer,quality:()=>'cinematic'});
 readout.update(1/60);assert.equal(body.length,0);readout.set(true);readout.set(true);assert.equal(body.length,1);
 for(let i=0;i<600;i++)readout.update(1/60);
 assert.match(body[0].textContent,/^60 fps +lowest second 60 +slowest frame 17 ms +0:0[67]\n321 draws +1\.50M triangles +2000×1200 +cinematic$/);
 assert.match(body[0].style.cssText,/pointer-events:none/);assert.equal(body[0].attrs['aria-hidden'],'true');
 readout.set(false);assert.equal(body.length,0);assert.equal(readout.visible,false);
});
