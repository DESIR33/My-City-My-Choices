import * as THREE from 'three';
// Blinking, glances, a slight smile and lip movement on the face bones that the models already carry.
// Bones are posed from their resting places in the head's own space: +x up, +y forward, z sideways,
// so a positive turn about z lowers whatever is in front of the pivot.
export const FACE_RANGE=14;
export function blinkAmount(time,seed=0){
 // One blink every 2.4 to 6 seconds, closed for a moment in the middle, sometimes twice in a row.
 let t=time+seed*1.37,k=Math.floor(t/6);const hash=n=>{const x=Math.sin(n*127.1+seed*311.7)*43758.5453;return x-Math.floor(x);};
 const local=t-k*6,starts=[.4+hash(k)*1.8,3.3+hash(k+.5)*1.9];if(hash(k+.25)>.72)starts.push(starts[1]+.32);
 let closed=0;for(const s of starts){const p=(local-s)/.2;if(p>0&&p<1)closed=Math.max(closed,Math.min(1,Math.sin(p*Math.PI)*1.35));}
 return closed;
}
export function glance(time,seed=0){
 const hash=n=>{const x=Math.sin(n*269.5+seed*183.3)*43758.5453;return x-Math.floor(x);};
 const k=Math.floor(time/1.7+seed*.31),yaw=hash(k)>.45?(hash(k+.3)-.5)*.42:0,pitch=hash(k)>.45?(hash(k+.6)-.55)*.16:0;return {yaw,pitch};
}
export function speech(time,seed=0){return Math.max(0,Math.sin(time*11.3+seed)*.5+Math.sin(time*17.9+seed*2.1)*.35+Math.sin(time*5.1)*.3)*(Math.sin(time*1.9+seed)>-.72?1:0);}
const UP=new THREE.Vector3(1,0,0),SIDE=new THREE.Vector3(0,0,1);
export function createFace(source,prefix='Bip01'){
 const bone=name=>source.getObjectByName(prefix+'_'+name)||source.getObjectByName(prefix+' '+name);
 const parts={};for(const name of ['LEye','REye','LEyeBlinkTop','REyeBlinkTop','LEyeBlinkBottom','REyeBlinkBottom','MJaw','LMouthCorner','RMouthCorner','LCaninus','RCaninus','LCheek','RCheek','LInnerEyebrow','RInnerEyebrow'])parts[name]=bone(name);
 if(!parts.LEye||!parts.LEyeBlinkTop)return null;
 const rest=new Map(Object.values(parts).filter(Boolean).map(b=>[b,{position:b.position.clone(),quaternion:b.quaternion.clone()}]));
 const head=parts.LEye.parent,turn=new THREE.Quaternion(),pitchTurn=new THREE.Quaternion(),point=new THREE.Vector3();
 let yaw=0,pitch=0,active=false;
 function pivot(b,centre,angle){if(!b)return;const r=rest.get(b);turn.setFromAxisAngle(SIDE,angle);b.position.copy(r.position).sub(centre).applyQuaternion(turn).add(centre);b.quaternion.copy(turn).multiply(r.quaternion);}
 function move(b,x,y,z){if(b)b.position.set(rest.get(b).position.x+x,rest.get(b).position.y+y,rest.get(b).position.z+z);}
 function reset(){if(!active)return;active=false;for(const [b,r] of rest){b.position.copy(r.position);b.quaternion.copy(r.quaternion);}}
 // `target` is a world position to look at, or null for idle glances.
 function update(dt,time,{seed=0,lead=0,target=null,talking=false,asleep=false,steady=false}={}){
  active=true;let goal=glance(time,seed);
  if(lead)goal.yaw=goal.yaw*.18-lead;
  if(target){head.worldToLocal(point.copy(target)).sub(rest.get(parts.LEye).position);if(point.y>0){const across=Math.atan2(-point.z,point.y),up=Math.atan2(point.x,Math.hypot(point.y,point.z));if(Math.abs(across)<.75)goal={yaw:THREE.MathUtils.clamp(across,-.45,.45)+goal.yaw*.12,pitch:THREE.MathUtils.clamp(up,-.28,.28)};}}
  const quick=1-Math.exp(-dt*22);yaw+=(goal.yaw-yaw)*quick;pitch+=(goal.pitch-pitch)*quick;
  const closed=asleep?1:steady?0:blinkAmount(time,seed);
  for(const side of ['L','R']){
   const eye=parts[side+'Eye'],centre=rest.get(eye).position;
   turn.setFromAxisAngle(UP,-yaw);pitchTurn.setFromAxisAngle(SIDE,-pitch);eye.quaternion.copy(turn).multiply(pitchTurn).multiply(rest.get(eye).quaternion);
   // Some scans have eyes that would show through a closed lid.
   move(eye,0,-closed*FACE.back,0);
   pivot(parts[side+'EyeBlinkTop'],centre,closed*FACE.lid-pitch*.45*(1-closed));pivot(parts[side+'EyeBlinkBottom'],centre,-closed*FACE.lower-pitch*.15);
   const out=side==='L'?1:-1;move(parts[side+'MouthCorner'],.0022,-.0008,out*.0018);move(parts[side+'Caninus'],.0008,0,out*.0004);move(parts[side+'Cheek'],.0012,.0004,0);move(parts[side+'InnerEyebrow'],.0009,0,0);
  }
  if(parts.MJaw){const r=rest.get(parts.MJaw);turn.setFromAxisAngle(SIDE,talking?speech(time,seed)*FACE.jaw:0);parts.MJaw.quaternion.copy(turn).multiply(r.quaternion);}
 }
 return {update,reset,parts,rest};
}
// How far the lids and jaw turn, in radians.
export const FACE={lid:.82,lower:.14,jaw:.17,back:.003};
