import * as THREE from 'three';
// Wear that belongs to the ground itself, worked out per pixel from world position: nothing repeats, nothing
// blurs up close, and no texture is downloaded. Stones, grain and thread-fine lines fade out before they reach
// the size of a pixel; broad stains, wheel paths and dry turf carry on into the distance.
const BASE=`
float gdHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 gdHash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float gdNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gdHash(i),gdHash(i+vec2(1,0)),f.x),mix(gdHash(i+vec2(0,1)),gdHash(i+vec2(1,1)),f.x),f.y);}
`;
// Turf shared by the lawn and the blades standing in it, so a dry patch is dry in both.
export const TURF=BASE+`
// x dry, y lush, z bare earth
vec3 gdTurf(vec2 p){float a=gdNoise(p*.11+3.7),b=gdNoise(p*.37+11.),c=gdNoise(p*1.25+5.);float n=a*.5+b*.32+c*.18;
 return vec3(smoothstep(.5,.68,n),smoothstep(.49,.33,n),smoothstep(.73,.8,b*.62+c*.38)*smoothstep(.45,.6,a));}
`;
// Traffic runs in lanes beside each street of the Maple grid: x is where wheels run, y the oily strip between them.
const ROAD=BASE+`
vec2 gdLane(vec2 p){if(max(abs(p.x),abs(p.y))>168.)return vec2(0.);vec2 o=abs(mod(p+30.,60.)-30.);vec4 a=(vec4(1.2,2.72,4.85,6.35)-o.x)/.34,b=(vec4(1.2,2.72,4.85,6.35)-o.y)/.34;vec2 c=(vec2(1.95,5.6)-o.x)/.42,d=(vec2(1.95,5.6)-o.y)/.42,on=1.-smoothstep(7.2,7.6,o);
 float wander=.75+.5*gdNoise(p*.21);return min(vec2(1.),wander*vec2(dot(exp(-a*a),vec4(1.))*on.x+dot(exp(-b*b),vec4(1.))*on.y,dot(exp(-c*c),vec2(1.))*on.x+dot(exp(-d*d),vec2(1.))*on.y));}
// Cracks follow the borders between large uneven cells; two borders in three are whole. xy points at the crack,
// z is the distance to it in metres, w how open it is.
vec4 gdCells(vec2 p,float size,float share){
 vec2 q=p/size,cell=floor(q),f=q-cell,near=vec2(0.),mr=vec2(0.);float best=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+gdHash2(cell+g)*.86+.07-f;float d=dot(r,r);if(d<best){best=d;mr=r;near=g;}}
 vec4 found=vec4(0.,1.,9.,0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=near+vec2(i,j),r=g+gdHash2(cell+g)*.86+.07-f;if(dot(mr-r,mr-r)<1e-5)continue;vec2 n=normalize(r-mr);float d=dot(.5*(mr+r),n)*size;vec2 a=cell+near,b=cell+g;float key=gdHash(a+b+vec2(.37,1.9));if(key<share&&d<found.z)found=vec4(n,d,1.-key/share);}
 return found;}
vec4 gdCrack(vec2 p){
 vec2 bend=vec2(gdNoise(p*1.1),gdNoise(p*1.1+31.))-.5,shake=vec2(gdNoise(p*6.3+9.),gdNoise(p*6.3+47.))-.5,fray=vec2(gdNoise(p*31.),gdNoise(p*31.+17.))-.5;
 vec4 c=gdCells(p+bend*.85+shake*.13+fray*.018,2.9,.34);
 // Tired asphalt in a few wheel paths breaks into small plates.
 float tired=smoothstep(.66,.78,gdNoise(p*.16+21.));if(tired>.01){vec4 s=gdCells(p+shake*.07+fray*.014,.23,.8);s.w*=tired*.6;if(s.w>.05&&s.z<c.z)c=s;}
 // Each one opens, narrows and peters out along its length.
 c.w*=smoothstep(.3,.52,gdNoise(p*.55+63.));return c;}
// Half the width of the crack in metres.
float gdWidth(vec4 c,vec2 p){return (.0022+.0072*c.w)*(.55+.9*gdNoise(p*4.7));}
// Small stones in bitumen. xy leans off each stone, z its height, w its own shade.
vec4 gdStones(vec2 q){vec2 i=floor(q),f=q-i;float best=9.;vec2 at=vec2(0.),id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+gdHash2(i+g)-f;float d=dot(r,r);if(d<best){best=d;at=r;id=i+g;}}return vec4(-at,1.-smoothstep(.05,.5,best),gdHash(id+7.7));}
`;
const START=`vec3 gdFace=normalize(cross(dFdx(vCitySurfacePosition),dFdy(vCitySurfacePosition)));float gdUp=groundLook*smoothstep(.9,.98,abs(gdFace.y));vec2 gdAt=vCitySurfacePosition.xz,gdTilt=vec2(0.);float gdPx=max(length(dFdx(gdAt)),length(dFdy(gdAt))),gdSheen=1.;`;
const CODE={
 asphalt:START+`
if(gdUp>.01){
 float broad=gdNoise(gdAt*.085)*.5+gdNoise(gdAt*.29+7.)*.3+gdNoise(gdAt*1.15+3.)*.2,small=gdNoise(gdAt*5.3+13.);vec2 lane=gdLane(gdAt);
 vec3 tone=vec3(mix(1.05,2.25,smoothstep(.22,.78,broad)));tone*=mix(vec3(1.05,1.,.93),vec3(.97,1.,1.03),gdNoise(gdAt*.17+40.));
 // Tyres polish the stone dark; oil drips between them.
 tone*=1.-.15*lane.x-.2*lane.y*smoothstep(.35,.7,small*.5+broad*.5);tone*=.92+.16*small;gdSheen=mix(1.12,.86,smoothstep(.25,.75,broad))*(1.-.2*lane.x)*(.9+.2*small);
 float fine=1.-smoothstep(.0035,.011,gdPx);
 if(fine>.01){vec4 s=gdStones(gdAt/.0125);float light=smoothstep(.72,.95,s.w);tone*=mix(1.,mix(.72,.98+.25*s.w,s.z)*(1.+.8*light*s.z),fine*.8);gdTilt+=s.xy*(1.-s.z)*.55*fine;gdSheen*=mix(1.,mix(1.12,.8,s.z*(1.-light)),fine);}
 if(length(vCitySurfacePosition-cameraPosition)<60.){
  vec4 c=gdCrack(gdAt);if(c.w>.02){float w=gdWidth(c,gdAt),hole=(1.-smoothstep(w*.6,w+gdPx*.75,c.z))*min(1.,w*1.7/max(gdPx,1e-5)),lip=1.-smoothstep(w,w*3.6+.006,c.z);
   // Dirt sits in the bottom, broken edges show pale stone, and both walls lean in, so the sun lights one side only.
   tone=mix(tone*(1.+.2*lip*(1.-hole)),mix(vec3(.30,.28,.26),vec3(.62,.52,.40),gdNoise(gdAt*13.)*.7),hole*.93);
   float close=1.-smoothstep(.006,.024,gdPx);gdTilt+=c.xy*close*(1.5*smoothstep(0.,w*.8,c.z)*(1.-smoothstep(w*.9,w*2.2,c.z))+.28*lip);gdSheen=mix(gdSheen,1.25,max(hole,lip*.5));}
 }
 diffuseColor.rgb*=mix(vec3(1.),tone,gdUp);
}`,
 concrete:START+`
gdUp*=1.-smoothstep(.27,.32,vCitySurfacePosition.y);
if(gdUp>.01){
 float broad=gdNoise(gdAt*.23+5.)*.6+gdNoise(gdAt*.83)*.4,small=gdNoise(gdAt*3.7+2.);vec3 tone=mix(vec3(.80,.79,.77),vec3(1.12,1.10,1.05),smoothstep(.2,.8,broad));tone*=.93+.14*small;
 // Damp-looking stains, and old chewing gum.
 tone*=1.-.2*smoothstep(.62,.8,gdNoise(gdAt*.61+19.)*.7+small*.3);vec2 g=gdAt*1.9,cell=floor(g);float spot=length(fract(g)-.2-gdHash2(cell)*.6),r=.016+.022*gdHash(cell+3.);if(gdHash(cell+9.)>.72&&gdPx<.03)tone*=1.-.42*(1.-smoothstep(r,r+.012+gdPx*2.,spot));
 float fine=1.-smoothstep(.002,.007,gdPx);if(fine>.01){float grit=gdNoise(gdAt*210.);tone*=1.+(grit-.5)*.26*fine;gdTilt+=(vec2(gdNoise(gdAt*160.),gdNoise(gdAt*160.+50.))-.5)*.3*fine;}
 gdSheen=.88+.24*broad;diffuseColor.rgb*=mix(vec3(1.),tone,gdUp);
}`,
 grass:START+`
if(groundLook>.5){vec3 t=gdTurf(gdAt);float mid=gdNoise(gdAt*2.6)*.6+gdNoise(gdAt*7.1+3.)*.4,tuft=1.-smoothstep(.03,.14,gdPx);
 vec3 tone=mix(vec3(1.),vec3(2.15,1.5,.78),t.x*.85);tone*=mix(vec3(1.),vec3(.52,.80,.60),t.y*.85);tone*=1.+(mid-.5)*.5*tuft;tone*=.84+.32*gdNoise(gdAt*.052+8.);diffuseColor.rgb*=tone;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.078,.046)*(.7+.6*mid),t.z*.85);
 gdTilt+=(vec2(gdNoise(gdAt*5.),gdNoise(gdAt*5.+20.))-.5)*.5*tuft;gdSheen=1.05;gdUp=1.;}`
};
const after=(shader,chunk,code)=>{if(!shader.fragmentShader.includes(chunk))throw new Error('Unexpected surface shader: '+chunk);shader.fragmentShader=shader.fragmentShader.replace(chunk,()=>chunk+'\n'+code);};
const TILT='if(gdUp>.01)normal=normalize(normal+(viewMatrix*vec4(gdTilt.x,0.,gdTilt.y,0.)).xyz*gdUp);';
export function createGroundDetail(){
 const uniforms={groundLook:{value:0}},paints=[];
 return {uniforms,kinds:Object.freeze(Object.keys(CODE)),get active(){return uniforms.groundLook.value>0;},
  apply(shader,kind){Object.assign(shader.uniforms||={},uniforms);
   after(shader,'#include <map_fragment>',CODE[kind]);after(shader,'#include <roughnessmap_fragment>','roughnessFactor=clamp(roughnessFactor*mix(1.,gdSheen,gdUp),.05,1.);');after(shader,'#include <normal_fragment_maps>',TILT);
   shader.fragmentShader='uniform float groundLook;\n'+(kind==='grass'?TURF:kind==='asphalt'?ROAD:BASE)+shader.fragmentShader;},
  // Road paint wears through to the road under it: thin at ragged edges, gone where wheels run and along cracks.
  paint(material,meshes=[]){
   const compile=material.onBeforeCompile,key=material.customProgramCacheKey;paints.push({material,meshes});
   material.onBeforeCompile=(shader,renderer)=>{compile.call(material,shader,renderer);Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 vPaintAt;varying vec4 vPaintBox;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 mat4 paintM=modelMatrix;
 #ifdef USE_INSTANCING
 paintM=modelMatrix*instanceMatrix;
 #endif
 vPaintAt=(paintM*vec4(position,1.)).xyz;{vec2 half_=.5*vec2(length(paintM[0].xyz),length(paintM[2].xyz));vPaintBox=vec4(position.xz*2.*half_,half_);}`);
    after(shader,'#include <map_fragment>',`vec2 gdTilt=vec2(0.);float gdUp=groundLook,gdSheen=1.;
if(groundLook>.5){
 vec2 p=vPaintAt.xz;float px=max(length(dFdx(p)),length(dFdy(p)));vec2 lane=gdLane(p);
 float broad=gdNoise(p*.33+2.),patchy=gdNoise(p*3.4)*.55+gdNoise(p*9.7+8.)*.45,chips=mix(.5,gdNoise(p*34.),1.-smoothstep(.012,.05,px)),stone=0.,shade=.5;
 float fine=1.-smoothstep(.0035,.011,px);if(fine>.01){vec4 s=gdStones(p/.0125);stone=s.z*fine;shade=s.w;gdTilt+=s.xy*(1.-s.z)*.4*fine;}
 // Lane lines are narrow and children read the road by them, so they keep more paint than crossings do.
 float slim=min(vPaintBox.z,vPaintBox.w),line=1.-smoothstep(.1,.2,slim),left=.60+.20*line+.44*patchy+.42*(chips-.5)-.40*lane.x-.42*broad-.16*stone;
 vec4 c=gdCrack(p);float w=gdWidth(c,p),near=c.w>.02?1.-smoothstep(w,w*5.+.02,c.z):0.;left-=.3*near;
 float cover=smoothstep(.16,.42,left);if(c.w>.02)cover*=1.-(1.-smoothstep(w*.6,w+px*.75,c.z))*min(1.,w*1.7/max(px,1e-5));
 float edge=min(vPaintBox.z-abs(vPaintBox.x),vPaintBox.w-abs(vPaintBox.y)),soft=min(.008+px,slim*.22),rag=(.016*gdNoise(p*23.)+.010*gdNoise(p*71.))*(1.-.45*line)*(1.-smoothstep(.01,.04,px));cover*=smoothstep(0.,soft,edge-rag);
 diffuseColor.a*=min(.94,cover+.12*smoothstep(0.,slim*.5,edge));
 diffuseColor.rgb*=mix(vec3(.50,.48,.45),vec3(.86,.855,.84),clamp(left*.9+.1*shade,0.,1.))*(1.-.12*lane.y);gdSheen=.85+.3*patchy;}`);
    after(shader,'#include <roughnessmap_fragment>','roughnessFactor=clamp(roughnessFactor*gdSheen,.05,1.);');after(shader,'#include <normal_fragment_maps>',TILT);
    shader.fragmentShader='uniform float groundLook;varying vec3 vPaintAt;varying vec4 vPaintBox;\n'+ROAD+shader.fragmentShader;};
   material.customProgramCacheKey=()=>key.call(material)+':worn-paint';},
  set(on){uniforms.groundLook.value=on?1:0;for(const {material:m,meshes} of paints){if(m.transparent===!!on)continue;m.transparent=!!on;m.depthWrite=!on;m.needsUpdate=true;for(const o of meshes)o.receiveShadow=!!on;}}};
}
// Floorboards: a bevelled groove round every board, grain along it, knots, and sheen worn dull where people walk.
// Boards come from createFacadeKit's box(), whose uv runs along (x) and across (y) each one.
export function plankFloor(shader,width=.17){
 shader.vertexShader='varying vec2 vPlank;varying vec3 vPlankAt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vPlank=uv;vPlankAt=position;');
 after(shader,'#include <color_fragment>',`vec2 gdTilt=vec2(0.);float gdUp=1.,gdSheen=1.;
{vec2 p=vPlankAt.xz;float px=max(length(dFdx(p)),length(dFdy(p))),length_=length(vec2(dFdx(p.y),dFdy(p.y)))/max(length(vec2(dFdx(vPlank.x),dFdy(vPlank.x))),1e-6);
 vec2 mid=vec2(vPlank.y-.5,vPlank.x-.5),d=vec2((.5-abs(mid.x))*${width.toFixed(4)},(.5-abs(mid.y))*length_);float seed=gdHash(floor(diffuseColor.rg*509.+.37)+floor(p.x/${width.toFixed(4)}));
 vec2 g=vec2(p.x+seed*3.,p.y+seed*17.);float fine=1.-smoothstep(.0012,.0045,px),soft=1.-smoothstep(.006,.03,px);
 float ring=g.x*34.+gdNoise(g*vec2(7.,.8))*4.2,grain=gdNoise(vec2(ring*2.,g.y*1.1)),pore=gdNoise(g*vec2(620.,26.));
 vec2 k=g*vec2(4.6,1.05),kc=floor(k),kd=(fract(k)-.25-gdHash2(kc)*.5)/vec2(4.6,1.05);float knot=step(.86,gdHash(kc+4.))*(1.-smoothstep(.006,.024,length(kd*vec2(1.,.55))));
 diffuseColor.rgb*=1.+(grain-.5)*.42*soft+(pore-.5)*.30*fine;diffuseColor.rgb*=1.-.55*knot*soft;
 float cut=min(d.x,d.y),groove=(1.-smoothstep(.0008,.0016+px*.7,cut))*min(1.,.0028/max(px,1e-5));diffuseColor.rgb*=1.-.78*groove;
 float slope=(1.-smoothstep(.0012,.0055,cut))*(1.-smoothstep(.002,.007,px));gdTilt+=(d.x<d.y?vec2(sign(mid.x),0.):vec2(0.,sign(mid.y)))*slope*.75;gdTilt.x+=(grain-.5)*.05*soft;
 float worn=gdNoise(p*.55)*.6+gdNoise(p*2.3)*.4;gdSheen=(.72+.75*worn)*(1.+(pore-.5)*.3*fine)+groove*.6;}`);
 after(shader,'#include <roughnessmap_fragment>','roughnessFactor=clamp(roughnessFactor*gdSheen,.05,1.);');after(shader,'#include <normal_fragment_maps>',TILT);
 shader.fragmentShader='varying vec2 vPlank;varying vec3 vPlankAt;\n'+BASE+shader.fragmentShader;
}
