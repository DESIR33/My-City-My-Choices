import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Curls and a bun that grow from the scalp of the actual head model.
export function hairRandom(seed){let s=seed>>>0;return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}

// Points spread evenly over the part of the head that `isHair(u,v)` marks, measured from the head
// bone in the actor's own space: +y up, +z the way the face looks.
export function scalpRoots(mesh,actor,origin,isHair,count,seed=7){
 const g=mesh.geometry,index=g.index,uv=g.attributes.uv,p=[0,1,2].map(()=>new THREE.Vector3()),faces=[];let total=0;
 const at=(i,v)=>{mesh.getVertexPosition(i,v);return actor.worldToLocal(mesh.localToWorld(v)).sub(origin);};
 for(let i=0;i<index.count;i+=3){
  const id=[index.getX(i),index.getX(i+1),index.getX(i+2)],u=(uv.getX(id[0])+uv.getX(id[1])+uv.getX(id[2]))/3,v=(uv.getY(id[0])+uv.getY(id[1])+uv.getY(id[2]))/3;
  if(!isHair(u,v))continue;
  id.forEach((k,j)=>at(k,p[j]));const a=p[0].clone(),e1=p[1].clone().sub(a),e2=p[2].clone().sub(a),n=e1.clone().cross(e2),area=n.length()/2;
  if(area<1e-9)continue;total+=area;faces.push({a,e1,e2,n:n.normalize(),end:total});
 }
 const random=hairRandom(seed),roots=[];if(!faces.length)return roots;
 for(let i=0,f=0;i<count;i++){
  const target=(i+random())/count*total;while(f<faces.length-1&&faces[f].end<target)f++;
  let s=random(),t=random();if(s+t>1){s=1-s;t=1-t;}const {a,e1,e2,n}=faces[f];
  roots.push({position:a.clone().addScaledVector(e1,s).addScaledVector(e2,t),normal:n.clone()});
 }
 return roots;
}
// Roots on the cap that closes the ponytail opening, so new hair covers the join as well.
export function capRoots(cap,count,seed=3){
 const p=cap.attributes.position,n=cap.attributes.normal,back=[];for(let i=0;i<p.count;i++)if(n.getZ(i)<-.2)back.push(i);
 const random=hairRandom(seed);return Array.from({length:back.length?count:0},()=>{const i=back[Math.floor(random()*back.length)],r=new THREE.Vector3((random()-.5)*.008,(random()-.5)*.008,0);return {position:new THREE.Vector3().fromBufferAttribute(p,i).add(r),normal:new THREE.Vector3().fromBufferAttribute(n,i).normalize()};});
}
export function headTop(mesh,actor,origin){const p=new THREE.Vector3();let top=0;for(let i=0;i<mesh.geometry.attributes.position.count;i++)top=Math.max(top,actor.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,p))).y-origin.y);return top;}

// One mesh of tapered tubes along `paths` ({points,radius,shade}).
export function strandGeometry(paths,sides=4){
 const position=[],normal=[],color=[],flow=[],grain=[],index=[],tangent=new THREE.Vector3(),side=new THREE.Vector3(),up=new THREE.Vector3(),n=new THREE.Vector3();
 for(const {points,radius,shade=1} of paths){
  const base=position.length/3,last=points.length-1;side.set(1,0,0);
  points.forEach((point,i)=>{
   tangent.copy(points[Math.min(last,i+1)]).sub(points[Math.max(0,i-1)]).normalize();
   side.addScaledVector(tangent,-side.dot(tangent));if(side.lengthSq()<1e-6)side.set(0,0,1).addScaledVector(tangent,-tangent.z);side.normalize();up.crossVectors(tangent,side);
   const t=i/last,r=radius*Math.min(1,.28+t*5)*Math.sqrt(Math.max(0,1-Math.pow(t,3))),tone=shade*(.62+.5*t);
   for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2;n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));position.push(point.x+n.x*r,point.y+n.y*r,point.z+n.z*r);normal.push(n.x,n.y,n.z);color.push(tone,tone,tone);flow.push(tangent.x,tangent.y,tangent.z,t*t);grain.push(Math.cos(a),Math.sin(a));}
   if(i)for(let k=0;k<sides;k++){const a=base+(i-1)*sides+k,b=base+(i-1)*sides+(k+1)%sides,c=a+sides,d=b+sides;index.push(a,b,c,b,d,c);}
  });
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setAttribute('hairGrain',new THREE.Float32BufferAttribute(grain,2));g.setAttribute('hairFlow',new THREE.Float32BufferAttribute(flow,4));g.setIndex(index);return g;
}

// Shape the hair in locks. Neighbouring fibres share a fall line and
// separate slightly at the tips. Front locks sweep away from the eyes.
export function ringlets(roots,detail){
 const rng=hairRandom(817),paths=[];
 const top=Math.max(...roots.map(r=>r.position.y));
 const front=Math.max(...roots.map(r=>r.position.z));
 const steps=detail?20:12;
 // Denser, finer strands cover the temples and part without increasing
 // the number of locks under the back of the hairstyle.
 const hairline=roots.filter(({position:p})=>p.z>front-.045&&p.y>top-.077);
 const extra=detail?3:1;
 const groom=roots.slice();
 for(const root of hairline)for(let j=0;j<extra;j++){
  const shift=new THREE.Vector3(rng()-.5,rng()-.5,rng()-.5).multiplyScalar(.012);
  groom.push({position:root.position.clone().add(shift),normal:root.normal});
 }
 for(const {position:p,normal:n} of groom){
  const side=p.x>.016+.009*Math.sin(p.z*42)?1:-1;
  const nearFace=THREE.MathUtils.smoothstep(p.z,front-.064,front-.008);
  const crown=THREE.MathUtils.smoothstep(p.y,top-.091,top-.012);
  const atBack=THREE.MathUtils.smoothstep(front-p.z,.08,.15);
  const sweep=side*(.080+.009*rng())-p.x;
  const reach=(.098+.043*rng())*(1-.15*nearFace+.35*crown);
  const turn=side*(1.38+.64*rng())*Math.PI*2;
  const phase=4.2*Math.sin(54*p.y+23*p.z)+rng()*2.4;
  const wave=.009+.007*rng(),volume=(.013+.011*rng())*(1-.28*nearFace);
  const shade=.62+.46*rng(),width=(detail?.00375:.0072)*(.76+.4*rng());
  const points=[],wisps=[],fine=detail&&rng()<.49;
  const out=n.clone().lerp(new THREE.Vector3(side*.65,.32,-.14),.28).normalize();
  for(let i=0;i<=steps;i++){
   const t=i/steps,arc=Math.sin(t*2.05),angle=phase+turn*t*(.47+.53*t);
   const curl=wave*Math.sin(t*2.38);
   const point=p.clone().addScaledVector(out,-.005+volume*arc);
   point.x+=sweep*(1-.95*atBack)*Math.sin(t*1.83)+curl*Math.cos(angle);
   const lift=crown*(.019+.008*Math.sin(phase))*Math.sin(Math.PI*t**.73);
   point.y+=lift+.016*arc-reach*t*(.31+.63*t)+.48*curl*Math.sin(angle);
   // Blend finer strands into the hairline and curl away at the temple.
   point.x+=nearFace*.011*Math.sin(phase+turn*t)*Math.sin(Math.PI*t);
   point.z+=nearFace*(.014+.009*Math.cos(phase))*Math.sin(Math.PI*t);
   point.z-=t*(.004+nearFace*.011)+curl*Math.sin(angle);
   points.push(point);
   if(fine){
    const spread=width*(.89+.68*t*t);
    wisps.push(point.clone().add(new THREE.Vector3(spread*Math.sin(angle*.8),spread*.45*Math.cos(angle),spread*Math.cos(angle*.8))));
   }
  }
  paths.push({points,radius:width*(1-.21*nearFace),shade,crown:p.y});
  if(fine)paths.push({points:wisps,radius:width*.21,shade:shade*1.15,crown:p.y});
 }
 return paths;
}

// Loose spiral curls: out from the scalp, then down, shorter where they would hang over the face.
export function curlPaths(roots,{segments=20,seed=11,length=.09,coil=.0078,radius=.003,turns:wind=1}={}){
 const random=hairRandom(seed),down=new THREE.Vector3(0,-1,0),axis=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
 const crown=Math.max(...roots.map(r=>r.position.y)),front=Math.max(...roots.map(r=>r.position.z)),back=Math.min(...roots.map(r=>r.position.z));
 return roots.map(({position,normal})=>{
  const forward=THREE.MathUtils.smoothstep((position.z-back)/(front-back),.55,1),low=THREE.MathUtils.clamp((crown-position.y)/.2,0,1);
  const reach=length*(.72+random()*.5)*(1-.38*forward)*(1-.25*low),turns=(1.7+random()*.9)*(reach/length)*wind,phase=random()*Math.PI*2,hand=random()<.5?-1:1,wide=coil*(.8+random()*.5);
  const out=normal.clone().add(new THREE.Vector3((random()-.5)*.5,(random()-.2)*.35,(random()-.5)*.5+.12*forward)).normalize(),points=[];
  for(let i=0;i<=segments;i++){
   const t=i/segments,centre=position.clone().addScaledVector(normal,-.004).addScaledVector(out,reach*(t*.62-.16*t*t)).addScaledVector(down,reach*.62*t*t*(1-.2*forward));
   axis.copy(out).multiplyScalar(1-t).addScaledVector(down,t).normalize();a.set(1,0,0).addScaledVector(axis,-axis.x).normalize();b.crossVectors(axis,a);
   const w=wide*Math.min(1,t*3.5),angle=phase+hand*t*turns*Math.PI*2;points.push(centre.addScaledVector(a,Math.cos(angle)*w).addScaledVector(b,Math.sin(angle)*w));
  }
  return {points,radius:radius*(.8+random()*.45),shade:.78+random()*.4,crown:position.y};
 });
}

// Comb the front hair into the bun. Work on a unit ellipsoid so the
// locks follow the individual scalp and clear the forehead and ears.
export function sweptHair(roots,join,top,detail){
 if(!roots.length)return [];
 const {sin,cos,PI,max}=Math,{smoothstep,lerp}=THREE.MathUtils;
 const size=top/.177;
 const radii=new THREE.Vector3(.07,.084,.093).multiplyScalar(size);
 const centre=new THREE.Vector3(0,top-radii.y,.012*size);
 const samples=roots.map(r=>r.position.clone().sub(centre).divide(radii));
 const random=hairRandom(141),paths=[];
 const count=detail?46:19,steps=detail?22:13;
 for(const side of [-1,1])for(let j=0;j<count;j++){
  const q=(j+.25*random())/count;
  const angle=lerp(.31,side*1.57,q);
  // Find the hairline in this section of the existing colour mask.
  let start=.89;
  for(const p of samples){
   const along=p.x*sin(angle)+p.y*cos(angle);
   const across=p.x*cos(angle)-p.y*sin(angle);
   if(along>0&&Math.abs(across)<.13)start=Math.min(start,Math.atan2(along,p.z));
  }
  start=max(start,.39+.41*q*q);
  const points=[],fine=[];
  const phase=.8*sin(q*22)+random()*.22;
  for(let i=0;i<=steps;i++){
   const t=i/steps,bend=sin(PI*t),gather=smoothstep(t,.68,1);
   const a=angle+side*bend*(.22+.16*sin(PI*q)+.03*phase);
   const v=lerp(start,2.76,t);
   const dir=new THREE.Vector3(sin(a)*sin(v),cos(a)*sin(v),cos(v));
   // Support distance absorbs the scan's uneven crown and part.
   let reach=.9;
   for(const p of samples)reach=max(reach,dir.dot(p));
   const lift=(.076+.025*phase)*sin(PI*Math.sqrt(t))*(1-.45*q);
   const point=dir.clone().multiplyScalar(reach+lift-.124*(1-smoothstep(t,0,.22)))
    .multiply(radii).add(centre).lerp(join,gather);
   points.push(point);
   if(detail)fine.push(point.clone().addScaledVector(dir,size*(.0043+.0011*sin(7*t+phase*3))*(1-gather)));
  }
  const shade=.84+.27*random();
  paths.push({points,radius:size*(detail?.0047:.008),shade});
  if(detail)paths.push({points:fine,radius:size*.00072,shade:shade*1.28});
 }
 return paths;
}
// Curls as locks: several fine strands wind down together around one spiral, a little out of step with each other,
// with a few loose ones. That is what separates curls from single thick tubes.
export function lockPaths(roots,{strands=6,segments=15,seed=11,length=.094,coil=.0082,width=.0017,turns:wind=1}={}){
 const random=hairRandom(seed),guides=curlPaths(roots,{segments,seed,length,coil,radius:width,turns:wind}),paths=[],push=new THREE.Vector3(),along=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
 guides.forEach((guide,g)=>{
  const tone=.72+random()*.5,warm=.94+random()*.14,last=guide.points.length-1;
  for(let s=0;s<strands;s++){
   const loose=s===strands-1&&g%3===0,angle=s/strands*Math.PI*2+random()*.9,spread=width*(loose?3.4:1.05+random()*.7),slip=random()*.12,cut=loose?1:.84+random()*.16,points=[];
   for(let i=0;i<=last;i++){
    const t=i/last*cut,f=t*last,k=Math.min(last-1,Math.floor(f)),point=guide.points[k].clone().lerp(guide.points[k+1],f-k);
    along.copy(guide.points[k+1]).sub(guide.points[k]).normalize();a.set(1,0,0).addScaledVector(along,-along.x).normalize();b.crossVectors(along,a);
    const turn=angle+t*(2.2+slip*8),r=spread*(.45+Math.min(1,t*3))*(loose?1+t:1.15-.45*t);push.copy(a).multiplyScalar(Math.cos(turn)*r).addScaledVector(b,Math.sin(turn)*r);points.push(point.add(push));
   }
   paths.push({points,radius:width*(loose?.5:.8+random()*.4),shade:tone*(.86+random()*.28),warm,crown:guide.crown});
  }
 });
 return paths;
}
// Flat strands lying on the surface of the hair, two triangles a step. Their normals fan out across the width, so
// each one still shades like something round, and `flow` carries its direction for the shine.
export function ribbonGeometry(paths,centre=new THREE.Vector3(0,.09,-.01)){
 const position=[],normal=[],color=[],flow=[],index=[],t=new THREE.Vector3(),out=new THREE.Vector3(),side=new THREE.Vector3(),n=new THREE.Vector3();
 for(const {points,radius,shade=1,warm=1} of paths){
  const base=position.length/3,last=points.length-1;
  points.forEach((p,i)=>{
   t.copy(points[Math.min(last,i+1)]).sub(points[Math.max(0,i-1)]).normalize();out.copy(p).sub(centre).normalize();side.crossVectors(t,out);if(side.lengthSq()<1e-5)side.set(1,0,0);side.normalize();out.crossVectors(side,t).normalize();
   const k=i/last,w=radius*Math.min(1,.6+k*3)*(1-Math.pow(k,4)*.85),tone=shade*(.34+.72*Math.pow(k,.7));
   for(const e of [-1,1]){position.push(p.x+side.x*w*e,p.y+side.y*w*e,p.z+side.z*w*e);n.copy(out).addScaledVector(side,e*.95).normalize();normal.push(n.x,n.y,n.z);color.push(tone*warm,tone,tone*(2-warm));flow.push(t.x,t.y,t.z);}
   if(i){const a=base+i*2;index.push(a-2,a-1,a,a-1,a+1,a);}
  });
 }
 const g=new THREE.BufferGeometry();for(const [name,list] of [['position',position],['normal',normal],['color',color],['flow',flow]])g.setAttribute(name,new THREE.Float32BufferAttribute(list,3));g.setIndex(index);return g;
}

// A wound bun: ropes of hair spiralling over a flattened ball behind the crown.
export function bunPaths(centre,{size=.042,strands=30,segments=26,seed=5,rope=.135,loose=0}={}){
 const random=hairRandom(seed),axis=new THREE.Vector3(0,.45,-1).normalize(),x=new THREE.Vector3(1,0,0),y=new THREE.Vector3().crossVectors(axis,x),paths=[];
 for(let s=0;s<strands;s++){
  const start=s/strands*Math.PI*2+loose*(random()-.5)*.35,layer=.93+random()*.1+loose*(random()-.35)*.12,wander=loose*(random()-.5),points=[];
  for(let i=0;i<=segments;i++){const t=i/segments,theta=.12+t*2.1,angle=start+t*2.6+Math.sin(t*5+s)*.06+wander*Math.sin(t*3.1+start)*.9,r=size*layer*Math.sin(theta);points.push(centre.clone().addScaledVector(axis,size*.78*Math.cos(theta)).addScaledVector(x,Math.cos(angle)*r).addScaledVector(y,Math.sin(angle)*r));}
  paths.push({points:points.reverse(),radius:size*rope*(.85+random()*.3),shade:.8+random()*.35});
 }
 return paths;
}

// Covers the opening that the original ponytail leaves when another style replaces it.
export function tailCap(mesh,actor,origin){
 const uv=mesh.geometry.attributes.uv,box=new THREE.Box3(),p=new THREE.Vector3();
 for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);if(v>.09&&v<.26&&(u<.07||u>.93))box.expandByPoint(actor.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,p))).sub(origin));}
 if(box.isEmpty())return null;
 const g=new THREE.SphereGeometry(1,20,14),size=box.getSize(p);g.scale(size.x*.62+.004,size.y*.62+.004,.011).rotateX(-.35);const c=box.getCenter(new THREE.Vector3());g.translate(c.x,c.y,c.z+.004);
 const n=g.attributes.position.count;g.setAttribute('hairGrain',new THREE.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('hairFlow',new THREE.BufferAttribute(new Float32Array(n*4),4));
 const color=new Float32Array(n*3).fill(.72);g.setAttribute('color',new THREE.BufferAttribute(color,3));return g;
}

// Filter the measured head turn and vertical motion into a small displacement
// at the ends of the locks. Hair roots stay sewn to the scalp (hairFlow.w=0).
export function curlMotion(offset){
 let yaw,height,vertical=0;
 return (dt,heading,y,pace,enabled)=>{
  if(!enabled||yaw===undefined||dt>.2||Math.abs(y-height)>.14){
   yaw=heading;height=y;vertical=0;offset.set(0,0,0);
   return;
  }
  if(dt<=0)return;
  const delta=heading-yaw,rate=Math.atan2(Math.sin(delta),Math.cos(delta))/dt;
  const lift=(y-height)/dt;
  const {damp,clamp}=THREE.MathUtils;
  vertical=damp(vertical,clamp(-lift*.024,-.008,.008),18,dt);
  offset.x=damp(offset.x,clamp(-.003*rate,-.011,.011),11,dt);
  offset.y=damp(offset.y,vertical,16,dt);
  offset.z=damp(offset.z,-.002*clamp(pace,0,4),9,dt);
  yaw=heading;height=y;
 };
}

// A satin bow for the side of the head: two loops, a knot and two tails in one mesh. Drawn in metres on an adult head.
export function hairBow(){
 const parts=[],add=(g,x,y,rz)=>{const n=g.toNonIndexed();n.deleteAttribute('uv');n.rotateZ(rz);n.translate(x,y,0);parts.push(n);};
 for(const side of [-1,1]){
  const loop=new THREE.SphereGeometry(.03,14,10);loop.scale(1.2,.72,.42);const p=loop.attributes.position;for(let i=0;i<p.count;i++){const t=side*p.getX(i)/.036;p.setY(i,p.getY(i)*(.55+.45*Math.max(-1,t)));}
  loop.computeVertexNormals();add(loop,side*.036,.004,side*.18);
  const tail=new THREE.BoxGeometry(.017,.055,.004,1,3,1);add(tail,side*.015,-.034,side*.32);
 }
 const knot=new THREE.SphereGeometry(.0125,10,8);knot.scale(1,1.1,.95);add(knot,0,0,0);
 const g=mergeGeometries(parts);g.name='Hair bow';return g;
}
