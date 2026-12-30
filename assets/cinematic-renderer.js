import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';

export const GRAPHICS_STORAGE='mapleStreetGraphicsV1';
// Bound physical render pixels, not only device pixel ratio. HDR, AO and bloom
// use several full-screen buffers; a large/Retina display otherwise multiplies
// their memory even when the scene itself has a reasonable geometry budget.
export const RENDER_PIXEL_BUDGET=Object.freeze({ultra:3000000,cinematic:1250000,smooth:1750000,basic:2000000,mobile:800000});
export function renderPixelScale(width,height,pixelRatio=1,quality='smooth',mobile=false,adaptive=false,maxTextureSize=8192){
 const w=Math.max(1,Math.min(32768,Number.isFinite(width)?width:1)),h=Math.max(1,Math.min(32768,Number.isFinite(height)?height:1)),ratio=Number.isFinite(pixelRatio)&&pixelRatio>0?pixelRatio:1;
 const cap=quality==='ultra'&&!mobile?2:quality==='basic'?1.15:quality==='smooth'?1.3:mobile?1.25:1.5,budget=mobile?RENDER_PIXEL_BUDGET.mobile:(RENDER_PIXEL_BUDGET[quality]||RENDER_PIXEL_BUDGET.smooth),textureLimit=Number.isFinite(maxTextureSize)&&maxTextureSize>0?maxTextureSize:8192;
 return Math.min(Math.min(ratio,cap)*(adaptive?.82:1),Math.sqrt(budget*(adaptive&&quality==='ultra'&&!mobile?.45:1)/(w*h)),textureLimit/w,textureLimit/h);
}
// Mobile browsers can terminate the page before WebGL recovery runs. Start each
// visit without HDR/bloom buffers; explicit quality changes still work in-session.
export function restoreGraphics(saved,mobile=false){return {quality:mobile?'basic':['ultra','cinematic','smooth','basic'].includes(saved?.quality)?saved.quality:'cinematic',wetness:saved?.wetness===1?1:0};}
// Since r181 bloom is added at 3x its strength instead of being weighted by its own
// alpha. Squaring the former .16 gives the same highlights as before.
export const BLOOM_STRENGTH=.0256;
export const CinemaGrade={name:'Maple cinematic grade',uniforms:{tDiffuse:{value:null},strength:{value:.28}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`uniform sampler2D tDiffuse;uniform float strength;varying vec2 vUv;
void main(){vec4 source=texture2D(tDiffuse,vUv);vec3 c=max(source.rgb,vec3(0.0));float l=dot(c,vec3(.2126,.7152,.0722));float shadows=1.0-smoothstep(.08,.7,l);vec3 split=c*mix(vec3(1.025,1.0,.972),vec3(.955,1.006,1.035),shadows);c=mix(c,split,strength);float edge=dot((vUv-.5)*vec2(.95,1.0),(vUv-.5)*vec2(.95,1.0));c*=1.0-strength*.27*smoothstep(.10,.50,edge);gl_FragColor=vec4(c,source.a);}`};
// Background blur like a portrait lens. Whatever is nearer than distance + range stays sharp, and sharp
// people never smear into the blur behind them.
export const PortraitFocus={name:'Portrait focus',uniforms:{tDiffuse:{value:null},tDepth:{value:null},lens:{value:new THREE.Vector2(3,1)},planes:{value:new THREE.Vector2(.1,30)},pixel:{value:new THREE.Vector2()},radius:{value:9}},vertexShader:CinemaGrade.vertexShader,fragmentShader:`uniform sampler2D tDiffuse;uniform highp sampler2D tDepth;uniform vec2 lens,planes,pixel;uniform float radius;varying vec2 vUv;
float soft(vec2 uv){float d=texture2D(tDepth,uv).r,z=planes.x*planes.y/(planes.y-d*(planes.y-planes.x));return smoothstep(0.,1.,(z-lens.x-lens.y)/(lens.x*1.5));}
void main(){vec4 here=texture2D(tDiffuse,vUv);float blur=soft(vUv);if(blur<.02){gl_FragColor=here;return;}
 vec3 sum=here.rgb;float n=1.;for(int i=1;i<32;i++){float f=float(i),a=f*2.39996,r=sqrt(f/32.);vec2 at=vUv+vec2(cos(a),sin(a))*r*radius*blur*pixel;float w=smoothstep(.0,.35,soft(at))+.004;vec3 c=min(texture2D(tDiffuse,at).rgb,vec3(6.));sum+=c*w;n+=w;}
 gl_FragColor=vec4(mix(here.rgb,sum/n,smoothstep(.02,.12,blur)),here.a);}`};
// GTAOPass would otherwise draw the whole city again for depth and normals. The
// composer swaps buffers, so point it at the one the scene was just drawn into.
function reuseSceneDepth(pass){
 const render=pass.render;
 pass.render=function(renderer,writeBuffer,readBuffer,...rest){
  this.depthTexture=readBuffer.depthTexture;for(const m of [this.gtaoMaterial,this.pdMaterial,this.depthRenderMaterial])m.uniforms.tDepth.value=readBuffer.depthTexture;
  return render.call(this,renderer,writeBuffer,readBuffer,...rest);
 };
}
export function createCinematicRenderer(renderer,scene,camera,{mobile=false,width=globalThis.innerWidth||1280,height=globalThis.innerHeight||720,pixelRatio=globalThis.devicePixelRatio||1,onFallback=console.warn,water=null}={}){
 let quality='basic',composer=null,ao=null,bloom=null,grade=null,fxaa=null,output=null,renderPass=null,mirror=null,focusPass=null,focus=null,slowFrames=0,adaptive=false,sharp=false,lastSize=[width,height,pixelRatio];
 function disposeComposer(){if(composer){for(const p of composer.passes)p.dispose?.();composer.dispose();}composer=null;ao=bloom=grade=fxaa=output=renderPass=mirror=focusPass=null;}
 function build(){if(!composer){sharp=quality==='ultra'&&!mobile;const size=renderer.getSize(new THREE.Vector2()),ratio=renderer.getPixelRatio();
  // Ultra smooths edges with four samples per pixel instead of the FXAA blur.
  // Desktop targets keep their depth so contact shading can reuse it.
  const w=Math.max(1,Math.floor(size.x*ratio)),h=Math.max(1,Math.floor(size.y*ratio)),target=mobile?undefined:new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:sharp?4:0,depthTexture:new THREE.DepthTexture(w,h)});
  composer=new EffectComposer(renderer,target);if(target){composer.setPixelRatio(ratio);composer.setSize(size.x,size.y);}renderPass=new RenderPass(scene,camera);composer.addPass(renderPass);bloom=new UnrealBloomPass(new THREE.Vector2(...lastSize.slice(0,2)),BLOOM_STRENGTH,.35,1.35);composer.addPass(bloom);grade=new ShaderPass(CinemaGrade);composer.addPass(grade);output=new OutputPass();composer.addPass(output);if(!sharp){fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);}}// The copy must come straight after the scene, while its depth is still in this buffer.
  if(water&&!mobile&&!mirror){mirror=water.capture(camera);composer.insertPass(mirror,1);}
  if(['ultra','cinematic'].includes(quality)&&!mobile&&!ao){const scale=renderer.getPixelRatio();ao=new GTAOPass(scene,camera,Math.max(1,Math.floor(lastSize[0]*scale)),Math.max(1,Math.floor(lastSize[1]*scale)),{depthTexture:composer.readBuffer.depthTexture});reuseSceneDepth(ao);ao.output=GTAOPass.OUTPUT.Default;ao.blendIntensity=.24;ao.updateGtaoMaterial({radius:.65,distanceExponent:1.6,thickness:1.1,samples:8});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,samples:8});composer.insertPass(ao,mirror?2:1);}}
 function releaseAO(){if(!ao)return;composer.removePass(ao);ao.dispose();ao=null;}
 function resize(w=lastSize[0],h=lastSize[1],ratio=lastSize[2]){w=Math.max(1,Math.min(32768,Number.isFinite(w)?w:1));h=Math.max(1,Math.min(32768,Number.isFinite(h)?h:1));lastSize=[w,h,ratio];const scale=renderPixelScale(w,h,ratio,quality,mobile,adaptive,renderer.capabilities?.maxTextureSize);renderer.setPixelRatio(scale);renderer.setSize(w,h);if(composer){composer.setPixelRatio(scale);composer.setSize(w,h);if(fxaa)fxaa.uniforms.resolution.value.set(1/(w*scale),1/(h*scale));}return scale;}
 function setQuality(value){quality=['ultra','cinematic','smooth','basic'].includes(value)?value:'smooth';if(mobile&&quality==='ultra')quality='cinematic';adaptive=false;slowFrames=0;
  if(quality==='basic'){disposeComposer();resize();return quality;}
  // Apply the pixel budget before allocating any postprocessing targets.
  resize();try{if(composer&&sharp!==(quality==='ultra'))disposeComposer();if(!['ultra','cinematic'].includes(quality)||mobile)releaseAO();build();if(bloom)bloom.enabled=true;resize();}catch(error){quality='basic';disposeComposer();resize();onFallback('Cinematic effects could not start; standard rendering remains available.',error);}return quality;
 }
 const aimLens=(u,w,h,at)=>{u.lens.value.set(at.distance,at.range??.9);u.planes.value.set(camera.near,camera.far);u.pixel.value.set(1/w,1/h);u.radius.value=h*(at.blur??.011);};
 // Live blur needs the scene depth that desktop targets keep. It must follow the scene directly, so contact shading rests meanwhile.
 function setFocus(value){focus=value;if(mobile||!composer)return;if(!focus){if(focusPass)focusPass.enabled=false;if(ao)ao.enabled=true;return;}
  if(!focusPass){focusPass=new ShaderPass(PortraitFocus);const draw=focusPass.render;focusPass.render=function(r,write,read,...rest){this.uniforms.tDepth.value=read.depthTexture;aimLens(this.uniforms,read.width,read.height,focus);return draw.call(this,r,write,read,...rest);};composer.insertPass(focusPass,1);}
  focusPass.enabled=true;if(ao)ao.enabled=false;
 }
 // One finished picture at its own size, whatever the screen: four samples a pixel, lens blur and the usual glow and tone.
 function photograph({width,height,focus:lens}){
  const spare=[],keep=x=>{spare.push(x);return x;},before={target:renderer.getRenderTarget(),aspect:camera.aspect};
  try{
   const scenery=keep(new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture(width,height)})),blurred=keep(new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType})),done=keep(new THREE.WebGLRenderTarget(width,height));
   camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setRenderTarget(scenery);renderer.clear();renderer.render(scene,camera);
   const pass=keep(new ShaderPass(PortraitFocus));pass.uniforms.tDepth.value=scenery.depthTexture;aimLens(pass.uniforms,width,height,lens);pass.render(renderer,blurred,scenery);
   if(!mobile){const glow=keep(new UnrealBloomPass(new THREE.Vector2(width,height),BLOOM_STRENGTH*2,.45,1.2));glow.render(renderer,null,blurred,0,false);}
   const finish=keep(new OutputPass());finish.render(renderer,done,blurred);
   const data=new Uint8Array(width*height*4),image=new ImageData(width,height),row=width*4;renderer.readRenderTargetPixels(done,0,0,width,height,data);for(let y=0;y<height;y++)image.data.set(data.subarray((height-1-y)*row,(height-y)*row),y*row);for(let i=3;i<image.data.length;i+=4)image.data[i]=255;return image;
  }finally{renderer.setRenderTarget(before.target);camera.aspect=before.aspect;camera.updateProjectionMatrix();for(const x of spare){x.depthTexture?.dispose();x.dispose?.();}}
 }
 // Contact shading: light touch outdoors, much stronger and wider indoors where lamps leave real corners.
 let contact=0;function setContact(value){contact=value;}
 function render(dt=0){if(ao&&ao.userContact!==contact){ao.userContact=contact;ao.blendIntensity=.24+.5*contact;ao.updateGtaoMaterial({radius:.65-.1*contact,thickness:1.1-.75*contact,scale:1+.35*contact});}
if(quality==='basic'||!composer){renderer.render(scene,camera);return;}try{composer.render(Math.min(.1,Math.max(0,dt)));}catch(error){quality='basic';disposeComposer();renderer.setRenderTarget(null);resize();onFallback('Cinematic effects were disabled after a rendering error.',error);renderer.render(scene,camera);return;}
  if(dt>.045&&dt<.2)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);if(slowFrames>100&&!adaptive){adaptive=true;releaseAO();resize();}
 }
 return {setQuality,setContact,setFocus,photograph,resize,render,get quality(){return quality;},get adaptive(){return adaptive;},get passes(){return composer?.passes||[];},dispose:disposeComposer};
}
