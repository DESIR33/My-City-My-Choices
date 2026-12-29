import * as THREE from 'three';
// Light balance for the new look. The classic look fills shade with a fixed
// daytime sky; here fill comes from the actual sky and ground, so the sun can be
// stronger and shade takes the colour of what surrounds it.
// By day the sun does most of the work and the captured sky fills the shade. The hemisphere light is an even
// wash with no reflections, so it is kept for night, when there is little sky to capture.
const FRAMES=[
 {hour:0,sun:2.4,hemi:1.75,env:3,fog:0x18233a},{hour:5,sun:2.4,hemi:1.75,env:3,fog:0x18233a},
 {hour:6,sun:1.6,hemi:1.1,env:1.6,fog:0x4b4552},{hour:7,sun:2,hemi:.35,env:.95,fog:0xc4b8b2},
 {hour:9,sun:2.1,hemi:.15,env:.54,fog:0xd6e2ea},{hour:15,sun:2.1,hemi:.15,env:.54,fog:0xd6e2ea},
 {hour:17,sun:2.1,hemi:.25,env:.68,fog:0xd8d6d0},{hour:18.25,sun:2.1,hemi:.6,env:1.1,fog:0x877878},
 {hour:19.5,sun:2.4,hemi:1.75,env:3,fog:0x18233a},{hour:24,sun:2.4,hemi:1.75,env:3,fog:0x18233a},
];
const from=new THREE.Color(),to=new THREE.Color();
// `sun` and `hemi` multiply the classic values; `env` and `fog` replace them.
export function newLookLight(hour,rain=0,fog=new THREE.Color()){
 let i=0;while(i<FRAMES.length-2&&hour>FRAMES[i+1].hour)i++;
 const a=FRAMES[i],b=FRAMES[i+1],t=Math.max(0,Math.min(1,(hour-a.hour)/(b.hour-a.hour))),mix=k=>a[k]+(b[k]-a[k])*t;
 fog.copy(from.setHex(a.fog)).lerp(to.setHex(b.fog),t);
 return {sun:mix('sun')*(1-rain*.35),hemi:mix('hemi')*(1+rain*.6),env:mix('env'),fog,fogDensity:.0008*(1+rain*1.2)};
}
// Recapture reflections only after the sky has visibly changed.
export function skyChanged(last,now){
 return !last||Math.abs(last.x-now.x)+Math.abs(last.y-now.y)>.035||Math.abs(last.rain-now.rain)>.12||Math.abs(last.night-now.night)>.08;
}
// Choosing Day, Sunset or Night changes the light at once, so the capture must not ease in behind it.
export function skyJumped(last,now){
 return !last||Math.abs(last.x-now.x)+Math.abs(last.y-now.y)>.2||Math.abs(last.rain-now.rain)>.4||Math.abs(last.night-now.night)>.2;
}
