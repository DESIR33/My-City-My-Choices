import {MODELS,CROWD_ADULTS,CROWD_CHILDREN} from './character-roster.js';
import {MAPLE_STREETS,NORTH_CITY,COAST_CITY} from './world-rules.js';
import {SIGNAL_CYCLE,vehicleSignalState,pedestrianSignalState} from './traffic-signals.js';
import {pedestrianStepClear} from './traffic-safety.js';

// People walking the sidewalks. Paths come from the street constants, the pavement
// actually laid and the live signal controllers, so there is no second map to maintain.
// One body per model: a pool of the whole roster is also what keeps twins apart.
// `mobile` matches the eight people models a phone loads (CROWD_LIMITS).
export const WALKER_LIMITS=Object.freeze({desktop:13,mobile:8});
export const WALKER_RADIUS=Object.freeze({desktop:58,mobile:45});
const PARTY=new Set(['fp02']);
export function streetModels({adults=Infinity,children=Infinity}={}){
 return [...CROWD_ADULTS.slice(0,adults),...CROWD_CHILDREN.slice(0,children)].filter(k=>!PARTY.has(k));
}
export function walkingSpeed(model){
 const list=MODELS[model].child?CROWD_CHILDREN:CROWD_ADULTS,t=(list.indexOf(model)*5%list.length)/list.length;
 return MODELS[model].child?.95+t*.15:1.18+t*.34;
}

// `side` is the middle of the pavement, measured from the middle of the road.
const GRIDS=[{xs:MAPLE_STREETS,zs:MAPLE_STREETS,side:9},{xs:NORTH_CITY.avenues,zs:NORTH_CITY.streets,side:9.3},{xs:COAST_CITY.avenues,zs:COAST_CITY.streets,side:9.3}];
const CURB=7.5,WAIT=8.2;
export function buildSidewalkNetwork({controllers,paved=()=>true}){
 const nodes=[],signals=new Map(controllers.map(c=>[c.ix+':'+c.iz,c]));
 for(const {xs,zs,side} of GRIDS){
  const at=new Map(),sx=[...xs].sort((a,b)=>a-b),sz=[...zs].sort((a,b)=>a-b),key=(i,j,a,b)=>[i,j,a,b].join();
  sx.forEach((ix,i)=>sz.forEach((iz,j)=>{for(const a of [-1,1])for(const b of [-1,1]){const n={ix,iz,sx:a,sz:b,x:ix+a*side,z:iz+b*side,side,edges:[]};at.set(key(i,j,a,b),n);nodes.push(n);}}));
  const link=(from,to,axis,extra)=>{for(const [p,q] of [[from,to],[to,from]])p.edges.push({from:p,to:q,axis,dir:Math.sign(q[axis]-p[axis]),...extra});};
  const whole=(p,q,axis)=>{const lo=Math.min(p[axis],q[axis])+3,hi=Math.max(p[axis],q[axis])-3;for(let v=lo;v<=hi;v+=2)if(!(axis==='x'?paved(v,p.z):paved(p.x,v)))return false;return true;};
  sx.forEach((ix,i)=>sz.forEach((iz,j)=>{
   for(const b of [-1,1]){const p=at.get(key(i,j,1,b)),q=at.get(key(i+1,j,-1,b));if(q&&whole(p,q,'x'))link(p,q,'x',{kind:'walk'});}
   for(const a of [-1,1]){const p=at.get(key(i,j,a,1)),q=at.get(key(i,j+1,a,-1));if(q&&whole(p,q,'z'))link(p,q,'z',{kind:'walk'});}
   const controller=signals.get(ix+':'+iz);if(!controller)return;
   for(const s of [-1,1]){link(at.get(key(i,j,-1,s)),at.get(key(i,j,1,s)),'x',{kind:'cross',controller,walkAxis:'EW'});link(at.get(key(i,j,s,-1)),at.get(key(i,j,s,1)),'z',{kind:'cross',controller,walkAxis:'NS'});}
  }));
 }
 // Keep only corners on a loop round a block, so nobody ends up pacing a dead end.
 let live=nodes;for(;;){const next=live.filter(n=>n.edges.filter(e=>e.kind==='walk').length>=2);if(next.length===live.length)break;const keep=new Set(next);for(const n of next)n.edges=n.edges.filter(e=>keep.has(e.to));live=next;}
 return {nodes:live,edges:live.flatMap(n=>n.edges)};
}

function randomFrom(seed){let s=seed>>>0||1;return ()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return ((s^s>>>14)>>>0)/4294967296;};}
const BODY=.3,PLAYER_GAP=.8,PEOPLE_GAP=.62,SIGHT=Math.cos(1.05),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

export function createSidewalkWalkers({network,mobile=false,crowd={},make,prepare,actors,obstacles,seed=11}){
 const random=randomFrom(seed),limit=mobile?WALKER_LIMITS.mobile:WALKER_LIMITS.desktop,radius=mobile?WALKER_RADIUS.mobile:WALKER_RADIUS.desktop;
 const walkers=streetModels(crowd).slice(0,limit).map(model=>{const actor=make(model);actor.visible=false;return {model,actor,cruise:walkingSpeed(model),on:false,leg:null};});
 const own=new Set(walkers.map(w=>w.actor)),paths=network.edges.filter(e=>e.kind==='walk');
 let lastPlayer=null,spawnWait=0,fresh=0;
 const other=axis=>axis==='x'?'z':'x';
 // Keep right, a little toward the shops: trees, poles and benches leave that line clear most often.
 function lane(e){
  const o=other(e.axis),road=e.from[o==='x'?'ix':'iz'],s=e.from[o==='x'?'sx':'sz'],right=(e.axis==='x'?1:-1)*e.dir;
  const [middle,half,lo,hi]=e.kind==='cross'?[8.1,.4,CURB+.2,9.6]:[e.from.side+.35,.475,e.from.side-1.3,e.from.side+1.6];
  return {road,s,out:middle+half*right*s,lo,hi};
 }
 // The next leg is chosen on the way, so a turn ends exactly on the new line.
 function choose(e,w,twins){
  const options=e.to.edges.filter(n=>n.to!==e.from).map(n=>{const mid={x:(n.from.x+n.to.x)/2,z:(n.from.z+n.to.z)/2},reach=Math.abs(n.to[n.axis]-n.from[n.axis])/2;
   const near=Math.min(Infinity,...twins.map(t=>Math.hypot(Math.max(0,Math.abs(t[n.axis]-mid[n.axis])-reach),t[other(n.axis)]-mid[other(n.axis)])));
   return {n,near,weight:n.kind==='cross'?(e.kind==='cross'?.02:.45):1};});
  const apart=options.filter(o=>o.near>24),pool=apart.length?apart:[options.reduce((a,b)=>b.near>a.near?b:a)];
  let roll=random()*pool.reduce((t,o)=>t+o.weight,0);return (pool.find(o=>(roll-=o.weight)<=0)||pool.at(-1)).n;
 }
 function setLeg(w,e,twins){
  const l=lane(e),next=choose(e,w,twins),n=lane(next),turning=next.axis!==e.axis;
  // Straight on: change legs at the edge of the crossing. Turning: on the next line itself.
  const end=turning?n.road+n.s*n.out:e.to[e.axis==='x'?'ix':'iz']+e.to[e.axis==='x'?'sx':'sz']*(next.kind==='cross'?WAIT+.35:WAIT+.3);
  w.leg={...e,edge:e,next,...l,end};w.crossing=e.kind!=='cross';w.aim=null;w.think=0;w.stuck=0;w.push=0;
 }
 const outward=(w,p)=>(p[other(w.leg.axis)]-w.leg.road)*w.leg.s;
 function secondsToGreen(axis,phase){for(let t=0;t<=SIGNAL_CYCLE;t+=.25)if(vehicleSignalState(axis,phase+t)==='green')return t;return 0;}
 // Step off only on WALK, and only if the far curb comes before cross traffic is released.
 function mayCross(w,clock,vehicles){
  const {controller,walkAxis,axis,dir}=w.leg,phase=clock+controller.offset,p=w.actor.position;
  if(pedestrianSignalState(walkAxis,phase)!=='walk')return false;
  if((CURB+Math.abs(p[axis]-controller[axis==='x'?'ix':'iz']))/pace(w)+1>secondsToGreen(walkAxis==='EW'?'NS':'EW',phase))return false;
  // A car stopped across the paint means waiting for the next turn, not a walk around it in the road.
  const o=other(axis),from={y:p.y},to={y:p.y},mid=controller[axis==='x'?'ix':'iz'];from[o]=to[o]=w.leg.road+w.leg.s*(CURB+.1);from[axis]=mid-dir*CURB;to[axis]=mid+dir*CURB;
  return pedestrianStepClear(from,to,vehicles,BODY);
 }
 const pace=w=>w.leg.kind==='cross'?Math.max(1.7,w.cruise*1.12):w.cruise;
 // Two people meeting head on squeeze past each other, sooner when they are standing in the road.
 const patience=w=>w.crossing&&w.leg.kind==='cross'?.4:2.5;
 const inside=(p,o,m)=>p.x>o.minX-m&&p.x<o.maxX+m&&p.z>o.minZ-m&&p.z<o.maxZ+m;
 function solids(w){
  const p=w.actor.position;
  return obstacles.filter(o=>!o.vehiclePose&&!o.vehicleOnly&&!o.houseId&&!(o.minY>(p.y||0)+1.9)&&!(o.maxY<(p.y||0)+.12)&&o.minX<p.x+9&&o.maxX>p.x-9&&o.minZ<p.z+9&&o.maxZ>p.z-9);
 }
 function clear(w,from,to,scene,pushy){
  if(w.solids.some(o=>inside(to,o,BODY-.04)&&!inside(from,o,BODY-.04)))return false;
  if(!pedestrianStepClear(from,to,scene.vehicles,BODY))return false;
  const gap=(q,room)=>{const d=Math.hypot(to.x-q.x,to.z-q.z);return d>=room||d>Math.hypot(from.x-q.x,from.z-q.z)+1e-9;};
  if(scene.afoot&&!gap(scene.player,PLAYER_GAP))return false;
  return pushy||scene.people.every(q=>q===w.actor.position||gap(q,PEOPLE_GAP));
 }
 // Pick the free line across the pavement that is closest to where this person wants to be.
 function steer(w,scene){
  const g=w.leg,p=w.actor.position,o=other(g.axis),now=outward(w,p),onRoad=g.kind==='cross'&&Math.abs(p[g.axis]-g.controller[g.axis==='x'?'ix':'iz'])<CURB,lo=onRoad?7.35:g.lo,reach=2.6;
  const blockers=[];
  for(const q of w.solids){const near=g.dir>0?q[g.axis==='x'?'minX':'minZ']-p[g.axis]:p[g.axis]-q[g.axis==='x'?'maxX':'maxZ'],far=near+(g.axis==='x'?q.maxX-q.minX:q.maxZ-q.minZ);if(near<reach&&far>-BODY){const a=(q[o==='x'?'minX':'minZ']-g.road)*g.s,b=(q[o==='x'?'maxX':'maxZ']-g.road)*g.s;blockers.push([Math.min(a,b)-BODY,Math.max(a,b)+BODY]);}}
  const person=(q,room)=>{const d=(q[g.axis]-p[g.axis])*g.dir;if(d>-room&&d<reach+.6){const c=outward(w,q);blockers.push([c-room-.06,c+room+.06]);}};
  if(scene.afoot)person(scene.player,PLAYER_GAP);
  if(w.push<=0)for(const q of scene.people)if(q!==p&&Math.abs(q.x-p.x)<4&&Math.abs(q.z-p.z)<4)person(q,PEOPLE_GAP);
  let best=null,cost=Infinity;
  for(let c=lo;c<=g.hi+1e-6;c+=.1){if(blockers.some(([a,b])=>c>a&&c<b))continue;const price=Math.abs(c-g.out)+Math.abs(c-now)*.6;if(price>=cost)continue;
   const from={x:p.x,y:p.y,z:p.z},to={...from};from[o]=to[o]=g.road+g.s*c;to[g.axis]+=g.dir*reach;if(!pedestrianStepClear(from,to,scene.vehicles,BODY))continue;best=c;cost=price;}
  return best;
 }
 function turnBack(w,twins){
  const e=w.leg.edge,back=e.to.edges.find(n=>n.to===e.from&&n.kind===e.kind);if(back)setLeg(w,back,twins);
 }
 const twinsOf=(w,scene)=>scene.models.filter(a=>a.model===w.model&&a.actor!==w.actor).map(a=>a.actor.position);
 function advance(w,dt,scene){
  const p=w.actor.position,g=w.leg,o=other(g.axis);
  if((w.solidClock-=dt)<=0){w.solidClock=1.5+random();w.solids=solids(w);}
  let go=w.aim!==null;
  if((w.think-=dt)<=0){w.think=.18+random()*.08;w.aim=steer(w,scene);go=w.aim!==null;}
  // Asked again until the foot leaves the curb, so a hold-up at the edge cannot turn into a late start.
  if(g.kind==='cross'){const gap=(g.controller[g.axis==='x'?'ix':'iz']-p[g.axis])*g.dir;if(gap>CURB&&gap<=WAIT+.02){w.crossing=w.aim!==null&&mayCross(w,scene.clock,scene.vehicles);go=w.crossing;}}
  w.speed+=clamp((go?pace(w):0)-w.speed,-dt*6,dt*3.2);
  const target=w.aim??clamp(outward(w,p),g.lo,g.hi),drift=clamp(target-outward(w,p),-dt*.95,dt*.95),left=(g.end-p[g.axis])*g.dir,step=Math.min(w.speed*dt,Math.max(0,left));
  // Someone standing too close gets a step aside.
  const close=scene.afoot&&Math.hypot(p.x-scene.player.x,p.z-scene.player.z)<PLAYER_GAP;
  if(w.stuck>patience(w))w.push=2;w.push-=dt;const pushy=w.push>0,tries=close?[[step,0],[0,.95*dt*(Math.sign(outward(w,p)-outward(w,scene.player))||1)]]:[[step,drift],[step,0],[0,drift]];
  const limitLo=g.kind==='cross'&&w.crossing?7.35:Math.min(g.lo,outward(w,p));let moved=0;
  for(const [along,across] of tries){
   if(!along&&!across)continue;const to={x:p.x,y:p.y,z:p.z};to[g.axis]+=g.dir*along;to[o]=g.road+g.s*clamp(outward(w,p)+across,limitLo,Math.max(g.hi,outward(w,p)));
   if(!clear(w,p,to,scene,pushy))continue;
   const dx=to.x-p.x,dz=to.z-p.z;moved=Math.hypot(dx,dz);p.x=to.x;p.z=to.z;if(moved>dt*.3)w.facing=Math.atan2(dx,dz);break;
  }
  const waiting=g.kind==='cross'&&!w.crossing;if(waiting&&moved<dt*.3)w.facing=g.axis==='x'?g.dir*Math.PI/2:g.dir>0?0:Math.PI;
  const turn=Math.atan2(Math.sin(w.facing-w.actor.rotation.y),Math.cos(w.facing-w.actor.rotation.y));w.actor.rotation.y+=turn*Math.min(1,dt*9);
  if(!waiting&&moved<dt*.3){w.stuck+=dt;w.speed=Math.min(w.speed,.3);}else w.stuck=Math.max(0,w.stuck-dt);
  // Never stroll up to a twin: leave if nobody is looking, otherwise turn round.
  if((w.watch-=dt)<=0){w.watch=1;const twins=twinsOf(w,scene).filter(q=>Math.hypot(q.x-p.x,q.z-p.z)<22);if(twins.length){if(!sees(scene.view,scene.player,p.x,p.z)){hide(w);return;}if(g.kind==='walk'&&twins.some(q=>(q[g.axis]-p[g.axis])*g.dir>0)){turnBack(w,twins);w.watch=5;return;}}}
  if(g.kind==='walk'&&w.stuck>5)turnBack(w,twinsOf(w,scene));
  else if((g.end-p[g.axis])*g.dir<=.01)setLeg(w,g.next,twinsOf(w,scene));
 }
 function sees(view,player,x,z){
  const dx=x-view.x,dz=z-view.z,d=Math.hypot(dx,dz);
  return Math.hypot(x-player.x,z-player.z)<radius*.92&&(d<6||(dx*view.dx+dz*view.dz)/d>SIGHT);
 }
 function hide(w){w.on=false;w.leg=null;w.actor.visible=false;}
 function spawn(w,scene,anywhere){
  const {player,view}=scene,twins=twinsOf(w,scene);
  for(let i=0;i<70;i++){
   const e=scene.near[Math.floor(random()*scene.near.length)],l=lane(e),t=.12+random()*.76,at={y:0};at[e.axis]=e.from[e.axis]+(e.to[e.axis]-e.from[e.axis])*t;at[other(e.axis)]=l.road+l.s*l.out;
   const d=Math.hypot(at.x-player.x,at.z-player.z);if(d>radius||d<(anywhere?7:13)||!anywhere&&sees(view,player,at.x,at.z))continue;
   // Mostly walking toward the player, so the street stays busy where it is watched.
   if((player[e.axis]-at[e.axis])*e.dir<0&&random()<.6)continue;
   // And mostly on the streets that can be seen from here, not behind the next block.
   if(Math.min(Math.abs(at.x-player.x),Math.abs(at.z-player.z))>21&&random()<.75)continue;
   if(twins.some(q=>Math.hypot(q.x-at.x,q.z-at.z)<32)||scene.people.some(q=>Math.hypot(q.x-at.x,q.z-at.z)<4))continue;
   if(obstacles.some(q=>inside(at,q,.5))||!pedestrianStepClear(at,{...at,x:at.x+.01},scene.vehicles,.6))continue;
   const p=w.actor.position;p.set(at.x,p.y||0,at.z);setLeg(w,e,twins);w.on=w.actor.visible=true;w.solidClock=0;w.watch=1;w.solids=[];w.speed=w.cruise;w.facing=e.axis==='x'?e.dir*Math.PI/2:e.dir>0?0:Math.PI;w.actor.rotation.y=w.facing;return true;
  }
  return false;
 }
 // `view` is the camera: position plus its level forward direction.
 function update(dt,{player,view,signalClock,vehicles=[],afoot=true}){
  if(!(dt>0))return;
  const jumped=!lastPlayer||Math.hypot(player.x-lastPlayer.x,player.z-lastPlayer.z)>30;lastPlayer={x:player.x,z:player.z};
  for(const w of walkers)if(w.on&&Math.hypot(w.actor.position.x-player.x,w.actor.position.z-player.z)>radius+(jumped?0:6))hide(w);
  const close=actors.filter(a=>a.visible!==false&&a.position!==player&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<radius+30);
  const scene={player,view,afoot,clock:signalClock,vehicles:vehicles.filter(v=>Math.hypot(v.x-player.x,v.z-player.z)<radius+20),people:close.map(a=>a.position),models:close.map(actor=>({actor,model:actor.userData.character?.model}))};
  for(const w of walkers)if(w.on)advance(w,dt,scene);
  if(jumped)fresh=1.5;fresh-=dt;
  if((spawnWait-=dt)>0)return;spawnWait=fresh>0?0:.3;
  const idle=walkers.filter(w=>!w.on&&prepare(w.actor));if(!idle.length)return;
  scene.near=paths.filter(e=>{const x=clamp(player.x,Math.min(e.from.x,e.to.x),Math.max(e.from.x,e.to.x)),z=clamp(player.z,Math.min(e.from.z,e.to.z),Math.max(e.from.z,e.to.z));return Math.hypot(x-player.x,z-player.z)<radius;});if(!scene.near.length)return;
  spawn(idle[Math.floor(random()*idle.length)],scene,fresh>0);
 }
 return {update,active:()=>walkers.filter(w=>w.on),owns:actor=>own.has(actor),walkers,network};
}
