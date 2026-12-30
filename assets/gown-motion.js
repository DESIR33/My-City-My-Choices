import * as THREE from 'three';
import {settleTulle} from './gown-contact.js';
import {drapeCloth} from './gown-cloth.js';

const {sin,cos,max,min,abs,hypot}=Math;
const {smoothstep:fade,clamp,lerp}=THREE.MathUtils;
const V=()=>new THREE.Vector3();
const bands=64;

// Fabric response in seconds and metres. The heavier skirts carry more
// angular momentum. A veil catches more air than its supporting lining.
const cloth={
 emerald:{frequency:8,drag:.032,swing:.252},
 ice:{frequency:11,drag:.051,swing:.266},
 ruby:{frequency:9,drag:.028,swing:.14},
 gold:{frequency:13,drag:.026,swing:.14},
 amethyst:{frequency:10,drag:.045,swing:.224},
 black:{frequency:8,drag:.034,swing:.248}
};

// Independent of camera orbit. Track the wearer's heading and translation
// even across +/- pi. Spring displacement is relative to the pinned waist.
function inertia(actor){
 let fittingWalk=false,yaw=0,twist=0,spin=0,trail=0,trailSpin=0,dx=0,dz=0,vx=0,vz=0;
 const previous=V(),state={floor:{}};
 function reset(){
  yaw=actor.rotation.y;previous.copy(actor.position);
  twist=spin=trail=trailSpin=dx=dz=vx=vz=0;state.reset=true;
 }
 function advance(dt,material,suspended,walk){
  // In the fitting room the walk clip is in place. Reconstruct only
  // the motion needed for inertia, keeping the world transform intact.
  if(fittingWalk!==!!walk){reset();fittingWalk=!!walk;}
  const heading=actor.rotation.y+(walk?.turn??0);
  const distance=(walk?.speed??0)*dt;
  const x=walk?distance*sin(heading):actor.position.x-previous.x;
  const z=walk?distance*cos(heading):actor.position.z-previous.z;
  const delta=heading-yaw;
  const floor=state.floor;
  floor.dx=floor.dz=floor.turn=0;
  if(suspended||hypot(x,z)>=1||dt>.2)reset();
  else if(dt>0){
   previous.copy(actor.position);yaw=heading;
   floor.turn=Math.atan2(sin(delta),cos(delta));
   floor.dx=x*cos(yaw)-z*sin(yaw);
   floor.dz=x*sin(yaw)+z*cos(yaw);
   twist=clamp(twist-floor.turn,-1.12,1.12);
   trail=clamp(trail-floor.turn,-1.24,1.24);
   dx-=x*.32;dz-=z*.32;
   const steps=Math.ceil(dt*120),step=dt/steps,w=material.frequency;
   // Substep sudden turns so slower devices get the same settling time.
   for(let j=0;j<steps;j++){
    // More cloth is carried behind the wearer. The long train takes
    // longer to change angular velocity than the front of the hem.
    const tail=w*.71;
    trailSpin-=step*tail*(tail*trail+1.56*trailSpin);
    trail+=trailSpin*step;
    spin-=step*w*(w*twist+1.37*spin);
    vx-=step*w*(w*dx+1.54*vx);vz-=step*w*(w*dz+1.54*vz);
    twist+=spin*step;dx+=vx*step;dz+=vz*step;
   }
  }
  const limit=min(1,.16/max(.001,hypot(dx,dz)));
  state.x=(dx*cos(yaw)-dz*sin(yaw))*limit;
  state.z=(dx*sin(yaw)+dz*cos(yaw))*limit;
  state.twist=twist;state.spin=spin;state.trail=clamp(trail-twist,-.38,.38);
  return state;
 }
 return {reset,advance};
}

// Soft one-sided contact. The raised edge still clears the collider at
// the transition, without a visible kink where the fabric leaves it.
function positive(x,band){
 if(x<=-band)return 0;
 if(x>=band)return x;
 return (x+band)**2/(4*band);
}

// Area-weighted normals for indexed moving panels. Use the existing
// buffers so a stride never needs temporary vectors or a new geometry.
function updateNormals(geometry,seam){
 const {position,normal}=geometry.attributes,p=position.array,n=normal.array,ix=geometry.index.array;
 n.fill(0);
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
  const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  n[a]+=x;n[a+1]+=y;n[a+2]+=z;
  n[b]+=x;n[b+1]+=y;n[b+2]+=z;
  n[c]+=x;n[c+1]+=y;n[c+2]+=z;
 }
 // The pattern needs two UVs along the zip but a single surface normal.
 if(seam){
  const {widthSegments:w,heightSegments:h}=seam;
  for(let j=0;j<=h;j++){
   const a=j*(w+1)*3,b=a+w*3;
   for(let i=0;i<3;i++)n[a+i]=n[b+i]=n[a+i]+n[b+i];
  }
 }
 for(let i=0;i<n.length;i+=3){
  const x=n[i],y=n[i+1],z=n[i+2],inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
  n[i]=x*inv;n[i+1]=y*inv;n[i+2]=z*inv;
 }
 normal.needsUpdate=true;
}

export function gownMotion(actor,data,joint,size){
 const spring=inertia(actor),inverse=new THREE.Matrix4(),tilt=new THREE.Quaternion();
 const target=V(),turn=new THREE.Quaternion(),axis=V();
 const direction=V(),parent=new THREE.Quaternion(),identity=new THREE.Quaternion();
 const rings=Array.from({length:bands+1},()=>({}));
 const arms=['L_','R_'].map((side,i)=>({
  upper:joint(side+'UpperArm'),elbow:joint(side+'Forearm'),hand:joint(side+'Hand'),tip:joint(side+'Finger22'),
  bend:new THREE.Quaternion(),joint:V(),shoulder:V(),sign:i===0?1:-1,original:new THREE.Quaternion(),palm:V(),finger:V(),foot:V(),toe:V(),
  wristRotation:new THREE.Quaternion(),
  fingers:[1,2,3,4].flatMap(digit=>['','1','2'].map((suffix,segment)=>({
   bone:joint(side+'Finger'+digit+suffix),digit,segment,rest:new THREE.Quaternion()
  }))).filter(f=>f.bone),
  ankle:joint(side+'Foot'),end:joint(side+'Toe0')
 }));
 let adjusted=false;
 function release(){
  if(adjusted)for(const arm of arms){
   arm.upper.quaternion.copy(arm.original);
   arm.elbow.quaternion.copy(arm.bend);
   arm.hand.quaternion.copy(arm.wristRotation);
   for(const finger of arm.fingers)finger.bone.quaternion.copy(finger.rest);
  }
  adjusted=false;
 }
 function pose(root,material,gesture){
  const time=gesture?.slot==='walk'?2:gesture?.time??2;
  const speed=gesture?.speed??data.speed;
  const adjusting=fade(time,0,.4)*(1-fade(time,.59,1.05));
  inverse.copy(actor.matrixWorld).invert();
  const read=(bone,out)=>out.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse).sub(root.position);
  if(!data.seated&&!data.resting&&!data.riding&&(!data.activity||data.activity.type==='idle')){
   for(const arm of arms){
    const {upper,elbow,original,bend,sign}=arm;
    original.copy(upper.quaternion);bend.copy(elbow.quaternion);
    const shoulder=read(upper,arm.shoulder),joint=read(elbow,arm.joint);
    const wrist=read(arm.hand,arm.palm),tip=read(arm.tip,arm.finger);
    // Preserve the clip's elbow bend and twist. Open each arm just
    // enough for the skirt, with extra ease at a hip bow or cape.
    const forward=clamp(wrist.z/size+.03*(1-fade(speed,0,1.4)),-.18,.24);
    const running=fade(speed,2.8,3.9);
    const bow=material===cloth.black&&sign>0;
    const cape=material===cloth.gold;
    const ease=bow?.293:cape?.234:max(.219,material.swing);
    const x=sign*size*(ease-.11*abs(forward)+running*.019);
    const z=(bow?min(-.008,forward):cape?max(-.028,forward):forward)*size;
    const lift=running*.047*size;
    // Limit the inward reach of the fingers during the run clip.
    const clearance=max(0,(x-wrist.x)*sign,(x-tip.x)*sign-.01*size);
    const extension=min(.19*size,clearance);
    const offset=axis.set(sign*extension*.54,-lift,(z-wrist.z)*(bow?1.14:.64)-.024*size*(1-running));
    const from=target.subVectors(joint,shoulder).normalize();
    const to=direction.subVectors(joint,shoulder).add(offset).normalize();
    aim(upper,from,to,1-adjusting);
    elbow.updateWorldMatrix(true,true);
    read(elbow,joint);read(arm.hand,wrist);read(arm.tip,tip);
    from.subVectors(wrist,joint).normalize();
    to.set(sign*max(abs(x),sign*wrist.x,sign*wrist.x+sign*(x-tip.x)*.65),wrist.y,z).sub(joint);
    to.y=min(to.y,-.06*size);
    aim(elbow,from,to.normalize(),1-adjusting);
    // Let the wrist follow the forearm swing. Relax the index finger
    // first and curl the outer fingers progressively toward the palm.
    arm.wristRotation.copy(arm.hand.quaternion);
    const swing=clamp(forward*3,-.48,.48);
    arm.hand.rotateZ(-.046-.065*swing-.052*adjusting);
    arm.hand.rotateY(sign*(.042+.066*swing));
    for(const {bone,digit,segment,rest} of arm.fingers){
     rest.copy(bone.quaternion);
     const curl=(digit-2.5)*.036+.036*running-.061*adjusting-.026*swing;
     bone.rotateZ(curl*(segment===1?1:.58));
     if(!segment)bone.rotateY(sign*(2.5-digit)*.017);
    }
   }
   adjusted=true;actor.updateMatrixWorld(true);
  }
  for(const arm of arms){
   read(arm.hand,arm.palm);read(arm.tip,arm.finger);
   read(arm.ankle,arm.foot);read(arm.end,arm.toe);
  }
 }
 function aim(bone,from,to,amount){
  actor.getWorldQuaternion(turn);
  bone.parent.getWorldQuaternion(parent).invert().multiply(turn);
  from.applyQuaternion(parent);to.applyQuaternion(parent);
  turn.setFromUnitVectors(from,to).slerp(identity,1-amount);
  bone.quaternion.premultiply(turn);
 }
 // Project the cloth to the outside of the moving footwear. A support
 // plane for each ray encloses both shoes, even with a twisted hem.
 function shoeLimit(x,z,y,arm){
  const {foot,toe}=arm;
  const gap=max(0,y-max(foot.y,toe.y)-.036*size);
  return max(x*foot.x+z*foot.z+.109*size,x*toe.x+z*toe.z+.108*size)-gap*gap*6/size;
 }
 // Wrist-to-fingertip capsule. Press folds in on the side of the hand
 // nearest the body. The soft surround spreads the compression.
 function press(x,y,z,{palm,finger,sign}){
  const dy=finger.y-palm.y,dz=finger.z-palm.z;
  const t=clamp(((y-palm.y)*dy+(z-palm.z)*dz)/max(.0001,dy*dy+dz*dz),0,1);
  const h=y-palm.y-t*dy,b=z-palm.z-t*dz;
  const distance=h*h+b*b;
  if(distance>.064*size*size)return x;
  const limit=sign*lerp(palm.x,finger.x,t)-size*(.056-.014*t)
    +max(0,distance-.0036*size*size)*9/size;
  return x-sign*positive(sign*x-limit,.048*size);
 }

 // The low side of the sash wraps around the upper arm. Fit a rounded
 // sleeve around the animated arm axis in the same frame as the cut.
 const socket=V(),elbow=V();
 function fitSash({geometry,cut,band,fan},root,lag){
  const read=(bone,v)=>v.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse)
   .sub(root.position).applyQuaternion(tilt).divide(root.scale);
  read(arms[1].upper,socket);read(arms[1].elbow,elbow);
  // A running backswing shortens the vertical distance to the elbow.
  // Gather the sash above the bend instead of extending it down the
  // forearm. Stay at the original height on a relaxed arm.
  const span=max(.09,socket.y-elbow.y);
  const gather=positive(.206-span,.012)/.206;
  const p=geometry.attributes.position,a=p.array;
  for(let i=0;i<cut.length;i+=3){
   const x=cut[i],y=cut[i+1],z=cut[i+2];
   if(i>=3*band&&i<3*(band+fan)){
    // Only the free edge can flex. The gathered base stays attached.
    const tip=fade(hypot(x-.084,y-.226),.014,.2);
    a[i]=x+tip*(.04*lag.x+.004*lag.twist);
    a[i+2]=z+tip*(.05*lag.z+.012*lag.twist);
   }else if(x<-.074){
    const height=y+max(0,socket.y-y)*gather*fade(-x,.084,.164);
    a[i+1]=height;
    const t=clamp((socket.y-height)/span,0,1);
    const cx=lerp(socket.x,elbow.x,t),cz=lerp(socket.z,elbow.z,t);
    const weight=fade(-x,.074,.175);
    const side=fade(-x,.103,.17);
    const left=x+side*(cx+.135),front=z+weight*(cz-.026);
    const dx=left-cx,dz=front-cz,r=max(.0001,hypot(dx,dz));
    const lift=positive(.064-r,.012)*weight/r;
    a[i]=left+lift*dx;a[i+2]=front+lift*dz;
   }
  }
  p.needsUpdate=true;
  updateNormals(geometry);
 }

 function update(active,dt,gesture,waist,kneeL,kneeR){
  const {root,panels,style}=active,material=cloth[style];
  const seated=data.seated||data.riding,rest=data.resting;
  pose(root,material,gesture);
  const lag=spring.advance(dt,material,seated||rest,gesture?.slot==='walk'?gesture:null);

  const stride=clamp((kneeL.z-kneeR.z)/size,-.55,.55);
  const drop=root.position.y-.006;
  // On narrow cuts carry the leading foot's displacement up to the
  // knee. This lets the folds advance together before the contact pass.
  const wide=style==='emerald'||style==='ice';
  const stepOut=wide?0:max(0,max(arms[0].toe.z,arms[1].toe.z)-.19*size);
  const stepBack=wide?0:max(0,-min(arms[0].foot.z,arms[1].foot.z)-.126*size);
  tilt.copy(root.quaternion).invert();
  if(active.shoulder)fitSash(active.shoulder,root,lag);
  // Sample a continuum of twists from the fixed waist to the trailing
  // hem. These support the cloth solver through large steps and turns.
  for(let j=0;j<=bands;j++){
   const t=j/bands,row=rings[j];
   const lagAngle=(lag.twist-.068*lag.spin*(1-t))*t*t;
   const a=lagAngle+stride*.24*sin(t*2.4);
   row.c=cos(a);row.s=sin(a);
   const train=a+lag.trail*t*t*t;
   row.tc=cos(train);row.ts=sin(train);
   row.dx=lag.x*t*t+stride*.046*sin(t*3.1)*size;
   row.dz=lag.z*t*t-material.drag*abs(stride)*t;
   row.lift=min(.054,(abs(lagAngle)*.032+abs(stride)*.041))*sin(t*Math.PI);
   row.reach=(.24+.76*t)*fade(t,.25,.76);
   row.billow=1+min(.107,lag.spin**2*.004)*t*t;
  }
  // Drive the low-resolution cloth and the original cut with the same
  // stride. In the solver, one metre is one pattern metre on every rig.
  function guide(x,y,z,out,i,cape){
   if(y>=0){out[i]=x;out[i+1]=y;out[i+2]=z;return;}
   const t=min(1,-y/.83),k=t*bands,j=min(bands-1,k|0),f=k-j;
   const row=rings[j],next=rings[j+1];
   const sweep=fade(-z,.035,.61);
   const c=lerp(lerp(row.c,next.c,f),lerp(row.tc,next.tc,f),sweep);
   const s=lerp(lerp(row.s,next.s,f),lerp(row.ts,next.ts,f),sweep);
   const scale=lerp(row.billow,next.billow,f);
   out[i]=(c*x+s*z)*scale+lerp(row.dx,next.dx,f)/size;
   out[i+1]=(-drop*t+lerp(row.lift,next.lift,f))/size;
   const knee=max(0,lerp(kneeR.z,kneeL.z,fade(x,-.13,.13))-waist.z);
   const advance=knee*.63*fade(z,0,.12)*sin(Math.PI*t);
   // Foot reach acts on the skirt. Pulling an already trailing cape
   // by the same amount stretches the train on every backswing.
   const reach=wide||cape?0:lerp(row.reach,next.reach,f)*(stepOut*fade(z,.01,.19)-stepBack*fade(-z,.01,.22));
   out[i+2]=(c*z-s*x)*scale+(lerp(row.dz,next.dz,f)+advance+reach)/size;
  }
  active.simulate??=drapeCloth(active);
  lag.floor.dx/=size;lag.floor.dz/=size;
  active.simulate(dt,-drop/size,guide,lag.reset,lag.floor);
  lag.reset=false;
  // The lining is sewn first. Save its pose in pattern metres before
  // applying the same shoe and hand constraints to the whole stack.
  const support=active.support??=new Float32Array(panels[0].cut.length);
  const lining=panels[0];
  for(const {p,cut,drift,geometry,sheet,contact,attached} of panels){
   if(attached)continue;
   const a=p.array;
   for(let i=0;i<a.length;i+=3){
    const x=cut[i],y=cut[i+1],z=cut[i+2];
    if(y>=0){
     if(sheet==='lining'){support[i]=x;support[i+2]=z;}
     continue;
    }
    if(rest){a[i]=x*.62;a[i+1]=y;a[i+2]=z*.46;continue;}
    const t=min(1,-y/.83),follow=fade(t,.025,.69);
    guide(x,y,z,a,i,sheet==='cape');
    a[i]+=drift[i];a[i+2]+=drift[i+2];
    if(sheet==='lining'){support[i]=a[i];support[i+2]=a[i+2];}
    if(contact)contact(a,i,support,.006);
    let px=a[i]*size,py=(a[i+1]+drift[i+1])*size,pz=a[i+2]*size;
    if(seated){
     px=x*size*.69;pz=z*.58*size+min(.36*size,kneeL.z-waist.z)*follow;
    }else if(t>.36){
      const length=Math.sqrt(px*px+pz*pz)||1,nx=px/length,nz=pz/length;
      const boundary=max(shoeLimit(nx,nz,py,arms[0]),shoeLimit(nx,nz,py,arms[1]));
      // Preserve radial ordering through contact so lining, flounces
      // and overlay cannot all collapse onto the same shoe surface.
      const spacing=wide?0:.12*max(0,length-.14*size);
      const extra=positive(boundary-length+spacing,.044*size);
      px+=nx*extra;pz+=nz*extra;
    }
    // Blend the torso basis out in actor space before testing contact.
    if(follow<1){
     target.set(x*root.scale.x,y*root.scale.y,z*root.scale.z).applyQuaternion(root.quaternion);
     px=lerp(target.x,px,follow);py=lerp(target.y,py,follow);pz=lerp(target.z,pz,follow);
    }
    if(!seated&&t<.62){
     const pressed=press(px,py,pz,arms[px>0?0:1]);
     px=lerp(px,pressed,fade(t,0,.096));
    }
    target.set(px,max(-drop,py),pz).applyQuaternion(tilt).divide(root.scale);
    a[i]=target.x;a[i+1]=target.y;a[i+2]=target.z;
   }
   if(sheet==='veil'&&!rest&&!seated){
    const {widthSegments,heightSegments}=lining.patterns[0];
    settleTulle(lining.p.array,a,widthSegments,heightSegments);
   }
   p.needsUpdate=true;
   if(geometry&&sheet!=='lining')updateNormals(geometry,sheet==='veil'?lining.patterns[0]:null);
  }
  if(active.followOrchids){
   active.followOrchids();
   for(const panel of panels)if(panel.attached){
    panel.p.needsUpdate=true;
    updateNormals(panel.geometry);
   }
  }
  updateNormals(lining.geometry,lining.patterns[0]);
 }
 return {update,release,reset:spring.reset};
}
