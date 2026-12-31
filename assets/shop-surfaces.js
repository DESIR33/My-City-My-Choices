// Crust, timber, marble, tile, cloth, rugs, paint and plaster for the shops, worked out in the shader from where each point is.
// Nothing to download, and the pattern never repeats from one loaf to the next. Expects vRoomAt and vRoomFacing.
const NOISE=`
float shopHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float shopNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(shopHash(i),shopHash(i+vec3(1,0,0)),f.x),mix(shopHash(i+vec3(0,1,0)),shopHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(shopHash(i+vec3(0,0,1)),shopHash(i+vec3(1,0,1)),f.x),mix(shopHash(i+vec3(0,1,1)),shopHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Phones (SHOP_LITE) skip the finest layers on the largest surfaces.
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
 diffuseColor.rgb*=.93+.1*cloud;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.42,.43),.55*pow(vein,14.)+.28*pow(fine,22.));shopRough=.16+.1*cloud;`,
 // Glazed wall tiles laid like bricks, no two quite the same white.
 tile:`vec2 p=vec2(abs(vRoomFacing.x)>.5?vRoomAt.z:vRoomAt.x,vRoomAt.y)/vec2(.2,.1),wide=fwidth(p)*vec2(.2,.1);p.x+=.5*mod(floor(p.y),2.);vec2 c=fract(p),e=min(c,1.-c)*vec2(.2,.1);
 float line=1.-smoothstep(.0014,.0034+max(wide.x,wide.y),min(e.x,e.y)),far=1.-smoothstep(.012,.04,max(wide.x,wide.y));line=mix(.05,line,far);
 diffuseColor.rgb*=.92+.1*shopHash(vec3(floor(p),1.));diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.1*far*(1.-smoothstep(.0,.014,min(e.x,e.y)))),vec3(.47,.44,.39),line*.8);shopRough=mix(.15,.9,line);`,
 // Upholstery: soft ribs with worn and shaded patches.
 fabric:`float near=1.-smoothstep(.0015,.005,length(fwidth(vRoomAt)));vec3 r=sin(vRoomAt*620.),n=abs(vRoomFacing);float rib=r.x*r.z*n.y+r.x*r.y*n.z+r.z*r.y*n.x;
 diffuseColor.rgb*=(.86+.24*shopNoise(vRoomAt*7.))*(1.+.16*rib*near);
#ifndef SHOP_LITE
 diffuseColor.rgb*=.95+.1*shopNoise(vRoomAt*46.);
#endif
shopRough=.94;`,
 // Hand-knotted rug: a faded diamond pattern in slightly uneven yarn.
 rug:`vec2 q=vRoomAt.xz/.46,d=abs(fract(vec2(q.x+q.y,q.x-q.y))-.5);float wide=length(fwidth(q)),edge=smoothstep(.035+wide,.0,abs(max(d.x,d.y)-.42)),dot2=1.-smoothstep(.07,.1+wide,max(d.x,d.y)),near=1.-smoothstep(.0015,.005,length(fwidth(vRoomAt)));
 float worn=shopNoise(vRoomAt*3.1),yarn=.5;
#ifndef SHOP_LITE
 yarn=shopNoise(vec3(vRoomAt.x*24.,0.,vRoomAt.z*150.));
#endif
 diffuseColor.rgb*=(.8+.3*worn)*(.9+.2*mix(.5,yarn,1.-smoothstep(.003,.012,length(fwidth(vRoomAt)))));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.44,.29),(edge*.24+dot2*.2)*(.2+.9*worn));diffuseColor.rgb*=1.+.14*near*sin(vRoomAt.x*620.)*sin(vRoomAt.z*620.);shopRough=.97;`,
 // Oil paint on canvas: long uneven strokes that shift the colour a little.
 brushed:`vec3 q=vRoomAt*vec3(11.,46.,11.);float a=shopNoise(q),b=shopNoise(q*2.7+9.),c=shopNoise(vRoomAt*8.);diffuseColor.rgb*=vec3(.8,.82,.86)+vec3(.42,.36,.27)*(.45*a+.25*b+.3*c);shopRough=.5+.3*b;`,
 // Hand-finished plaster, only just uneven.
 plastered:`shopRough=.88;
#ifndef SHOP_LITE
 diffuseColor.rgb*=.95+.06*shopNoise(vRoomAt*1.7)+.035*shopNoise(vRoomAt*vec3(9.,6.,9.));
#endif
`
});
export function shopSurface(shader,kind){
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nfloat shopRough;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\n{'+SURFACES[kind]+'}').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=shopRough;');
}
