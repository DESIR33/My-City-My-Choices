import * as THREE from 'three';
// Distance haze that fades into the sky actually behind each thing. One fog colour cannot do that: at sunset the
// horizon runs from gold near the sun to dark teal opposite, so far hills ended up a pale cutout in front of it.
// A small table holds the sky's colour low down, by angle away from the sun and by height, worked out with the
// same formula as Three's Sky plus city-sky.js. Every fogged material shares that table.
const ANGLES=[0,8,20,50,100,180].map(a=>Math.cos(a*Math.PI/180)),HEIGHTS=[.015,.04,.1,.25],LAST=ANGLES.length*HEIGHTS.length;
export const HORIZON=new Float32Array((LAST+1)*4); // last entry: sun direction x, z, haze per metre, on
export const HAZE_START=40,HAZE_LIMIT=.97;
const PARS=`#define HORIZON_FOG ${LAST}
	uniform vec4 horizonSky[${LAST+1}];
	varying vec3 vFogRay;
	varying float vFogDepth;`;
const f=n=>Number(n).toFixed(5);
const SEEN=`
	if(horizonSky[${LAST}].w>.5){
		vec3 fogRay=normalize(vFogRay);float fogUp=clamp(fogRay.y,${f(HEIGHTS[0])},${f(HEIGHTS.at(-1))}),fogTurn=dot(normalize(fogRay.xz+vec2(1e-6)),horizonSky[${LAST}].xy);
		int fogA=${ANGLES.slice(1,-1).map((c,i)=>`fogTurn>${f(c)}?${i}:`).join('')}${ANGLES.length-2},fogH=${HEIGHTS.slice(1,-1).map((h,i)=>`fogUp<${f(h)}?${i}:`).join('')}${HEIGHTS.length-2};
		float fogAngles[${ANGLES.length}]=float[${ANGLES.length}](${ANGLES.map(f).join(',')}),fogHeights[${HEIGHTS.length}]=float[${HEIGHTS.length}](${HEIGHTS.map(f).join(',')});
		float fogS=clamp((fogAngles[fogA]-fogTurn)/(fogAngles[fogA]-fogAngles[fogA+1]),0.,1.),fogT=(fogUp-fogHeights[fogH])/(fogHeights[fogH+1]-fogHeights[fogH]);int fogK=fogH*${ANGLES.length}+fogA;
		fogSeen=mix(mix(horizonSky[fogK].rgb,horizonSky[fogK+1].rgb,fogS),mix(horizonSky[fogK+${ANGLES.length}].rgb,horizonSky[fogK+${ANGLES.length+1}].rgb,fogS),fogT);
		// Distance is measured here, not per vertex: across a wide road quad it would not blend straight.
		// Materials that shorten vFogDepth on purpose keep that shortening.
		float fogAhead=-dot(vFogRay,vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])),fogFar=length(vFogRay)*vFogDepth/max(fogAhead,.001);
		// Haze lies low, so towers stand a little clearer than what is at their feet. Mountains past them get no such help.
		float fogThin=mix(1.,.6,smoothstep(40.,480.,vFogRay.y+cameraPosition.y)*(1.-smoothstep(1500.,2600.,fogFar)));
		fogFactor=${f(HAZE_LIMIT)}*(1.-exp(-max(0.,fogFar-${f(HAZE_START)})*horizonSky[${LAST}].z*fogThin));
		// The sky by a low sun is many times brighter than white. A thin veil of that turns buildings solid
		// red, so thin haze gets a softened copy and only the far distance takes the sky's full strength.
		fogSeen=mix(1.3*fogSeen/(1.+fogSeen),fogSeen,smoothstep(.45,.95,fogFactor));
		#ifdef TONE_MAPPING
			fogSeen=toneMapping(fogSeen);
		#endif
		fogSeen=linearToOutputTexel(vec4(fogSeen,1.)).rgb;
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogSeen, fogFactor );`;
let installed=false;
// Computers only, before the first material compiles. With the table switched off fog is exactly Three's own.
export function installHorizonFog(chunks=THREE.ShaderChunk,library=THREE.ShaderLib){
 if(chunks===THREE.ShaderChunk&&installed)return true;
 const edits=[['fog_pars_vertex','varying float vFogDepth;',PARS],['fog_pars_fragment','varying float vFogDepth;',PARS],
  ['fog_vertex','vFogDepth = - mvPosition.z;',`vFogDepth = - mvPosition.z;\n	vFogRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;`],
  ['fog_fragment','gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );','vec3 fogSeen=fogColor;'+SEEN]];
 if(edits.some(([k,from])=>!chunks[k]?.includes(from)))return false;
 for(const [k,from,to] of edits)chunks[k]=chunks[k].replace(from,()=>to);
 // A typed array is passed on by reference when materials copy these, so one write reaches them all.
 for(const s of Object.values(library))if(s.uniforms?.fogColor)s.uniforms.horizonSky={value:HORIZON};
 if(chunks===THREE.ShaderChunk)installed=true;return true;
}
const RAYLEIGH=[5.804542996261093e-6,1.3562911419845635e-5,3.0265902468824876e-5],MIE=[1.8399918514433978e14,2.7798023919660528e14,4.0790479543861094e14];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
// The colour of clear sky in one direction (unit vector), without the sun's disc or clouds.
export function skyColour([x,y,z],u,out=[0,0,0]){
 const p=u.sunPosition.value,len=Math.hypot(p.x,p.y,p.z)||1,sx=p.x/len,sy=p.y/len,sz=p.z/len;
 const E=1000*Math.max(0,1-Math.exp(-((1.6110731556870734-Math.acos(clamp(sy,-1,1)))/1.5))),fade=1-clamp(1-Math.exp(p.y/450000),0,1),ray=u.rayleigh.value-(1-fade);
 const zenith=Math.acos(Math.max(0,y)),inverse=1/(Math.cos(zenith)+.15*Math.pow(93.885-zenith*180/Math.PI,-1.253)),turn=x*sx+y*sy+z*sz,g=u.mieDirectionalG.value;
 const rPhase=.05968310365946075*(1+(turn*.5+.5)**2),mPhase=.07957747154594767*((1-g*g)/Math.pow(1-2*g*turn+g*g,1.5)),low=clamp((1-sy)**5,0,1);
 for(let i=0;i<3;i++){const r=RAYLEIGH[i]*ray,m=.434*.2*u.turbidity.value*10e-18*MIE[i]*u.mieCoefficient.value,Fex=Math.exp(-(r*8400+m*1250)*inverse),s=E*((r*rPhase+m*mPhase)/(r+m));
  let L=Math.pow(s*(1-Fex),1.5);L*=1+(Math.sqrt(s*Fex)-1)*low;out[i]=(L+.1*Fex)*.04+[0,.0003,.00075][i];}
 const luma=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],gain=u.citySkyGain.value;for(let i=0;i<3;i++)out[i]*=gain;
 const light=luma(out),rich=u.citySkyRich.value,colour=u.citySkyColour.value,k=smooth(0,.7,y),night=u.cityNight.value;
 for(let i=0;i<3;i++){const deep=Math.max(0,light+(out[i]-light)*colour)/(1+.8*light);out[i]+=(deep-out[i])*rich;const dark=[.023,.038,.068][i]*(1-k)+[.005,.011,.027][i]*k;out[i]+=(dark-out[i])*night;}
 return out;
}
const c=[0,0,0];
export function updateHorizon(u,{on=true,haze=.001}={}){
 const p=u.sunPosition.value,flat=Math.hypot(p.x,p.z)||1,sx=p.x/flat,sz=p.z/flat,end=LAST*4;HORIZON[end]=sx;HORIZON[end+1]=sz;HORIZON[end+2]=haze;HORIZON[end+3]=on?1:0;if(!on)return HORIZON;
 HEIGHTS.forEach((h,j)=>ANGLES.forEach((cos,i)=>{const across=Math.sqrt(1-h*h),sin=Math.sqrt(1-cos*cos);skyColour([(sx*cos-sz*sin)*across,h,(sz*cos+sx*sin)*across],u,c);HORIZON.set(c,(j*ANGLES.length+i)*4);}));
 return HORIZON;
}
// Thicker near sunset, when low sun lights the haze, and in rain; thinner at night so far windows still show.
export function hazeAt(night,rain=0){const dusk=4*night*(1-night);return (.00105+.0007*dusk-.00035*night*(1-dusk))*(1+rain*1.6);}
