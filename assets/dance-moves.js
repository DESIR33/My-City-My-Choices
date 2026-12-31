// Dance moves for any body, on top of its standing clip. The feet are placed on the floor and the legs follow,
// so nobody slides. Every move ends where it began, so dancers never wander into the furniture.
import * as THREE from 'three';
export const MOVE_SECONDS=1.16; // Two beats of the hall's tune; see city-audio.js.
const {sin,cos,PI,max,min}=Math,V=()=>new THREE.Vector3(),ease=THREE.MathUtils.smoothstep,out=u=>ease(u,0,.3)*(1-ease(u,.7,1)),lift=u=>u<.3?sin(PI*u/.3):u>.7?sin(PI*(u-.7)/.3):0;
const world=new THREE.Quaternion(),turn=new THREE.Quaternion(),still=new THREE.Quaternion(),a=V(),b=V(),c=V(),up=new THREE.Vector3(0,1,0);
// Turns `bone` in world space so that `child` ends up in direction `to`.
function aim(bone,child,to,weight=1){
 bone.getWorldPosition(a);child.getWorldPosition(b).sub(a).normalize();turn.setFromUnitVectors(b,c.copy(to).normalize());if(weight<1)turn.slerp(still,1-weight);
 bone.parent.getWorldQuaternion(world);bone.quaternion.premultiply(world.clone().invert().multiply(turn).multiply(world));bone.updateWorldMatrix(false,true);
}
// Starts `moves` for everyone at once, after the last of them is done with their own step.
export function together(dancers,moves,wait=0){const last=max(...dancers.map(d=>d.remaining));for(const d of dancers)d.add(moves,wait+last-d.remaining);}
export function createDancer(actor,{source,visual}){
 const find=(side,part)=>{let found=null;source.traverse(o=>{if(o.isBone&&o.name.replaceAll('_',' ').endsWith(' '+(side?side+' ':'')+part))found??=o;});return found;};
 const legs=['L','R'].map(s=>({thigh:find(s,'Thigh'),calf:find(s,'Calf'),foot:find(s,'Foot')})),arms=['L','R'].map(s=>({upper:find(s,'UpperArm'),fore:find(s,'Forearm'),hand:find(s,'Hand')})),spine=find('','Spine1')||find('','Spine');
 if([...legs,...arms].some(o=>Object.values(o).some(x=>!x)))return null;
 const kept=[...legs.flatMap(l=>[l.thigh,l.calf,l.foot]),...arms.flatMap(x=>[x.upper,x.fore]),...(spine?[spine]:[])].map(bone=>({bone,q:new THREE.Quaternion()}));let changed=false;
 const home={x:actor.position.x,z:actor.position.z,turn:actor.rotation.y},queue=[];actor.updateMatrixWorld(true);
 const size=actor.getWorldScale(V()).y,feet=legs.map(l=>actor.worldToLocal(l.foot.getWorldPosition(V())).multiplyScalar(size)),floor=actor.position.y;
 // Shoulder width apart, whatever the standing clip was doing.
 feet.forEach((f,i)=>{const s=Math.sign(f.x)||(i?-1:1);f.x=s*max(.075,min(.11,Math.abs(f.x)));f.z=max(-.05,min(.05,f.z));});
 let now=null,t=0,arm=0,beat=0;
 return {
  home,
  // `wait` lets the first move start on the beat.
  add(moves,wait=0){for(const [i,move] of [moves].flat().entries())queue.push({move,wait:i?0:wait});},
  get current(){return now?.move??null;},get remaining(){return (queue.length+(now?1:0))*MOVE_SECONDS-t+(queue[0]?.wait>0?queue[0].wait:0);},get left(){return queue.length+(now?1:0);},get busy(){return !!now||queue.length>0;},clear(){queue.length=0;},
  release(){if(!changed)return;for(const {bone,q} of kept)bone.quaternion.copy(q);changed=false;},
  // Call after the standing clip has posed the body.
  pose(dt){
   beat+=dt;if(now)t+=dt;if(now&&t>=MOVE_SECONDS){t-=MOVE_SECONDS;now=null;}
   if(!now&&queue.length){if(queue[0].wait>0){queue[0].wait-=dt;t=0;}else now=queue.shift();}if(!now)t=0;
   const move=now?.move,u=now?t/MOVE_SECONDS:0,wave=sin(PI*u),side=move==='right'?1:move==='left'?-1:0,spin=move==='twirl'?2*PI*ease(u,.04,.96):0;
   for(const k of kept)k.q.copy(k.bone.quaternion);changed=true;arm=THREE.MathUtils.damp(arm,1,5,dt);
   // Left and right are the viewer's: dancers face the camera.
   actor.position.x=home.x+side*.17*wave*cos(home.turn);actor.position.z=home.z-side*.17*wave*sin(home.turn);actor.rotation.y=home.turn+spin;
   const dip=move==='dip'?.15*wave:0,drop=.012+.008*sin(beat*2*PI/(MOVE_SECONDS/2))+(side?.045*wave:0)+(spin?.02*wave:0)+dip;visual.position.y-=drop/size;actor.updateMatrixWorld(true);
   if(spine&&dip){a.set(1,0,0).applyQuaternion(actor.quaternion);turn.setFromAxisAngle(a,.32*wave);spine.parent.getWorldQuaternion(world);spine.quaternion.premultiply(world.clone().invert().multiply(turn).multiply(world));spine.updateWorldMatrix(false,true);}
   legs.forEach((leg,i)=>{
    const f=feet[i],lead=side&&Math.sign(f.x)===side,at=V().copy(f);let high=0;
    if(lead){at.x+=side*.34*out(u);high=.06*lift(u);}
    if(move==='dip'&&i===1){at.z-=.2*out(u);high=.04*lift(u);}
    if(spin)high=.05*max(0,sin(4*PI*u+i*PI));
    at.applyAxisAngle(up,actor.rotation.y);at.x+=home.x;at.z+=home.z;at.y=floor+f.y+high;
    const flat=leg.foot.getWorldQuaternion(new THREE.Quaternion()),hip=leg.thigh.getWorldPosition(V()),knee=leg.calf.getWorldPosition(V()),ankle=leg.foot.getWorldPosition(V()),l1=hip.distanceTo(knee),l2=knee.distanceTo(ankle);
    const way=at.clone().sub(hip),reach=min(way.length(),(l1+l2)*.999);way.normalize();
    const along=(l1*l1-l2*l2+reach*reach)/(2*reach),bend=Math.sqrt(max(0,l1*l1-along*along)),pole=V().set(0,0,1).applyAxisAngle(up,actor.rotation.y);pole.addScaledVector(way,-pole.dot(way)).normalize();
    const to=hip.clone().addScaledVector(way,along).addScaledVector(pole,bend);
    aim(leg.thigh,leg.calf,to.clone().sub(hip));aim(leg.calf,leg.foot,hip.addScaledVector(way,reach).sub(leg.calf.getWorldPosition(V())));
    leg.foot.parent.getWorldQuaternion(world);leg.foot.quaternion.copy(world.invert().multiply(flat));leg.foot.updateWorldMatrix(false,true);
   });
   // Hands out to the sides: low as if holding a skirt, higher in a twirl.
   const open=.5+(spin?.6*wave:0)+(dip?.22*wave:0);
   arms.forEach(({upper,fore,hand},i)=>{const s=Math.sign(feet[i].x),to=(x,z)=>V().set(s*sin(x),-cos(x),z).applyAxisAngle(up,actor.rotation.y);aim(upper,fore,to(open,.12),arm);aim(fore,hand,to(open*.75+(spin?.5*wave:0),.38),arm);});
  }
 };
}
