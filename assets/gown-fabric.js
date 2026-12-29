import * as THREE from 'three';

// Embroidery is evaluated on the cut panels, so stitches stay on the fabric
// when the skirt moves. The two coordinates run around and down the panel.
const detail=/* glsl */`
varying float foldLight; varying vec2 stitch;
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
// A double scalloped edge with leaf pairs that taper into each point.
// The thread widths include a screen-space filter for the city camera.
float laceEdge(vec2 uv,float repeats){
 float x=fract(uv.x*repeats)-.5;
 float y=(1.-uv.y)*8.;
 float arch=.49-.38*cos(x*6.2832);
 float rail=threadLine(y-arch,.024)+.64*threadLine(y-arch-.086,.015);
 vec2 q=vec2(abs(x)-.117,y-arch-.13);
 float petal=length(vec2((q.x+.19*q.y)*24.,q.y*6.5));
 float stud=length(vec2(x*17.,(y-arch-.25)*8.));
 return min(1.,rail+.7*threadLine(petal-1.,.21)+.92*(1.-smoothstep(.38,.67,stud)));
}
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
 vec3 keyHalf=normalize(eye+vec3(-.74,.48,.32));
 vec3 rimHalf=normalize(eye+vec3(.68,.34,-.27));
 float keyLobe=clamp(dot(normal,keyHalf),0.,1.);
 float rimLobe=clamp(dot(normal,rimHalf),0.,1.);
 float satin=pow(keyLobe,19.)+.66*pow(rimLobe,31.);
 float weave=sequin(uvG*vec2(1250.,860.));
 vec2 cell=uvG*vec2(170.,106.);
 float bead=sequin(cell);
 float glint=smoothstep(.83,.999,bead)*facets(cell)*(.38+3.5*satin+grazing);
 float edge=threadLine(v-.979,.0032)+.62*threadLine(v-.989,.0017);
 float light=clamp(dot(outgoingLight,vec3(.44,.67,.3))*3.+.09,.13,1.);
 outgoingLight*=.95+.1*weave;
 #if defined(ICE)
  #ifdef GOWN_SKIRT
   float coverage=1.-smoothstep(.07,.75,v+.14*sin(u*69.)+.079*cos(u*145.));
   float frost=vine(vec2(u+.007*sin(v*19.),v*.51));
   outgoingLight*=vec3(.64,.86,1.07);
   outgoingLight+=coverage*(frost*.62+.67*glint)+glint*.16;
   outgoingLight+=vec3(.59,.78,1.)*laceEdge(uvG,28.)*.74;
  #elif defined(GOWN_VEIL)
   float lace=laceEdge(uvG,28.);
   diffuseColor.a*=.53+1.7*lace+min(glint,1.);
   outgoingLight+=.92*lace+glint;
  #else
   outgoingLight+=.46*vine(vec2(u,v*.38))+.76*glint;
  #endif
  outgoingLight+=vec3(.22,.29,.36)*(grazing*grazing+.69*satin);
 #elif defined(RUBY)
  #if defined(GOWN_FLOUNCE) || defined(GOWN_RUFFLE)
   // The underside of each curl is shaded by the tier above it.
   outgoingLight*=.38+.73*smoothstep(.08,.95,v);
   outgoingLight+=vec3(.44,.029,.04)*(.31*threadLine(v-.979,.011)+.22*satin);
  #else
   float leaf=vine(vec2(u,v*.63));
   outgoingLight+=vec3(.41,.022,.036)*(leaf*.36+glint*.89);
   #ifdef GOWN_SKIRT
    outgoingLight*=1.-.52*smoothstep(.32,.46,v);
   #endif
  #endif
  outgoingLight+=vec3(.24,.014,.027)*(grazing*grazing+.22*satin);
 #elif defined(GOLDEN)
  #ifdef GOWN_CAPE
   float border=threadLine(min(u,1.-u)-.018,.006)+threadLine(v-.985,.005);
   diffuseColor.a*=.71+border;
   outgoingLight+=vec3(.9,.63,.19)*(.69*border+.27*glint);
  #else
   float flute=cos(578.05*u+1.6*sin(v*4.2+u*25.133));
   outgoingLight*=.91+.09*flute;
   outgoingLight+=vec3(.96,.71,.33)*(.62*satin+.69*glint+.23*grazing*grazing);
   #ifdef GOWN_SKIRT
    float chevron=abs(fract(26.*u)-.5)*.103;
    outgoingLight+=vec3(.72,.56,.29)*(edge+threadLine(v+chevron-.964,.0026));
   #endif
  #endif
 #elif defined(ONYX)
  #ifdef GOWN_BODICE
   float ray=fract((u-.5)*(98.-46.*v));
   outgoingLight+=vec3(.84,.87,1.)*(.057+glint)*threadLine(ray-.5,.078)+.31*glint;
  #elif defined(GOWN_SKIRT)
   outgoingLight*=.56;
   outgoingLight+=vec3(.032,.026,.041)*grazing;
  #else
   outgoingLight+=vec3(.13,.12,.16)*(.87*satin+.43*grazing*grazing);
   #ifdef GOWN_DRAPE
    float piping=threadLine(u-.008,.0022)+.6*threadLine(u-.016,.0013);
    outgoingLight+=vec3(.29,.27,.37)*(piping+.27*edge);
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
  outgoingLight+=vec3(.19,.089,.32)*(.57*satin+.49*grazing*grazing);
 #else
  outgoingLight+=vec3(.036,.339,.192)*(.61*satin+.32*grazing*grazing);
  #ifdef GOWN_SKIRT
   outgoingLight+=vec3(.14,.4,.25)*(.48*edge+.25*laceEdge(uvG,22.));
  #endif
 #endif
 #ifdef GOWN_BODICE
  float seam=threadLine(abs(u-.5)-.097,.0018);
  outgoingLight*=1.-.23*seam;
 #endif
 #ifdef GOWN_SKIRT
  outgoingLight*=.65+.35*smoothstep(.0,.077,v);
  outgoingLight*=1.-.28*smoothstep(.964,1.,v);
 #endif
 outgoingLight*=foldLight*(.72+.28*light);
`;

export function gownFabric(item,part='skirt',color=item.color,opacity=1){
 const roughness={emerald:.32,ruby:.71,ice:.64,gold:.37,amethyst:.58,black:.4};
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
  shader.vertexShader='attribute float crevice; varying float foldLight; varying vec2 stitch;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstitch=uv; foldLight=crevice;');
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
   // Bias-cut net with a pearl at the intersections and a satin cuff.
   float grain=(gownRest.z+gownRest.y*.48)*93.;
   vec2 net=sin(vec2(gownRest.x*117.+grain,gownRest.x*117.-grain));
   float thread=1.-smoothstep(.07,.25,min(abs(net.x),abs(net.y)));
   float pearl=1.-smoothstep(.05,.41,length(net));
   float cuff=smoothstep(.543,.548,arm)*(1.-smoothstep(.56,.565,arm));
   float mesh=1.-smoothstep(.561,.577,arm);
   skin=mix(skin,vec3(.26,.53,.87)+.17*thread+.76*pearl+.34*cuff,mesh*.74);
  }
  diffuseColor.rgb=skin;
  personSkin=gownSleeve==2?1.-glove:1.;
 }
 #include <roughnessmap_fragment>
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 if(gownSleeve>0 && gownRest.z>.21)normal=nonPerturbedNormal;`);
}
