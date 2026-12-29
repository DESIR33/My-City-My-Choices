// Three's Sky outputs linear radiance since r181. The city was tuned against the
// older response curve, so the classic look applies that curve again. The new
// look keeps linear radiance, scaled to the city's exposure, so blue sky and
// clouds are not compressed to white. Night colour overrides both.
const OUTPUT='gl_FragColor = vec4( texColor, 1.0 );';
export const NEW_LOOK_SKY=Object.freeze({coverage:.42,rainCoverage:.58,density:.45,elevation:.5});
// Exposure follows the sun: a low sun needs a brighter sky, a high sun a darker one.
const GAIN=[[.05,1.7],[.12,1.1],[.32,.45],[.75,.27]];
export function skyGain(sunHeight){
 if(!(sunHeight>GAIN[0][0]))return GAIN[0][1];
 for(let i=1;i<GAIN.length;i++)if(sunHeight<=GAIN[i][0]){const [a,x]=GAIN[i-1],[b,y]=GAIN[i];return x+(y-x)*(sunHeight-a)/(b-a);}
 return GAIN.at(-1)[1];
}
// Share of colour removed from the sky when it is captured as a light source.
export const SKY_FILL_NEUTRAL=.42;
export function installCitySky(sky){
 const material=sky.material,shader=material.fragmentShader;if(material.uniforms.cityLook)return material.uniforms;
 if(!shader.includes(OUTPUT)||!material.vertexShader.includes('varying float vSunfade;'))throw new Error('Unexpected Three.js sky shader. Review assets/city-sky.js for this Three.js version.');
 Object.assign(material.uniforms,{cityNight:{value:0},cityLook:{value:0},citySkyGain:{value:skyGain(1)},citySkyFill:{value:0},citySkyRich:{value:0},citySkyColour:{value:1}});
 material.uniforms.cloudCoverage.value=0;
 material.fragmentShader='uniform float cityNight;\nuniform float cityLook;\nuniform float citySkyGain;\nuniform float citySkyFill;\nuniform float citySkyRich;\nuniform float citySkyColour;\nvarying float vSunfade;\n'+shader.replace(OUTPUT,`vec3 retColor = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );
retColor = mix(retColor, texColor * citySkyGain, cityLook);
float skyLight = dot(retColor, vec3(.2126, .7152, .0722));
vec3 richColor = max(vec3(0.0), mix(vec3(skyLight), retColor, citySkyColour)) / (1.0 + .8 * skyLight);
retColor = mix(retColor, richColor, citySkyRich);
retColor = mix(retColor, vec3(dot(retColor, vec3(.2126, .7152, .0722))), citySkyFill);
vec3 nightColor = mix(vec3(.023, .038, .068), vec3(.005, .011, .027), smoothstep(0.0, .7, direction.y));
retColor = mix(retColor, nightColor, cityNight);
gl_FragColor = vec4( retColor, 1.0 );`);
 material.needsUpdate=true;
 return material.uniforms;
}
// Deeper blue by day: more colour, and the brightest haze is held back so the horizon is not white.
// Sunset has its own colour, so it fades out there. Rain keeps the haze held back but drains the colour.
export function skyRichness(sunHeight){const t=Math.max(0,Math.min(1,(sunHeight-.1)/.18));return t*t*(3-2*t);}
// Rain thickens cloud in the new look; the classic look never draws any.
export function applySkyLook(uniforms,newLook,rain=0,sunHeight=1){
 uniforms.cityLook.value=newLook?1:0;uniforms.citySkyGain.value=skyGain(sunHeight)*(1-rain*.35);uniforms.citySkyRich.value=newLook?skyRichness(sunHeight):0;uniforms.citySkyColour.value=1.22-rain*.85;
 uniforms.cloudCoverage.value=newLook?NEW_LOOK_SKY.coverage+rain*NEW_LOOK_SKY.rainCoverage:0;
 uniforms.cloudDensity.value=NEW_LOOK_SKY.density;uniforms.cloudElevation.value=NEW_LOOK_SKY.elevation;
}
