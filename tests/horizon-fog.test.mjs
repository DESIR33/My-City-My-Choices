import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {createCityAtmosphere} from '../assets/city-atmosphere.js';
import {installHorizonFog,updateHorizon,skyColour,hazeAt,HORIZON} from '../assets/horizon-fog.js';
import {createSkylineMaterial} from '../assets/northstar-skyline.js';
const chunks=()=>Object.fromEntries(['fog_vertex','fog_pars_vertex','fog_fragment','fog_pars_fragment'].map(k=>[k,original[k]])),original={fog_vertex:'\n\tvFogDepth = - mvPosition.z;\n',fog_pars_vertex:'varying float vFogDepth;',fog_fragment:'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',fog_pars_fragment:'varying float vFogDepth;'};
const LAST=HORIZON.length/4-1;
function sky(){const s=new Sky(),scene=new THREE.Scene();scene.background=new THREE.Color();scene.fog=new THREE.FogExp2();const kit=mobile=>createCityAtmosphere({renderer:{toneMappingExposure:1},scene,sky:s,sun:new THREE.DirectionalLight(),hemisphere:new THREE.HemisphereLight(),lightDirection:new THREE.Vector3(),mobile});const u=s.material.uniforms;u.turbidity.value=2.2;u.rayleigh.value=2.1;u.mieCoefficient.value=.004;u.mieDirectionalG.value=.82;return {kit,u,scene};}
test('fog code is changed only when it is the code we know, and every fogged shader gets the shared table',()=>{
 const c=chunks(),lib={a:{uniforms:{fogColor:{}}},b:{uniforms:{}}};assert.equal(installHorizonFog(c,lib),true);assert.equal(lib.a.uniforms.horizonSky.value,HORIZON);assert.equal(lib.b.uniforms.horizonSky,undefined);assert.match(c.fog_fragment,/vec3 fogSeen=fogColor;/);assert.doesNotMatch(c.fog_vertex,/length\(/,'distance across a wide quad must not come from its corners');
 const odd={...chunks(),fog_vertex:'other'},before={...odd};assert.equal(installHorizonFog(odd,{}),false);assert.deepEqual(odd,before,'all or nothing');
 assert.equal(THREE.UniformsUtils.clone({horizonSky:{value:HORIZON}}).horizonSky.value,HORIZON,'copies made by materials still point at the one table');
});
test('the table is on in the new look only, follows the hour, and stays finite all day',()=>{
 const {kit,u}=sky(),a=kit(false),at=(hour,rain=0)=>a.update({hour,rain,position:new THREE.Vector3(),dt:.02});at(15.5);assert.equal(HORIZON[LAST*4+3],0);a.setNewLook(true);assert.equal(HORIZON[LAST*4+3],1);
 let last=null;for(let h=0;h<24;h+=.02){at(h);assert.ok(HORIZON.every(Number.isFinite),`at ${h}`);const now=[...HORIZON.slice(0,LAST*4)].map(v=>v/(1+v));if(last)assert.ok(now.every((v,i)=>Math.abs(v-last[i])<.3),`jump at ${h}`);last=now;}
 at(18.25);const near=[...HORIZON.slice(0,3)],away=[...HORIZON.slice(20,23)],luma=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];assert.ok(luma(near)>luma(away)*2.5,'sunset haze is bright toward the sun and dark away from it');assert.ok(near[0]/near[2]>away[0]/away[2]||near[0]>near[2],'and warm there');
 a.setNewLook(false);assert.equal(HORIZON[LAST*4+3],0);a.setNewLook(true);a.captureDaylight(()=>assert.equal(HORIZON[LAST*4+3],0));assert.equal(HORIZON[LAST*4+3],1);a.setNewLook(false);
 const c=skyColour([0,.02,1],u);assert.ok(c.every(v=>v>=0));updateHorizon(u,{on:false});
});
test('the copied sky formula still matches the installed Three.js',()=>{
 const f=new Sky().material,v=f.vertexShader+f.fragmentShader;for(const s of ['5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5','1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14','cutoffAngle = 1.6110731556870734','steepness = 1.5','EE = 1000.0','rayleighZenithLength = 8.4E3','mieZenithLength = 1.25E3','93.885','rayleighPhase( cosTheta * 0.5 + 0.5 )','( Lin + L0 ) * 0.04','vec3( 0.0, 0.0003, 0.00075 )'])assert.ok(v.includes(s),s);
 const city=readFileSync(new URL('../assets/city-sky.js',import.meta.url),'utf8');for(const s of ['.8 * skyLight','vec3(.023, .038, .068)','vec3(.005, .011, .027)','smoothstep(0.0, .7, direction.y)'])assert.ok(city.includes(s),s);
});
test('haze thickens at dusk and in rain and never vanishes',()=>{
 assert.ok(hazeAt(.5)>hazeAt(0)&&hazeAt(0)>hazeAt(1)&&hazeAt(1)>.0004);assert.ok(hazeAt(0,1)>hazeAt(0)*2);
 const s={vertexShader:'#include <common>#include <worldpos_vertex>#include <fog_vertex>',fragmentShader:''};createSkylineMaterial().onBeforeCompile(s);assert.ok(s.vertexShader.includes('horizonSky[HORIZON_FOG].w')&&s.vertexShader.includes('vFogDepth*=.3;'),'the skyline keeps its classic haze too');
});
