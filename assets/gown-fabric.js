import * as THREE from 'three';

// Embroidery is evaluated on the cut panels, so stitches stay on the fabric
// when the skirt moves. The two coordinates run around and down the panel.
const detail=/* glsl */`
varying float foldLight; varying vec2 stitch; varying vec3 warpAxis;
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
// Crystal glints are filtered according to the projected stitch width.
float facets(vec2 uv){
 vec2 p=fract(uv)-.5;
 return 1.-smoothstep(.09,.27+min(.2,fwidth(uv.x)*.17),length(p));
}
`;
const finish=/* glsl */`
 vec2 uvG=stitch;
 float u=uvG.x,v=uvG.y;
 vec3 eye=normalize(vViewPosition);
 float grazing=1.-clamp(dot(normal,eye),0.,1.);
 // Project the lengthwise yarn onto the smooth surface. The streak is
 // wider along the yarn than across it and follows individual folds.
 vec3 warp=warpAxis-normal*dot(warpAxis,normal);
 warp*=inversesqrt(max(dot(warp,warp),1.e-18));
 float satin=0.;
 #if NUM_DIR_LIGHTS > 0
  for(int i=0;i<NUM_DIR_LIGHTS;i++){
   vec3 L=directionalLights[i].direction;
   vec3 H=normalize(eye+L);
   float n=clamp(dot(normal,H),0.,1.);
   float w=dot(warp,H);
   float lobe=exp(-max(0.,26.*(1.-n*n)-21.*w*w));
   float power=dot(directionalLights[i].color,vec3(.27,.65,.08));
   satin+=lobe*smoothstep(-.05,.4,dot(normal,L))*min(power*.43,1.);
  }
 #endif
 vec2 yarn=uvG*vec2(1450.,960.);
 float weave=mix(sequin(yarn),.5,smoothstep(.65,2.8,length(fwidth(yarn))));
 float grain=sin(6.283*yarn.x)*(1.-smoothstep(.19,.56,fwidth(yarn.x)));
 vec2 cell=uvG*vec2(170.,106.);
 float bead=sequin(cell);
 float glint=smoothstep(.83,.999,bead)*facets(cell)*(.38+3.5*satin+grazing);
 float edge=threadLine(v-.979,.0032)+.62*threadLine(v-.989,.0017);
 float light=clamp(dot(outgoingLight,vec3(.44,.67,.3))*3.+.09,.13,1.);
 outgoingLight*=.941+.118*weave+.038*grain;
 #if defined(RUBY) || (defined(ONYX) && defined(GOWN_SKIRT))
  // Short velvet pile brightens along the edge and darkens against
  // its nap. It scatters a broader highlight than the satin bindings.
  outgoingLight*=.78+.18*abs(dot(eye,warp))+.34*grazing*grazing;
 #endif
 #if defined(ICE)
  #ifdef GOWN_SKIRT
   float coverage=1.-smoothstep(.07,.75,v+.14*sin(u*69.)+.079*cos(u*145.));
   float frost=vine(vec2(u+.007*sin(v*19.),v*.51));
   frost+=.58*vine(vec2(1.5*u+.008*sin(v*14.+u*37.),v*.79));
   outgoingLight*=vec3(.74,.86,.97);
   outgoingLight+=coverage*(frost*.62+.67*glint)+glint*.16;
   outgoingLight+=vec3(.38,.54,.7)*.16*edge;
  #elif defined(GOWN_VEIL)
   float lace=vine(uvG*vec2(1.5,.73))*(1.-smoothstep(.1,.74,v));
   float hem=threadLine(v-.986,.003)+.67*threadLine(v-.973+.005*sin(u*113.097),.0018);
   diffuseColor.a*=.96+1.31*lace+min(glint,1.)+.68*hem;
   outgoingLight+=vec3(.42,.56,.77)*hem;
   outgoingLight+=.92*lace+glint;
  #else
   outgoingLight+=.46*vine(vec2(u,v*.38))+.76*glint;
  #endif
  outgoingLight+=vec3(.22,.29,.36)*(grazing*grazing+.69*satin);
 #elif defined(RUBY)
  #if defined(GOWN_FLOUNCE) || defined(GOWN_RUFFLE)
   // The underside of each curl is shaded by the tier above it.
   outgoingLight*=.38+.73*smoothstep(.08,.95,v);
   outgoingLight+=vec3(.23,.013,.025)*(.25*threadLine(v-.979,.011)+.22*satin);
  #else
   float leaf=vine(vec2(u+.011*sin(17.*v+25.13*u),v*.63));
   leaf+=.45*vine(vec2(u*1.5-.012*cos(16.*v),v*.71));
   outgoingLight+=vec3(.32,.011,.017)*(leaf*.34+glint*.45);
   #ifdef GOWN_SKIRT
    outgoingLight*=1.-.52*smoothstep(.32,.46,v);
   #endif
  #endif
  outgoingLight+=vec3(.145,.007,.016)*(grazing*grazing+.12*satin);
 #elif defined(GOLDEN)
  #ifdef GOWN_CAPE
   float border=threadLine(min(u,1.-u)-.018,.006)+threadLine(v-.985,.005);
   diffuseColor.a*=1.05+.25*border;
   outgoingLight+=vec3(.9,.63,.19)*(.14*border+.14*glint+.48*satin+.21+.13*grazing);
  #else
   float fold=578.05*u+1.6*sin(v*4.2+u*25.133);
   #ifdef GOWN_SKIRT
    fold+=sin(6.283*u)*44.*pow(1.-v,3.);
   #endif
   #ifdef GOWN_DRAPE
    fold=246.*v-127.*u+33.*u*u;
   #endif
   float flute=cos(fold);
   outgoingLight*=.91+.09*flute;
   outgoingLight+=vec3(.96,.71,.33)*(.44*satin+.29*glint+.19*grazing*grazing);

  #endif
 #elif defined(ONYX)
  #ifdef GOWN_BODICE
   float ray=fract((u-.5)*(103.-68.*v));
   outgoingLight+=vec3(.84,.87,1.)*(.038+glint)*threadLine(ray-.5,.064)+.41*glint;
  #elif defined(GOWN_SKIRT)
   outgoingLight*=.56;
   outgoingLight+=vec3(.032,.026,.041)*grazing;
  #else
   outgoingLight+=vec3(.072,.07,.085)*(.71*satin+.37*grazing*grazing);
   #ifdef GOWN_DRAPE
    float piping=threadLine(u-.008,.0022)+.6*threadLine(u-.016,.0013);
    outgoingLight+=vec3(.095,.083,.11)*(.48*piping+.14*edge);
   #endif
  #endif
 #elif defined(ORCHID)
  #ifdef GOWN_FLOWERS
   float veins=cos(36.*u+3.*v);
   outgoingLight*=.48+.8*v+.09*veins;
   outgoingLight+=vec3(.38,.14,.29)*pow(v,4.);
  #elif defined(GOWN_DRAPE)
   outgoingLight*=.61+.4*smoothstep(.1,.93,v);
   outgoingLight+=vec3(.37,.17,.42)*(.38*edge+.67*threadLine(u-.014,.004));
  #elif defined(GOWN_VEIL)
   diffuseColor.a*=.68+glint;
  #endif
  outgoingLight+=vec3(.19,.079,.176)*(.42*satin+.46*grazing*grazing);
 #else
  outgoingLight+=vec3(.014,.225,.111)*(.71*satin+.17*grazing*grazing);
  #ifdef GOWN_FOLD
   outgoingLight=min(outgoingLight,vec3(.036,.36,.195));
  #endif
  #ifdef GOWN_SKIRT
   outgoingLight+=vec3(.02,.121,.068)*.18*edge;
  #endif
 #endif
 #ifdef GOWN_BODICE
  float seam=threadLine(abs(u-.5)-.097,.0018);
  outgoingLight*=1.-.23*seam;
 #endif
 #ifdef GOWN_SKIRT
  outgoingLight*=.61+.39*smoothstep(.0,.093,v);
  outgoingLight*=.89+.11*smoothstep(.06,.46,v);
  outgoingLight*=1.-.28*smoothstep(.964,1.,v);
 #endif
 outgoingLight*=foldLight*(.72+.28*light);
`;

export function gownFabric(item,part='skirt',color=item.color,opacity=1){
 const roughness={emerald:.52,ruby:.93,ice:.74,gold:.48,amethyst:.78,black:.57};
 const material=new THREE.MeshStandardMaterial({
  color,roughness:item.gown==='black'&&part==='skirt'?.91:roughness[item.gown],metalness:item.gown==='gold'?.31:.06,
  side:THREE.DoubleSide,transparent:opacity<1,opacity,depthWrite:opacity===1
 });
 const style={emerald:'JADE',ruby:'RUBY',ice:'ICE',gold:'GOLDEN',amethyst:'ORCHID',black:'ONYX'}[item.gown];
 material.defines={...material.defines,[style]:1};
 material.defines['GOWN_'+part.toUpperCase()]=1;
 material.userData.woven=true;
 material.customProgramCacheKey=()=>'gown-weave';
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float crevice; varying float foldLight; varying vec2 stitch; varying vec3 warpAxis;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstitch=uv; foldLight=crevice; warpAxis=mat3(modelViewMatrix)*vec3(0.,1.,0.);');
  shader.fragmentShader=detail+shader.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
 };
 return material;
}

// The scanned body has a shirt and undersleeves on the same mesh as the
// hands. Keep the rig and skin tone, tailoring the visible yoke and arms
// independently from the skirt. The neckline itself is modeled in 3D.
export function gownSleeves(shader){
 shader.vertexShader='attribute float sleeve; varying float armLength; varying vec3 gownRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngownRest=position; armLength=sleeve;');
 shader.fragmentShader='uniform int gownSleeve; uniform vec3 gownSkin; varying float armLength; varying vec3 gownRest;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',/* glsl */`
 if(gownSleeve>0 && (gownRest.z>.21 || abs(gownRest.x)>.48)){
  float arm=abs(gownRest.x);
  float glove=max(smoothstep(-.46,-.448,armLength),step(.57,arm));
  float elbow=1.-smoothstep(.0,.28,abs(armLength));
  float ridge=gownRest.z-.611-.27*arm+.98*arm*arm;
  float collar=(exp(-ridge*ridge*4400.)-.84*exp(-pow(abs(ridge-.022)*61.,2.)))
    *smoothstep(.015,.068,arm)*(1.-smoothstep(.12,.18,arm))*(1.-smoothstep(-.046,.015,gownRest.y));
  float occlusion=1.-.15*smoothstep(.59,.68,gownRest.z)*(1.-smoothstep(.038,.12,arm));
  vec3 skin=gownSkin*(occlusion+.114*collar)*mix(vec3(1.),vec3(1.,.88,.84),elbow);
  if(arm>.58)skin=mix(skin,diffuseColor.rgb,personSkin*smoothstep(.62,.683,arm)*.62);
  if(gownSleeve==2){
   float gather=cos(88.*armLength+12.*gownRest.y)*elbow;
   skin=mix(skin,vec3(.011,.009,.016)*(1.+.24*gather),glove);
  }else if(gownSleeve==3){
   // Bias-cut net with a pearl at the intersections and a satin cuff.
   float grain=(gownRest.z+gownRest.y*.48)*93.;
   vec2 net=sin(vec2(gownRest.x*117.+grain,gownRest.x*117.-grain));
   float thread=1.-smoothstep(.07,.25,min(abs(net.x),abs(net.y)));
   float pearl=1.-smoothstep(.05,.41,length(net));
   float cuff=smoothstep(.86,.88,armLength)*(1.-smoothstep(.91,.94,armLength));
   float mesh=(1.-smoothstep(.92,.94,armLength))*(1.-smoothstep(.595,.625,arm));
   float stem=sin(37.*gownRest.y+arm*51.+sin(armLength*12.));
   float fern=(1.-smoothstep(.07,.18,abs(stem))+.73*pow(abs(cos(armLength*46.+stem*3.)),12.))
     *smoothstep(-1.,-.67,armLength)*(1.-smoothstep(.48,.79,abs(stem)));
   skin=mix(skin,vec3(.31,.49,.74)+.19*thread+.89*pearl+.39*cuff+.51*fern,mesh*.61);
  }
  diffuseColor.rgb=skin;
  personSkin=gownSleeve==2?1.-glove:1.;
 }
 #include <roughnessmap_fragment>
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 if(gownSleeve>0 && (gownRest.z>.21 || abs(gownRest.x)>.48))normal=nonPerturbedNormal;`);
}
