// Working with your own hands: a first-person mode shared by Maple Cafe, Maple Bakery and Maple Market.
// The player walks behind the counter, looks around, and taps the real things in the room to pick up, fill, place and
// serve them. A shop hands in a session: where one may stand, what can be used right now, and what to guide to.
// Nothing here knows about recipes, money or saves.
import * as THREE from 'three';
const EYE=1.66,REACH=1.75,WALK=2.3,RADIUS=.15;
const within=(r,x,z)=>x>=r.minX-1e-6&&x<=r.maxX+1e-6&&z>=r.minZ-1e-6&&z<=r.maxZ+1e-6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const onFloor=(floor,x,z)=>floor.some(r=>within(r,x,z));
// One step, sliding along the edge of the floor.
export function stepOn(floor,p,dx,dz){
 if(onFloor(floor,p.x+dx,p.z+dz))return {x:p.x+dx,z:p.z+dz};if(onFloor(floor,p.x+dx,p.z))return {x:p.x+dx,z:p.z};if(onFloor(floor,p.x,p.z+dz))return {x:p.x,z:p.z+dz};return {x:p.x,z:p.z};
}
export function nearestOn(floor,x,z){let best=null,d=Infinity;for(const r of floor){const p={x:clamp(x,r.minX,r.maxX),z:clamp(z,r.minZ,r.maxZ)},q=Math.hypot(p.x-x,p.z-z);if(q<d){d=q;best=p;}}return best;}
// The way from one point of the floor to another. The floor is a set of overlapping rectangles, so it is enough to pass
// through the places where two of them meet.
export function routeOn(floor,from,to){
 const start=floor.findIndex(r=>within(r,from.x,from.z)),ends=new Set(floor.flatMap((r,i)=>within(r,to.x,to.z)?[i]:[]));if(start<0||!ends.size)return null;
 const meet=(a,b)=>{const x0=Math.max(a.minX,b.minX),x1=Math.min(a.maxX,b.maxX),z0=Math.max(a.minZ,b.minZ),z1=Math.min(a.maxZ,b.maxZ);return x0<=x1&&z0<=z1?{x:(x0+x1)/2,z:(z0+z1)/2}:null;};
 const queue=[...floor.flatMap((r,i)=>within(r,from.x,from.z)?[i]:[])],back=new Map(queue.map(i=>[i,null]));
 while(queue.length){const i=queue.shift();if(ends.has(i)){const way=[{x:to.x,z:to.z}];for(let k=i;back.get(k)!==null;k=back.get(k))way.unshift(meet(floor[k],floor[back.get(k)]));return way;}
  floor.forEach((r,j)=>{if(!back.has(j)&&meet(floor[i],r)){back.set(j,i);queue.push(j);}});}
 return null;
}
// What a look or a tap lands on: the target whose middle is nearest to the line of sight for its size.
export function pickTarget(eye,dir,targets,{loose=.03,far=16}={}){
 let best=null,score=1;for(const t of targets){const x=t.at[0]-eye.x,y=t.at[1]-eye.y,z=t.at[2]-eye.z,along=x*dir.x+y*dir.y+z*dir.z;if(along<.15||along>far)continue;
  const off=Math.sqrt(Math.max(0,x*x+y*y+z*z-along*along)),s=off/((t.r??RADIUS)+loose*along);if(s<score){score=s;best=t;}}
 return best;
}
export const lookFor=(eye,at)=>({yaw:Math.atan2(-(at[0]-eye.x),at[2]-eye.z),pitch:Math.atan2(at[1]-eye.y,Math.hypot(at[0]-eye.x,at[2]-eye.z))});
const turnTo=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
export function createShopHands({scene,camera,canvas,player,keys,touch,document=globalThis.document,blocked=()=>false,lock=()=>{},cue=()=>{}}){
 let s=null,x=0,z=0,yaw=0,pitch=0,way=[],then=null,focus=null,held=null,bob=0,fixed=null,idle=0,clock=0,flying=[],press=null,sayTimer=0,glance=null,card='',next='',side='',uses=0,lastGuide=null,stuck=0;
 const pose={position:new THREE.Vector3(),target:new THREE.Vector3(),fov:64},shown={position:new THREE.Vector3(),target:new THREE.Vector3(),fov:0},dir=new THREE.Vector3(),eye=new THREE.Vector3(),v=new THREE.Vector3(),ray=new THREE.Raycaster();
 // The guide: a bouncing arrow over what to do next, and a ring on what is in reach of the eyes.
 const arrow=new THREE.Group();{const m=new THREE.MeshBasicMaterial({name:'Shop guide',color:0xffd35a,depthTest:false,transparent:true}),cone=new THREE.Mesh(new THREE.ConeGeometry(.045,.09,16).rotateX(Math.PI),m),stem=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.07,10),m);stem.position.y=.075;arrow.add(cone,stem);for(const o of arrow.children)o.renderOrder=20;arrow.visible=false;arrow.name='Shop guide';scene.add(arrow);}
 const ring=new THREE.Mesh(new THREE.RingGeometry(.9,1,40),new THREE.MeshBasicMaterial({name:'Shop focus',color:0xffffff,transparent:true,opacity:.85,depthTest:false,side:THREE.DoubleSide}));ring.visible=false;ring.renderOrder=19;ring.name='Shop focus';scene.add(ring);
 const $=id=>document.querySelector(id);
 const active=()=>!!s;
 const live=()=>s?s.targets().filter(t=>t&&(!t.when||t.when())):[];
 function begin(session){
  end();s=session;[x,z]=s.start.at;glance=null;card=next='';uses=0;lastGuide=null;stuck=0;turn('');yaw=s.start.yaw??0;pitch=s.start.pitch??-.2;way=[];then=null;fixed=null;idle=0;shown.fov=0;document.body?.classList.add('hands-on');
  const box=$('#hands');if(box){box.hidden=false;$('#handsTicket').innerHTML='';$('#handsSay').textContent='';$('#handsGauge').hidden=true;$('#handsTools').innerHTML='';}
  player.visible=false;place();return api;
 }
 function end(){
  if(!s)return;const was=s;s=null;hold(null);for(const f of flying)f.o.removeFromParent();flying=[];arrow.visible=ring.visible=false;turn('');focus=null;document.body?.classList.remove('hands-on','at-till');const box=$('#hands');if(box)box.hidden=true;player.visible=true;was.end?.();
 }
 function place(){
  eye.set(x,(s.floorY??.21)+EYE+Math.sin(bob)*.012,z);dir.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  const aspect=camera.aspect||1.6;if(fixed){pose.position.set(...fixed.from);pose.target.set(...fixed.to);pose.fov=aspect<1?fixed.tall??fixed.fov*1.35:fixed.fov;}else{pose.position.copy(eye);pose.target.copy(eye).add(dir);pose.fov=aspect<.9?84:68;}
 }
 // Puts something in the player's hands, or empties them. Returns what was held.
 function hold(o,{x:hx=.2,y:hy=-.25,z:hz=.52,tilt=0,turn=0}={}){const old=held?.o??null;if(old)old.removeFromParent();held=null;if(o){scene.add(o);held={o,hx,hy,hz,tilt,turn,rise:-.25};}return old;}
 // A short hop through the air, so that putting and taking can be seen.
 function fly(o,from,to,done,time=.3){if(!o){done?.();return;}scene.add(o);o.position.set(...from);flying.push({o,from:[...from],to:[...to],t:0,time,done});}
 const hand=()=>held?held.o.position.toArray():[eye.x+dir.x*.5,eye.y-.25,eye.z+dir.z*.5];
 function moveTo(t){
  const stand=t.stand?{x:t.stand[0],z:t.stand[1]}:nearestOn(s.floor,...(()=>{const dx=x-t.at[0],dz=z-t.at[2],d=Math.hypot(dx,dz)||1;return [t.at[0]+dx/d*.75,t.at[2]+dz/d*.75];})());
  const p=nearestOn(s.floor,stand.x,stand.z);way=routeOn(s.floor,{x,z},p)||[];return way.length>0;
 }
 const reach=t=>Math.hypot(t.at[0]-x,t.at[2]-z)<=(t.reach??REACH);
 // Uses something now if it is close enough, and otherwise walks there first.
 function use(t=focus){
  if(!s||blocked()||!t||t.when&&!t.when())return false;idle=0;if(fixed||reach(t)){way=[];then=null;if(!fixed)glance={at:[...t.at],t:.7};uses++;t.use();return true;}
  if(moveTo(t)){then=t;return true;}t.use();return true;
 }
 function toolUse(){return use(focus);}
 function pointer(clientX,clientY){const r=canvas.getBoundingClientRect();v.set((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1,0);ray.setFromCamera(v,camera);return pickTarget(ray.ray.origin,ray.ray.direction,live(),{loose:.045});}
 function tap(clientX,clientY){const t=pointer(clientX,clientY);if(t)use(t);return !!t;}
 canvas.addEventListener?.('click',e=>{if(!s||blocked()||e.pointerType==='touch'||touch?.enabled)return;if(document.pointerLockElement===canvas){use(focus);return;}tap(e.clientX,e.clientY);if(!fixed)lock();});
 canvas.addEventListener?.('pointerdown',e=>{press=s&&!blocked()&&(e.pointerType!=='mouse'||touch?.enabled)?{x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId}:null;});
 canvas.addEventListener?.('pointerup',e=>{const p=press;press=null;if(p&&s&&!blocked()&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<14&&performance.now()-p.t<500)tap(e.clientX,e.clientY);});
 // `drag` is a finger pulling the picture along; otherwise the mouse turns the head.
 function look(dx,dy,drag=false){if(!s||fixed)return;const k=drag?-.005:.0021;yaw+=dx*k;pitch=clamp(pitch-dy*(drag?-.004:.0018),-1.25,.7);glance=null;if(then||way.length){way=[];then=null;}}
 // A still view, as at the till. Null gives the head back.
 function view(next){fixed=next;document.body?.classList.toggle('at-till',!!next);way=[];then=null;if(next)document.exitPointerLock?.();}
 function say(text,kind=''){const o=$('#handsSay');if(!o)return;o.textContent=text;o.className=kind;sayTimer=text?Math.max(3.2,text.length*.075):0;}
 function ticket(html){card=html;paint();}
 // The card: what to do next on top, if the shop coaches, and then what the shop shows.
 function paint(){const o=$('#handsTicket'),html=(next?'<div class="handsNext"><small>Next</small>'+next+(s?.coach&&uses<3&&!fixed?'<small class="how">'+(touch?.enabled?'Drag to look around. Tap a thing to walk there and use it.':'Move the mouse to look around. Click or press E to use a thing. Walk with W A S D.')+'</small>':'')+'</div>':'')+card;if(o&&o.innerHTML!==html)o.innerHTML=html;}
 // Something to do that cannot be seen from here: an arrow at the edge of the picture shows which way to turn.
 function outside(at){const a=lookFor(eye,at),dy=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw)),dp=a.pitch-pitch,tall=pose.fov*Math.PI/360,wide=Math.atan(Math.tan(tall)*(camera.aspect||1.6));return Math.abs(dy)>wide*.9?dy>0?'right':'left':Math.abs(dp)>tall*.9?dp>0?'up':'down':'';}
 let turnAt=null;
 function turn(to,at=null){turnAt=at;if(to===side)return;side=to;const o=$('#handsTurn');if(!o)return;o.hidden=!to;if(to){o.className=to;o.textContent={left:'◀ Look left',right:'Look right ▶',up:'▲ Look up',down:'▼ Look down'}[to];o.onclick=()=>{if(turnAt&&!blocked())glance={at:[...turnAt],t:1.6};};}}
 function tools(list){const o=$('#handsTools');if(!o)return;o.innerHTML=list.map((b,i)=>'<button type="button" data-i="'+i+'"'+(b.primary?' class="primary"':'')+'>'+b.label+'</button>').join('');o.onclick=e=>{const i=e.target.closest?.('button')?.dataset.i;if(i!==undefined&&!blocked())list[i].use();};}
 // A filling bar with the good part marked. Null hides it.
 function gauge(g){const o=$('#handsGauge');if(!o)return;o.hidden=!g;if(!g)return;o.querySelector('span').textContent=g.label;const bar=o.querySelector('i'),good=o.querySelector('b');bar.style.width=clamp(g.value,0,1)*100+'%';good.style.left=g.from*100+'%';good.style.width=(g.to-g.from)*100+'%';o.dataset.good=String(g.value>=g.from&&g.value<=g.to);}
 function update(dt){
  if(!s)return;player.visible=false;clock+=dt;if(dt>0){idle+=dt;if(sayTimer>0&&(sayTimer-=dt)<=0)say('');}
  if(!fixed&&dt>0){
   const t=touch?.state||{};let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)+(t.forward||0),r=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+(t.x||0);const l=Math.hypot(f,r);
   if(l>.05){way=[];then=null;if(l>1){f/=l;r/=l;}const k=WALK*dt,n=stepOn(s.floor,{x,z},(-Math.sin(yaw)*f-Math.cos(yaw)*r)*k,(Math.cos(yaw)*f-Math.sin(yaw)*r)*k);bob+=Math.hypot(n.x-x,n.z-z)*7;x=n.x;z=n.z;}
   else if(way.length){const p=way[0],dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz),k=Math.min(d,WALK*1.25*dt);if(d>.001){x+=dx/d*k;z+=dz/d*k;bob+=k*7;}if(d-k<.02)way.shift();}
   if(then){const a=lookFor({x,y:eye.y,z},then.at),k=1-Math.exp(-dt*7);yaw=turnTo(yaw,a.yaw,k);pitch+=(a.pitch-pitch)*k;if(!way.length&&Math.abs(Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw)))<.25){const t=then;then=null;if(!t.when||t.when()){uses++;t.use();}if(!s)return;}}
  }
  // Turns the head to what was just used, if it was off to the side.
  if(glance&&!fixed){const a=lookFor(eye,glance.at),off=Math.hypot(Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw)),a.pitch-pitch),k=1-Math.exp(-dt*6);if(off>.3){yaw=turnTo(yaw,a.yaw,k);pitch+=(a.pitch-pitch)*k;}if((glance.t-=dt)<=0||off<=.3)glance=null;}
  place();s.update?.(dt);if(!s)return;place();
  const targets=live();focus=fixed?null:pickTarget(eye,dir,targets);
  // The ring and the arrow.
  const t=focus;ring.visible=!!t&&!t.plain&&!blocked();if(t){ring.position.set(...t.at);ring.scale.setScalar((t.r??RADIUS)*(1+Math.sin(clock*5)*.04));ring.lookAt(pose.position);}
  // Trying things out keeps `idle` low, so somebody who stays on the same step for long gets the arrow as well.
  const hint=s.guide?.();if(hint?.id!==lastGuide){lastGuide=hint?.id;stuck=0;}else stuck+=dt;
  const aim=hint&&(hint.always||idle>(hint.after??0)||stuck>(hint.after??0)*2.5)?targets.find(q=>q.id===hint.id):null;arrow.visible=!!aim&&!blocked();if(aim){arrow.position.set(aim.at[0],aim.at[1]+(aim.tall??(aim.r??RADIUS))+.1+Math.abs(Math.sin(clock*3.4))*.06,aim.at[2]);arrow.rotation.y=clock*1.5;}
  turn(aim&&!fixed&&!then&&!way.length&&!glance&&!blocked()?outside(aim.at):'',aim?.at);
  const said=s.coach?.()||'';if(said!==next||s.coach&&uses===3){if(uses===3)uses++;next=said;paint();}
  for(const f of flying.slice()){f.t+=dt;const k=Math.min(1,f.t/f.time),e=k*k*(3-2*k);f.o.position.set(f.from[0]+(f.to[0]-f.from[0])*e,f.from[1]+(f.to[1]-f.from[1])*e+Math.sin(k*Math.PI)*.12,f.from[2]+(f.to[2]-f.from[2])*e);if(k>=1){flying.splice(flying.indexOf(f),1);f.o.removeFromParent();f.done?.();if(!s)return;}}
  if(held){held.rise+=(0-held.rise)*(1-Math.exp(-dt*12));const c=Math.cos(yaw),n=Math.sin(yaw);held.o.position.set(eye.x-n*held.hz-c*held.hx,eye.y+held.hy+held.rise+Math.sin(bob)*.008+Math.min(0,pitch)*.12,eye.z+c*held.hz-n*held.hx);held.o.rotation.set(held.tilt,-yaw+held.turn,0,'YXZ');held.o.visible=!fixed;}
 }
 function follow(dt=0){
  if(!s)return;const k=shown.fov?1-Math.exp(-dt*(fixed||shown.fixed?7:60)):1;shown.position.lerp(pose.position,k);shown.target.lerp(pose.target,k);if(!shown.fov){shown.position.copy(pose.position);shown.target.copy(pose.target);}if(shown.position.distanceTo(pose.position)<.01)shown.fixed=!!fixed;else if(fixed)shown.fixed=true;
  camera.position.copy(shown.position);camera.lookAt(shown.target);if(camera.fov!==pose.fov){camera.fov=pose.fov;camera.updateProjectionMatrix();}shown.fov=pose.fov;camera.updateMatrixWorld?.();
 }
 // What the action button and the E key would do.
 function near(){if(!s||blocked())return null;const t=focus;if(!t)return null;const name=typeof t.name==='function'?t.name():t.name;return {kind:'hands',name,position:player.position,actionLabel:t.label||'Use'};}
 const api={begin,end,active,use:toolUse,useTarget:id=>{const t=live().find(q=>q.id===id);return t?use(t):false;},tap,look,update,follow,near,hold,hand,fly,view,say,ticket,tools,gauge,cue,
  camera:()=>({position:pose.position.toArray(),target:pose.target.toArray(),fov:pose.fov}),
  get session(){return s;},get held(){return held?.o??null;},get focus(){return focus;},get where(){return {x,z,yaw,pitch,walking:!!(way.length||then),fixed:!!fixed};},get eye(){return eye;},targets:live,pointer,
  face(at){const a=lookFor(eye,at);yaw=a.yaw;pitch=a.pitch;place();},stay(){idle=0;}};
 return api;
}
