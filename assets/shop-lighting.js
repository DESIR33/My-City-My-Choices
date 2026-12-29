// Soft light from the display strips and tracks. Work in metres so a pool
// of light falls continuously across the cabinet, stock and adjacent floor.
// No shadow maps, extra light objects or per-frame texture updates.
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
`;

// The dressing room moves with the preview camera. Its lamps and floor
// shading are local to that set and never tint the avatar materials.
const dressingLight=/* glsl */`
 vec3 shopP=vShowroom;
 float horizontal=abs(abs(shopP.x)-.89);
 float wall=1.-smoothstep(-1.1,-.82,shopP.z);
 float glow=(1.-smoothstep(0.,.49,horizontal))*(1.-smoothstep(.42,.99,abs(shopP.y-1.13)));
 float halo=(1.-smoothstep(0.,1.35,length(shopP.xy-vec2(0.,1.06))));
 float rug=1.-smoothstep(.18,1.34,length(shopP.xz));
 outgoingLight*=mix(.52+.61*rug,.52+.82*halo,wall);
 outgoingLight+=wall*glow*glow*vec3(.33,.19,.07);
`;

export function lightDisplay(material,local=false){
 material.customProgramCacheKey=()=>local?'dressing-light':'gallery-light';
 material.onBeforeCompile=shader=>{
  const varying='varying vec3 vShowroom;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvShowroom = '+(local?'position':'(modelMatrix * vec4(position,1.)).xyz')+';');
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <opaque_fragment>',
   (local?dressingLight:galleryLight)+'\n#include <opaque_fragment>');
 };
}
