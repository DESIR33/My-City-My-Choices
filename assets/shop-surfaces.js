// Bread crust, sawn timber and marble for the food shops, worked out in the shader from where each point is.
// Nothing to download, and the pattern never repeats from one loaf to the next. Expects vRoomAt and vRoomFacing.
const NOISE=`
float shopHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float shopNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(shopHash(i),shopHash(i+vec3(1,0,0)),f.x),mix(shopHash(i+vec3(0,1,0)),shopHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(shopHash(i+vec3(0,0,1)),shopHash(i+vec3(1,0,1)),f.x),mix(shopHash(i+vec3(0,1,1)),shopHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Each sets diffuseColor and shopRough. Fine detail fades before it gets smaller than a pixel.
export const SURFACES=Object.freeze({
 // Dark where the oven reached it, pale underneath, a little blistered, with a dusting of flour on top.
 crust:`float near=1.-smoothstep(.004,.02,length(fwidth(vRoomAt))),a=shopNoise(vRoomAt*31.),b=mix(.5,shopNoise(vRoomAt*140.),near),up=smoothstep(-.35,.75,vRoomFacing.y);
 float baked=clamp(up*(.45+.75*a),0.,1.);diffuseColor.rgb*=mix(vec3(1.32,1.38,1.5),vec3(.86,.76,.65),baked)*(.86+.28*b);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.79,.66),smoothstep(.56,.86,shopNoise(vRoomAt*19.+7.))*smoothstep(.35,.95,vRoomFacing.y)*(.18+.3*b));shopRough=.62+.3*b;`,
 // Boards run along x.
 timber:`float near=1.-smoothstep(.004,.022,length(fwidth(vRoomAt)));vec3 q=vRoomAt*vec3(1.1,1.,1.);float wave=shopNoise(q*vec3(1.3,9.,9.)),ring=.5+.5*sin((q.z+q.y*.8)*62.+wave*9.),pore=mix(.5,shopNoise(q*vec3(9.,170.,170.)),near);
 diffuseColor.rgb*=(.84+.2*wave)*(.93+.12*mix(.5,ring,near))*(.88+.22*pore);shopRough=.42+.22*pore;`,
 // White marble: broad soft clouds and thin grey veins.
 marble:`vec3 q=vRoomAt*vec3(1.6,1.6,1.6);float warp=shopNoise(q*1.7)+.5*shopNoise(q*4.3),cloud=shopNoise(q*.9+3.),vein=1.-abs(sin((q.x*.9+q.z*1.7+warp*2.6)*2.1)),fine=1.-abs(sin((q.x*2.3-q.z*1.1+warp*4.)*2.7));
 diffuseColor.rgb*=.93+.1*cloud;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.42,.43),.55*pow(vein,14.)+.28*pow(fine,22.));shopRough=.16+.1*cloud;`
});
export function shopSurface(shader,kind){
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nfloat shopRough;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\n{'+SURFACES[kind]+'}').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=shopRough;');
}
