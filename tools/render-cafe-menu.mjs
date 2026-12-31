#!/usr/bin/env node
// Photographs the cafe's own food models (assets/cafe-food.js) for the picture menu: assets/cafe/menu.webp.
//   npm install --no-save playwright sharp@0.35.5     (or set CHROME to a Chromium you already have)
//   node tools/render-cafe-menu.mjs
// Run it again after changing a food model. Pictures stand side by side in menu order, 192 px each.
import http from 'node:http';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
import sharp from 'sharp';
const root=new URL('..',import.meta.url),require=createRequire(process.env.PLAYWRIGHT||import.meta.url),{chromium}=require('playwright'),{CAFE_MENU}=await import('../assets/city-rules.js'),S=192;
const page_=`<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><body style="margin:0"><script type="module">
import * as THREE from 'three';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';import {orderModel} from '/assets/cafe-food.js';
const ids=${JSON.stringify(CAFE_MENU.map(m=>m.id))},S=${S}*2,r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(S*ids.length,S);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.setScissorTest(true);document.body.append(r.domElement);
const env=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
ids.forEach((id,i)=>{const s=new THREE.Scene();s.environment=env;s.environmentIntensity=.75;const o=orderModel(id);o.position.y=o.userData.foot;s.add(o);const l=new THREE.DirectionalLight(0xfff0d8,1.6);l.position.set(.4,.8,.5);s.add(l);
 const shade=new THREE.Mesh(new THREE.CircleGeometry(.14,40),new THREE.ShaderMaterial({transparent:true,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(.05,.03,.02,.45*(1.-smoothstep(.35,1.,d)));}'}));shade.rotation.x=-Math.PI/2;shade.position.y=-.001;s.add(shade);
 const b=new THREE.Box3().setFromObject(o),c=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3()).length(),cam=new THREE.PerspectiveCamera(24,1,.01,5);cam.position.copy(c).add(new THREE.Vector3(.12,id==='juice'?.3:.55,.9).normalize().multiplyScalar(size*2.5));cam.lookAt(c);r.setViewport(i*S,0,S,S);r.setScissor(i*S,0,S,S);r.render(s,cam);});
window.done=true;</script>`;
const types={js:'text/javascript'},server=http.createServer(async(q,a)=>{if(q.url==='/'){a.setHeader('content-type','text/html');a.end(page_);return;}try{const b=await readFile(new URL('.'+q.url,root));a.setHeader('content-type',types[q.url.split('.').pop()]||'application/octet-stream');a.end(b);}catch{a.statusCode=404;a.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:S*2*CAFE_MENU.length,height:S*2}});page.on('pageerror',e=>console.error(e));
await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.done);const shot=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').split(',')[1]);await browser.close();server.close();
await sharp(Buffer.from(shot,'base64')).resize(S*CAFE_MENU.length,S).webp({quality:86}).toFile(new URL('assets/cafe/menu.webp',root).pathname);console.log('assets/cafe/menu.webp');
