import * as THREE from 'three';

// Embroidery is evaluated on the cut panels, so stitches stay on the fabric
// when the skirt moves. The two coordinates run around and down the panel.
const detail=/* glsl */`
varying vec2 stitch;
float threadLine(float d,float w){
 float edge=max(.00025,fwidth(d)*.64);
 return 1.-smoothstep(w-edge,w+edge,abs(d));
}
float sequin(vec2 p){
 vec2 cell=floor(p);
 return fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
}
float vine(vec2 uv){
 vec2 repeatUV=uv*vec2(16.,4.);
 float x=fract(repeatUV.x)-.5,y=repeatUV.y;
 x+=.117*sin(y*4.71+floor(repeatUV.x)*2.24);
 float stem=threadLine(x,.009);
 float direction=mod(floor(y*8.),2.)*2.-1.;
 float t=fract(y*8.)-.5;
 float leafX=direction*x-.098-.15*t;
 float leaf=length(vec2(leafX*16.,t*2.15));
 float rib=threadLine(leafX,.006)*(1.-step(.5,abs(t)));
 float crystal=length(vec2(x,t*.5));
 return max(stem,max(1.-smoothstep(.019,.046,crystal),max(rib,max(.42*(1.-smoothstep(.7,1.,leaf)),threadLine(leaf-1.,.086)))));
}
`;
const finish=/* glsl */`
 vec2 uvG=stitch;
 float u=uvG.x,v=uvG.y;
 vec3 eye=normalize(vViewPosition);
 float grazing=1.-clamp(dot(normal,eye),0.,1.);
 float satin=pow(clamp(dot(normal,normalize(eye+vec3(-.74,.48,.12))),0.,1.),16.);
 float weave=sequin(uvG*vec2(1400.,840.));
 float bead=sequin(uvG*vec2(285.,170.));
 float glint=smoothstep(.84,.997,bead)*(.21+1.65*satin+.48*grazing);

 outgoingLight*=.96+.08*weave;
 #if defined(ICE) || defined(RUBY)
  float leaf=vine(uvG);
  #ifdef ICE
   float coverage=1.-smoothstep(.31,.99,v+.17*sin(u*85.));
   #ifdef BODICE
    coverage=1.;
   #endif
   outgoingLight+=coverage*leaf*(vec3(.48,.51,.58)+glint)+glint*.14;
   outgoingLight+=vec3(.19,.23,.27)*grazing;
  #else
   outgoingLight+=vec3(.38,.009,.024)*leaf*(.39+glint);
   outgoingLight+=vec3(.23,.016,.035)*(grazing*grazing+.09*satin);
  #endif
 #elif defined(GOLDEN)
  float line=abs(u-.5);
  float flute=sin(625.*line*(1.+.22*v)+7.*sin(v*3.4+u*4.));
  outgoingLight*=.88+.12*flute;
  outgoingLight+=vec3(.76,.52,.24)*(.43*satin+glint*.48+.17*grazing);
 #elif defined(ONYX)
  outgoingLight+=vec3(.055,.052,.067)*(satin+.52*grazing*grazing);
  #ifdef BODICE
   float ray=fract((u-.5)*(98.-46.*v));
   outgoingLight+=vec3(.84,.87,1.)*(.045+glint)*threadLine(ray-.5,.079);
  #endif
 #elif defined(ORCHID)
  outgoingLight+=vec3(.16,.092,.28)*(.29*satin+.5*grazing*grazing);
 #else
  outgoingLight+=vec3(.046,.238,.129)*(.61*satin+.28*grazing*grazing);
 #endif
 #ifdef BODICE
  float seam=threadLine(abs(u-.5)-.097,.0018);
  outgoingLight*=1.-.22*seam;
 #endif
`;

export function gownFabric(item,part='skirt',color=item.color,opacity=1){
 const roughness={emerald:.32,ruby:.71,ice:.64,gold:.37,amethyst:.58,black:.4};
 const material=new THREE.MeshStandardMaterial({
  color,roughness:roughness[item.gown],metalness:item.gown==='gold'?.31:.06,
  side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1
 });
 const style={emerald:'JADE',ruby:'RUBY',ice:'ICE',gold:'GOLDEN',amethyst:'ORCHID',black:'ONYX'}[item.gown];
 material.defines={...material.defines,[style]:1};
 if(part==='bodice')material.defines.BODICE=1;
 material.customProgramCacheKey=()=>'gown-weave';
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 stitch;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstitch=uv;');
  shader.fragmentShader=detail+shader.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
 };
 return material;
}

// The scanned body has a shirt and undersleeves on the same mesh as the
// hands. Keep the rig and skin tone, tailoring the visible yoke and arms
// independently from the skirt. The neckline itself is modeled in 3D.
export function gownSleeves(shader){
 shader.vertexShader='varying vec3 gownRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngownRest=position;');
 shader.fragmentShader='uniform int gownSleeve; uniform vec3 gownSkin; varying vec3 gownRest;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',/* glsl */`
 if(gownSleeve>0 && (gownRest.z>.21 || abs(gownRest.x)>.48)){
  float arm=abs(gownRest.x);
  float glove=smoothstep(.327,.336,arm);
  vec3 skin=gownSkin*(.93+.07*cos(gownRest.x*32.));
  if(gownSleeve==2){
   skin=mix(skin,vec3(.009,.007,.012),glove);
  }else if(gownSleeve==3){
   float vein=gownRest.x*119.+sin(gownRest.z*94.)*1.3;
   float lace=max(sin(vein),cos(vein*1.4+abs(sin(gownRest.y*59.))*5.));
   float mesh=1.-smoothstep(.575,.6,arm);
   skin=mix(skin,vec3(.38,.62,.92)+vec3(.49)*smoothstep(.86,.99,lace),mesh*.69);
  }
  diffuseColor.rgb=skin;
  personSkin=gownSleeve==2?1.-glove:1.;
 }
 #include <roughnessmap_fragment>
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 if(gownSleeve>0 && gownRest.z>.21)normal=nonPerturbedNormal;`);
}
