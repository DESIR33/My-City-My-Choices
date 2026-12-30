import {gownSleeves} from './gown-fabric.js';
import * as THREE from 'three';
import {tailorShader} from './tailoring.js';
// How people are coloured and lit. Each recolourable model has its own map of skin, hair and
// clothes (tools/make-character-masks.py), because every Rocketbox texture is laid out differently.
//  skin/hair/... mean linear brightness of that region, so a chosen colour comes out as chosen.
//  styles        hairstyles that replace the model's own hair; any other style keeps it.
export const CHARACTER_TONES=Object.freeze({
 child:{skin:[.558,.261,.148],hair:.143,shirt:.144,trousers:.280,shoes:.590,styles:['curls','bun','short']},
 boy:{skin:[.636,.286,.177],hair:.013,shirt:.087,trousers:.156,shoes:.462,styles:[]},
 mom:{skin:[.568,.288,.174],hair:.200,strands:.206,shirt:.196,trousers:.072,shoes:.029,styles:['bun']},
 maya:{skin:[.544,.249,.144],hair:.010,strands:.008,shirt:.381,trousers:.065,shoes:.021,styles:[]},
 neighbor:{skin:[.566,.301,.187],hair:.014,strands:.012,shirt:.275,trousers:.015,shoes:.068,styles:[]},
 casual:{skin:[.528,.274,.158],hair:.025,strands:.008,shirt:.017,trousers:.132,shoes:.101,styles:[]}
});
export const maskFile=(model,part)=>'masks/'+model+'-'+part+'.webp';
export const materialPart=name=>/head/i.test(name)?'head':/opacity/i.test(name)?'strands':'body';
// Pale grey eyes are only one of the scans' eye colours; deeper skin gets brown eyes.
export function eyeColor(skin){const c=new THREE.Color(skin);return .2126*c.r+.7152*c.g+.0722*c.b<.27?0x4a2c18:null;}
export function hairstyle(tone,style){return tone?.styles.includes(style)?style:null;}

export function avatarUniforms(tone){
 const color=hex=>({value:new THREE.Color(hex)});
 return {gownSleeve:{value:0},gownSkin:color(0xc99472),dressTrim:color(0xffffff),dressStyle:{value:0},clothMotion:tone===CHARACTER_TONES.child?{value:new THREE.Vector2()}:null,avatarPants:color(0x9daab1),avatarPantsEnabled:{value:0},avatarTopPattern:{value:0},avatarSkinRatio:{value:new THREE.Color(1,1,1)},avatarShirt:color(0x496d84),avatarHair:color(0x483c35),avatarShoes:color(0x303f52),
  avatarTail:{value:1},avatarEyes:color(0x4a2c18),avatarEyesEnabled:{value:0},avatarHairMean:{value:tone.hair},avatarStrandMean:{value:tone.strands??tone.hair},avatarClothMean:{value:new THREE.Vector3(tone.shirt,tone.trousers,tone.shoes)}};
}
const PARS=`
uniform sampler2D avatarMask;uniform vec3 avatarSkinRatio,avatarShirt,avatarPants,avatarHair,avatarShoes,avatarEyes,avatarClothMean;
uniform float avatarPantsEnabled,avatarTopPattern,avatarTail,avatarEyesEnabled,avatarHairMean,avatarStrandMean;
`;
const LUMA='dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))';
// The hidden ponytail and hair cards must also disappear in the
// light's depth pass when the wearer switches to a sculpted hairstyle.
const tailCut='vMapUv.y>.6&&vMapUv.x>.5&&region.r<.5';
const cardCut='!(vMapUv.x>.74&&vMapUv.y>.86)';
export function avatarDepth(part,uniforms,mask){
 const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
 depth.onBeforeCompile=shader=>{
  shader.uniforms.avatarTail=uniforms.avatarTail;
  if(part==='head')shader.uniforms.avatarMask={value:mask};
  shader.fragmentShader='uniform float avatarTail; uniform sampler2D avatarMask;\n'+
   shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    #ifdef USE_MAP
     if(avatarTail<.5){
      ${part==='head'?'vec3 region=texture2D(avatarMask,vMapUv).rgb;':''}
      if(${part==='head'?tailCut:cardCut})discard;
     }
    #endif`);
 };
 depth.customProgramCacheKey=()=>'avatar-depth-'+part;
 return depth;
}
const TINT={
 head:`
  vec3 region=texture2D(avatarMask,vMapUv).rgb;
  if(avatarTail<.5){if(${tailCut})discard;if(vMapUv.y<.3&&region.r+region.g<.5)region.g=1.0;}
  float shade=pow(clamp(${LUMA}/avatarHairMean,.08,2.6),.75);
  float iris=(1.0-smoothstep(.015,.0205,distance(vMapUv,vec2(.2625,.9325))))*avatarEyesEnabled;
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarEyes*clamp(${LUMA}/.09,.1,2.4),iris);
  diffuseColor.rgb*=mix(vec3(1.0),mix(avatarSkinRatio,sqrt(avatarSkinRatio),region.b),region.r);
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarHair*shade,region.g);
  personSkin=region.r;personHair=region.g;
  if(gownSleeve>0){
   float blend=(1.-smoothstep(.68,.726,neckHeight))*personSkin;
   diffuseColor.rgb=mix(diffuseColor.rgb,gownSkin*.9,blend*.86);
  }
 `,
 strands:`
  float shade=pow(clamp(${LUMA}/avatarStrandMean,.08,2.6),.75);
  if(avatarTail<.5&&${cardCut})discard; // keep the eyelashes
  diffuseColor.rgb=avatarHair*shade;personHair=1.0;
 `,
 body:`
  vec3 region=texture2D(avatarMask,vMapUv).rgb;
  float luma=${LUMA},pantsRegion=step(.5,region.r)*step(.5,region.g),shirtRegion=region.r*(1.0-pantsRegion);
  vec3 clothShade=clamp(luma/avatarClothMean,.15,2.0);
  float stripes=mix(1.0,.58,step(.5,fract(vMapUv.y*32.0))*avatarTopPattern);
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarShirt*clothShade.x*stripes,shirtRegion);
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarPants*clothShade.y,pantsRegion*avatarPantsEnabled);
  diffuseColor.rgb=mix(diffuseColor.rgb,avatarShoes*clothShade.z,region.g*(1.0-pantsRegion));
  diffuseColor.rgb*=mix(vec3(1.0),avatarSkinRatio,region.b);personSkin=region.b;
 `
};
// Townspeople have no map, so skin is told apart by its hue and dark matt areas of the head are hair.
const GUESS={
 head:`{float warm=diffuseColor.r/max(diffuseColor.g,.002),cool=diffuseColor.g/max(diffuseColor.b,.002);
  personSkin=smoothstep(1.3,1.6,warm)*(1.0-smoothstep(3.6,4.6,warm))*smoothstep(1.05,1.25,cool)*smoothstep(.03,.09,diffuseColor.r)*step(vMapUv.y,.8);
  personHair=(1.0-personSkin)*(1.0-smoothstep(.03,.09,${LUMA}))*step(vMapUv.y,.5);}`,
 strands:'personHair=1.0;',
 body:`{float warm=diffuseColor.r/max(diffuseColor.g,.002),cool=diffuseColor.g/max(diffuseColor.b,.002);
  personSkin=smoothstep(1.4,1.7,warm)*(1.0-smoothstep(3.2,4.0,warm))*smoothstep(1.15,1.35,cool)*(1.0-smoothstep(1.9,2.3,cool))*smoothstep(.12,.25,diffuseColor.r);}`
};
const EYES=`personEye=step(.8,vMapUv.y)*(1.0-smoothstep(.078,.084,distance(vMapUv,vec2(.2625,.9325))));`;
// New look lighting. Skin lets light through, so its shadow edge is soft and red; eyes are wet;
// hair shines in a band across the strands instead of in a spot.
const ROUGHNESS=`
 if(personReal>.5){
  float pore=fract(sin(dot(floor(vMapUv*1400.0),vec2(12.9898,78.233)))*43758.5453)-.5;
  pore*=1.0-smoothstep(.0004,.0012,fwidth(vMapUv.x));
  roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor*.86+pore*.16,.3,.9),personSkin);
  roughnessFactor=mix(roughnessFactor,.62,personHair);
  roughnessFactor=mix(roughnessFactor,.07,personEye);
 }
`;
// Without this the whole sky mirrors off hair and deeper skin and turns both grey.
const LESS_SKY=`
 if(personReal>.5){float keep=mix(1.0,.62,personSkin)*mix(1.0,.16,personHair);material.specularColor*=keep;material.specularColorBlended*=keep;material.specularF90*=keep;}
`;
// Eye UVs in this family of scans are shared by both eyes. Give the
// iris a recessed rim, radial fibres and a moist corneal reflection.
const IRIS=`
 if(personReal>.5&&personEye>0.){
  vec2 eyeUV=(vMapUv-vec2(.2625,.9325))/.0175;
  float r=length(eyeUV);
  float ray=atan(eyeUV.y,eyeUV.x+.00001);
  float fibre=sin(43.*ray+3.*r)*cos(27.*ray-2.*r);
  float detail=1.-smoothstep(.12,.41,fwidth(r));
  float iris=1.-smoothstep(.89,1.14,r);
  float pupil=1.-smoothstep(.34,.49,r);
  float rim=smoothstep(.72,.96,r)*iris;
  diffuseColor.rgb*=1.+iris*(.24+.18*detail*fibre)-.59*pupil-.55*rim;
  diffuseColor.rgb*=1.+.30*smoothstep(1.,1.32,r);
  #if NUM_DIR_LIGHTS > 0
   // A small catchlight from the luminous opening in front of the face.
   for(int i=0;i<NUM_DIR_LIGHTS;i++){
    vec3 L=directionalLights[i].direction;
    float glint=length(eyeUV-vec2(.48,-.48)*L.xy);
    float source=1.-smoothstep(.06,.20+.16*fwidth(r),glint);
    diffuseColor.rgb+=source*detail*directionalLights[i].color*max(0.,L.z)*.53;
   }
  #endif
 }`;
const EYE_NORMAL='if(personReal>.5)normal=normalize(mix(normal,nonPerturbedNormal,personEye));';
const EYE_SHADE=`if(personReal>.5&&personEye>0.0){float d=distance(vMapUv,vec2(.2625,.9325));diffuseColor.rgb*=mix(1.0,mix(.86,.5,smoothstep(.03,.075,d))*(1.0-.45*smoothstep(.0125,.018,d)*(1.0-smoothstep(.018,.023,d))),personEye);}`;
export function lightPeople(chunk){
 const edit=(from,to)=>{if(!chunk.includes(from))throw new Error('Three.js light code changed: '+from);chunk=chunk.replace(from,to);};
 edit('vec3 irradiance = dotNL * directLight.color;',`vec3 irradiance = dotNL * directLight.color;
	vec3 personSpecular=irradiance;
	if(personReal>.5&&personSkin>.01){
		float facing=dot(geometryNormal,directLight.direction);
		vec3 wrap=vec3(.34,.11,.05),soft=clamp((vec3(facing)+wrap)/(1.0+wrap),0.0,1.0);
		irradiance=mix(irradiance,soft*soft*(1.35-.35*soft)*directLight.color,personSkin);
	}`);
 edit('reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',`reflectedLight.directSpecular += personSpecular * specularBRDF * material.multiScatteringCompensation * (1.0-personReal*personHair*.7);
	if(personReal>.5&&personEye>.01){
        vec3 H=normalize(directLight.direction+geometryViewDir);
        float reflection=pow(clamp(dot(geometryNormal,H),0.,1.),110.);
        reflectedLight.directSpecular+=directLight.color*personEye*reflection*.44;
    }
    if(personReal>.5&&personHair>.01){
		vec3 down=normalize((viewMatrix*vec4(0.0,-1.0,0.0,0.0)).xyz);
		#ifdef SCALP_HAIR
         if(dot(fiber,fiber)>.01)down=normalize(fiber);
        #endif
        vec3 strand=normalize(down-geometryNormal*dot(down,geometryNormal)+vec3(1e-4));
		vec3 halfway=normalize(directLight.direction+geometryViewDir);
		float a=dot(normalize(strand+geometryNormal*(.10+personStrand)),halfway),b=dot(normalize(strand-geometryNormal*(.12-personStrand)),halfway);
		reflectedLight.directSpecular+=personSpecular*personHair*(.028*pow(max(0.0,1.0-a*a),70.0)+material.diffuseColor*.42*pow(max(0.0,1.0-b*b),22.0));
	}`);
 return chunk;
}
let litChunk;
export function addPersonShading(shader,part,real,tint=''){
 shader.uniforms.personReal=real||{value:0};
 let f=shader.fragmentShader;
 f='uniform float personReal;\nfloat personSkin=0.0,personHair=0.0,personEye=0.0,personStrand=0.0;\n'+f;
 const eyes=part==='head'&&real?EYES:'';
 f=f.replace('#include <map_fragment>','#include <map_fragment>\n'+tint+(real?(tint?'':GUESS[part]||'')+eyes+`personStrand=clamp(${LUMA}*1.6,0.0,.3)-.1;`+(eyes?EYE_SHADE+IRIS:''):''));
 if(real)f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+ROUGHNESS).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(eyes?EYE_NORMAL:'')).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+LESS_SKY).replace('#include <lights_physical_pars_fragment>',litChunk??=lightPeople(THREE.ShaderChunk.lights_physical_pars_fragment));
 shader.fragmentShader=f;
}
export function makeAvatarMaterial(original,part,uniforms,mask,real=null){
 const tailored=part==='body'&&uniforms.clothMotion;
 const material=original.clone();material.roughness=original.roughnessMap?1:part==='head'?.7:.9;material.metalness=0;
 material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms,{avatarMask:{value:mask}});addPersonShading(shader,part,real,TINT[part]);shader.fragmentShader=PARS+shader.fragmentShader;if(tailored)tailorShader(shader,tailored);
  if(part==='body')gownSleeves(shader);
  if(part==='head'){
   shader.vertexShader='varying float neckHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nneckHeight=position.z;');
   shader.fragmentShader='uniform int gownSleeve; uniform vec3 gownSkin; varying float neckHeight;\n'+shader.fragmentShader;
  }
 };
 material.customProgramCacheKey=()=>'maple-avatar-'+part+(real?'-real':'')+(tailored?'-tailored':'');return material;
}
export function makeCrowdMaterial(original,part,real=null){
 const material=original.clone();material.metalness=0;material.roughness=original.roughnessMap?1:.85;
 if(real){material.onBeforeCompile=shader=>addPersonShading(shader,part,real);material.customProgramCacheKey=()=>'maple-person-'+part;}
 return material;
}
// Hair built from geometry (curls, bun) shares the strand shine.
export function makeHairMaterial(real=null){
 const material=new THREE.MeshStandardMaterial({color:0x483c35,roughness:.72,metalness:0,vertexColors:true});
 material.userData.sway={value:new THREE.Vector3()};
 if(real){
  material.defines={...material.defines,SCALP_HAIR:1};
  material.onBeforeCompile=shader=>{
   shader.uniforms.personReal=real;
   shader.uniforms.sway=material.userData.sway;
   shader.vertexShader='attribute vec4 hairFlow; attribute vec2 hairGrain; varying vec2 strandUV; varying vec3 fiber; uniform vec3 sway;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    strandUV=hairGrain;fiber=mat3(modelViewMatrix)*hairFlow.xyz;
    transformed+=sway*hairFlow.w*(.91+.09*sin(position.x*88.));`);
   const f='varying vec2 strandUV; varying vec3 fiber; uniform float personReal; float personSkin=0., personHair=1., personStrand=0., personEye=0.;\n'+shader.fragmentShader;
   shader.fragmentShader=f.replace('#include <color_fragment>',`#include <color_fragment>
    float strandAngle=atan(strandUV.y,strandUV.x+.00001);
    float textureWeight=1.-smoothstep(.25,1.3,fwidth(strandAngle));
    diffuseColor.rgb*=.88+textureWeight*(.18*sin(13.*strandAngle)+.09*sin(26.*strandAngle));`)
    .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n'+LESS_SKY)
    .replace('#include <lights_physical_pars_fragment>',litChunk??=lightPeople(THREE.ShaderChunk.lights_physical_pars_fragment));
  };
  material.customProgramCacheKey=()=>'maple-hair-real';
 }
 return material;
}
