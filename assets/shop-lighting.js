// Soft light from the display strips and tracks. Work in metres so a pool
// of light falls continuously across the cabinet, stock and adjacent floor.
// No shadow maps, extra light objects or per-frame texture updates.
const surface=/* glsl */`
uniform float shopDay;
float fleck(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float mottling(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fleck(a),fleck(a+vec2(1,0)),f.x),mix(fleck(a+vec2(0,1)),fleck(a+1.),f.x),f.y);
}
`;

const galleryLight=/* glsl */`
 vec3 shopP = vShowroom;
 float wallX = abs(shopP.x - 42.);
 float wallZ = shopP.z - 20.3;
 float side = smoothstep(4.7,6.5,wallX);
 float rear = 1. - smoothstep(.1,1.9,wallZ);
 float bay = abs(mod(shopP.z-21.95,5.5)-2.75);
 float wash = 1.-smoothstep(.05,2.5,bay);
 float shelf = fract((shopP.y-.61)/.755);
 float led = smoothstep(.0,.9,shelf) * (1.-smoothstep(.88,1.,shelf));
 float cabinet = 1.-smoothstep(1.95,2.22,abs(abs(shopP.z-30.2)-5.5));
 float onShelf = side * smoothstep(.25,.6,shopP.y) * (1.-smoothstep(3.5,3.8,shopP.y));
 float backLight = rear * (.5+.5*cos((shopP.x-37.2)*1.63));
 float trim = 1.-smoothstep(.0,.44,abs(shopP.y-4.08));
 float down = 1.-smoothstep(2.6,4.2,shopP.y);
 vec2 toTable = vec2(wallX-2.45, abs(shopP.z-31.95)-3.25) * vec2(1.,.72);
 float spot = 1.-smoothstep(.1,1.56,length(toTable));
 float runway = (1.-smoothstep(.2,1.75,wallX)) * (.5+.5*cos((shopP.z-26.)*.698));
 vec3 honey = vec3(1.,.76,.46);
 float glow = onShelf * (.48*wash+.62*led*cabinet) + backLight*.76
            + (side+.3*rear)*trim*1.6 + down*(.56*spot+.46*runway);
 float falloff = .76 - .29*max(side,rear) - .17*(1.-smoothstep(.2,1.,shopP.y));
 outgoingLight *= falloff + honey*glow;
 outgoingLight += (diffuseColor.rgb+.018)*honey*glow*.34;

 // Project the entrance mullions along the same oblique daylight vector
 // on the floor, merchandise and walls. Fade the shafts during rain/dusk.
 vec2 windowP=shopP.xz+vec2(.48,1.52)*shopP.y;
 float reach=smoothstep(29.,37.4,windowP.y);
 float across=windowP.x+.36*(40.-windowP.y);
 float sash=abs(mod(across-42.+1.38,2.76)-1.38);
 float edge=smoothstep(.047,.196,sash)*(1.-smoothstep(6.52,6.89,abs(across-42.)));
 float leaves=mottling(windowP*2.27)*.61+mottling(windowP*5.43)*.39;
 float sun=reach*shopDay*edge*(.13+.87*smoothstep(.29,.68,leaves));
 outgoingLight*=.86+vec3(1.25,.97,.65)*sun;
 outgoingLight+=vec3(.043,.03,.019)*sun;

 // The light pools are aligned with the two opal sconces.
 float lampZ=abs(abs(shopP.z-31.51)-1.088);
 vec3 toLamp=vec3(shopP.x-48.377,max(0.,abs(shopP.y-1.797)-.33),lampZ);
 float bounce=1./(1.+dot(toLamp,toLamp)*10.);
 outgoingLight+=vec3(1.,.65,.33)*bounce*(.133+1.74*diffuseColor.rgb);
 vec2 textile=vec2(shopP.x+.67*shopP.z,shopP.y+.83*shopP.z);
 float nap=fleck(floor(740.*textile))-.5;
 float scale=length(fwidth(shopP));
 float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 #ifdef SHOP_METAL
  float reflection=sin(15.*normal.x+5.*normal.y+shopP.y*6.+shopP.x);
  outgoingLight+=vec3(.34,.24,.128)*(.21+.79*pow(abs(reflection),6.)+grazing*grazing);
 #elif defined(SHOP_FABRIC)
  float rib=cos(920.*textile.x+1.1*sin(1220.*textile.y));
  float twill=sin(1210.*textile.y+720.*textile.x);
  float weave=(.13*rib+.092*twill)*(1.-smoothstep(.001,.006,scale));
  outgoingLight*=1.+weave+nap*.24*(1.-smoothstep(.003,.021,scale));
  outgoingLight+=grazing*grazing*vec3(.063,.05,.037);
 #else
  vec2 grain=vec2(shopP.x+shopP.z,shopP.y);
  float wood=mottling(grain*vec2(81.,2.)+mottling(grain*3.)*2.);
  float rug=1.-smoothstep(.232,.238,shopP.y);
  outgoingLight*=1.+(.17*(wood-.5)+.063*nap)*(1.-rug)+rug*(.21*nap+.14*(leaves-.5));
 #endif
 // Roll off the hottest highlights on pale leather and travertine.
 float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
 outgoingLight/=1.+.78*max(peak-.68,0.);
`;

// The dressing room moves with the preview camera. Its lamps and floor
// shading are local to that set and never tint the avatar materials.
const dressingLight=/* glsl */`
 vec3 shopP=vShowroom;
 float horizontal=abs(abs(shopP.x)-1.02);
 float wall=smoothstep(.012,.09,shopP.y);
 float bulbs=clamp(round((shopP.y-.76)/.36),0.,2.);
 float dy=shopP.y-(.76+.36*bulbs);
 float glow=1./(1.+dot(vec2(horizontal,dy),vec2(horizontal,dy))*28.);
 float halo=1.-smoothstep(.13,1.28,length((shopP.xy-vec2(0.,1.1))*vec2(1.,.77)));
 float foot=smoothstep(.035,.32,shopP.y);
 float velvet=smoothstep(1.13,1.23,abs(shopP.x));
 float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
 vec2 surface=mix(shopP.xz,shopP.xy,wall);
 float grain=fleck(floor(surface*542.))-.5;
 float light=mix(.53+.74*halo,.48+1.2*grazing*grazing,velvet);
 outgoingLight*=mix(1.,(.66+.34*foot)*light,wall);
 outgoingLight+=wall*glow*vec3(.48,.27,.097)*(1.-velvet);
 outgoingLight*=1.+grain*mix(.14,.06,wall);
 if(shopP.y<-.009){
  // Staggered quarter-sawn boards, with grain along the long edge.
  vec2 wood=mat2(.707,-.707,.707,.707)*shopP.xz;
  wood*=vec2(8.,1.45);
  wood.y+=.5*mod(floor(wood.x),2.);
  float tint=fleck(floor(wood));
  vec2 ends=min(fract(wood),1.-fract(wood));
  float seam=smoothstep(.0,.018,min(ends.x,ends.y*5.5));
  float vein=mottling(wood*vec2(12.,1.4)+mottling(wood*2.1));
  outgoingLight*= (.47+.31*tint+.23*vein)*(.47+.53*seam);
  outgoingLight+=vec3(.074,.044,.019)*exp(-horizontal*horizontal*16.);
 }else if(shopP.y<.009){
  float radius=length(shopP.xz);
  float rim=smoothstep(.87,.876,radius)*(1.-smoothstep(.961,.965,radius));
  float braid=sin(116.*atan(shopP.x,shopP.z)+114.*radius);
  outgoingLight*=1.04-.39*radius*radius+rim*(.1*braid-.08);
 }
`;

export function lightDisplay(material,local=false,daylight={value:1},finish=''){
 if(finish)material.defines={...material.defines,['SHOP_'+finish]:1};
 material.customProgramCacheKey=()=>local?'dressing-light':'gallery-light';
 material.onBeforeCompile=shader=>{
  const varying='varying vec3 vShowroom;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvShowroom = '+(local?'position':'(modelMatrix * vec4(position,1.)).xyz')+';');
  if(!local)shader.uniforms.shopDay=daylight;
  shader.fragmentShader=varying+surface+shader.fragmentShader.replace('#include <opaque_fragment>',
   (local?dressingLight:galleryLight)+'\n#include <opaque_fragment>');
 };
}
