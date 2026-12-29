import * as THREE from 'three';
// Lamp faces that sit on the lens. The SUV's and coupe's own lamps lie behind dark glass, where no glow
// reached the street. Each point is [x, y, z at the top edge, z at the bottom edge], measured on the model's
// left lamp and mirrored; `h` is the height of the strip. The supercar's own lamps already show.
const STRIPS={
 gls:{
  head:[{h:.024,at:[[.56,.95,2.163,2.18],[.605,.956,2.126,2.149],[.65,.962,2.087,2.115],[.695,.968,2.045,2.079],[.74,.973,1.983,2.033]]},
   {h:.045,at:[[.655,.895,2.13,2.145],[.692,.898,2.103,2.12],[.728,.902,2.072,2.092],[.765,.905,2.03,2.053]]}],
  tail:[{h:.036,at:[[.395,1.085,-2.289,-2.294],[.468,1.085,-2.28,-2.286],[.542,1.085,-2.267,-2.275],[.615,1.085,-2.245,-2.256],[.688,1.085,-2.206,-2.223],[.762,1.085,-2.079,-2.137]]}],
 },
 mustang:{
  head:[{h:.022,at:[[.68,.8,2.216,2.22],[.719,.802,2.195,2.199],[.758,.804,2.167,2.172],[.798,.806,2.136,2.142],[.837,.808,2.081,2.095],[.876,.81,2.018,2.035]]},
   {h:.026,at:[[.77,.775,2.164,2.169],[.8,.777,2.141,2.147],[.83,.778,2.106,2.113],[.86,.78,2.067,2.077]]}],
 },
};
const LIFT=.014,cache=new Map();
export function vehicleLampGeometry(modelId,kind){
 const key=modelId+':'+kind;if(cache.has(key))return cache.get(key);
 const strips=STRIPS[modelId]?.[kind];if(!strips)return null;
 const out=kind==='head'?1:-1,position=[],normal=[],index=[];
 for(const {h,at} of strips)for(const side of [1,-1]){
  const first=position.length/3;
  at.forEach(([x,y,top,bottom],i)=>{
   position.push(side*x,y+h/2,top+out*LIFT,side*x,y-h/2,bottom+out*LIFT);normal.push(0,0,out,0,0,out);
   if(!i)return;const a=first+i*2-2,b=a+1,c=a+2,d=a+3;index.push(...(side*out>0?[a,b,c,c,b,d]:[a,c,b,c,d,b]));
  });
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(position.length/3*2),2));g.setIndex(index);g.computeBoundingSphere();cache.set(key,g);return g;
}
