// The people of Maple Bakery: the baker at the counter and a few guests with something from the case.
// They are made on the first visit to that end of Maple Street and only drawn from nearby.
import * as THREE from 'three';
const AT={x:-42,z:-88},MAKE=60,SEEN=48,COUNTER=-98.25,TILL=-38;
// Guests sit at tables that keep a free chair for the player.
const GUESTS=[{seat:[-38.6,-89.5],item:'croissant',model:'mom',shirt:0x7a8f5a,skin:0xd9a988,hair:0x4a2f22,style:'bun'},{seat:[-43.55,-88],item:'milk',model:'casual',shirt:0xb8643f,skin:0x825435,hair:0x231a16,style:'curls'},{seat:[-36.6,-84],item:'muffin',model:'maya',shirt:0x486f8c,skin:0xc99472,hair:0x2c211d,style:'curls'}];
// How far forward the body reaches at a point of the group it is measured in, read from the posed model.
export function bodyFront(body,space){
 const size=.02,cells=new Map(),p=new THREE.Vector3();let shoulder=-1;const key=(x,y)=>Math.round(x/size)+','+Math.round(y/size);body.updateWorldMatrix(true,true);space.updateWorldMatrix(true,false);const into=space.matrixWorld.clone().invert();
 body.traverse(m=>{if(!m.isMesh||!m.visible)return;const at=m.geometry.attributes.position;for(let i=0;i<at.count;i++){m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld).applyMatrix4(into);if(Math.abs(p.z)<.07&&Math.abs(p.x)>.1&&Math.abs(p.x)<.13&&p.y<.3)shoulder=Math.max(shoulder,p.y);if(p.z>0&&p.z<.32&&Math.abs(p.x)<.2&&p.y>-.52&&p.y<.28){const k=key(p.x,p.y);if(!(cells.get(k)>=p.z))cells.set(k,p.z);}}});
 return Object.assign((x,y)=>{let z=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)z=Math.max(z,cells.get(key(x+i*size,y+j*size))||0);return z||.1;},{shoulder:shoulder<0?.2:shoulder});
}
// Apron and pleated cap, worn on the same anchors as every other hat and badge.
export function bakerClothes(front=()=>.13,{cloth=0xf3eee2,trim=0x35575d}={}){
 const linen=new THREE.MeshStandardMaterial({name:'Baker linen',color:cloth,roughness:.95,side:THREE.DoubleSide}),band=new THREE.MeshStandardMaterial({name:'Baker cap band',color:trim,roughness:.9});
 const cap=new THREE.Group(),apron=new THREE.Group(),add=(g,m,geometry,x,y,z)=>{const o=new THREE.Mesh(geometry,m);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o;};
 // The cap puffs out above its band and gathers into soft pleats.
 const puff=new THREE.SphereGeometry(.15,48,18,0,Math.PI*2,0,Math.PI*.62),p=puff.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),r=1+.035*Math.cos(a*14)*(1-Math.max(0,y)/.15);p.setXYZ(i,x*r,y*.62,z*r);}puff.computeVertexNormals();
 add(cap,linen,puff,0,.215,-.02);add(cap,band,new THREE.CylinderGeometry(.128,.13,.042,36,1,true),0,.165,-.012).material.side=THREE.DoubleSide;
 // The apron is cut to the body it goes on: `front(x,y)` says how far forward the clothes reach there.
 const sewn=[];
 function panel(m,half,top,bottom,lift,over=front){
  const nx=14,ny=16,at=[],uv=[],index=[],reach=[];for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)reach.push(over((i/nx*2-1)*half(j/ny),top+(bottom-top)*j/ny));
  // Cloth bridges the hollows: smooth it, but never below the body.
  let z=reach.slice();for(let n=0;n<6;n++)z=z.map((v,k)=>{const i=k%(nx+1),j=(k-i)/(nx+1),near=[i&&z[k-1],i<nx&&z[k+1],j&&z[k-nx-1],j<ny&&z[k+nx+1]].filter(v=>typeof v==='number'&&v);return Math.max(reach[k],(v+near.reduce((a,b)=>a+b,0))/(near.length+1));});
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){at.push((i/nx*2-1)*half(j/ny),top+(bottom-top)*j/ny,z[j*(nx+1)+i]+lift);uv.push(i/nx,1-j/ny);if(i<nx&&j<ny){const a=j*(nx+1)+i,b=a+nx+1;index.push(a,b,a+1,a+1,b,b+1);}}
  // Whatever is sewn on top, like the waistband, lies on this cloth.
  sewn.push((x,y)=>{const v=(y-top)/(bottom-top)*ny;if(v<-1||v>ny+1)return 0;const j=Math.min(ny,Math.max(0,Math.round(v))),u=Math.min(nx,Math.max(0,(x/half(j/ny)+1)/2*nx)),i=Math.min(nx-1,Math.floor(u)),k=j*(nx+1)+i;return Math.max(z[k],z[k+1])+lift;});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return add(apron,m,g,0,0,0);
 }
 panel(linen,v=>.085+.05*v*v,.14,-.15,.012);panel(linen,()=>.165,-.13,-.46,.012);panel(band,()=>.17,-.124,-.158,.006,(x,y)=>Math.max(...sewn.map(f=>f(x,y))));
 const up=front.shoulder??.2;for(const e of [-1,1])add(apron,band,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[e*.08,.135,front(e*.08,.135)+.012],[e*.092,(.135+up)/2,front(e*.092,(.135+up)/2)+.008],[e*.1,up+.006,.01],[e*.085,up-.02,-.09]].map(v=>new THREE.Vector3(...v))),14,.008,6),0,0,0);
 return {cap,apron};
}
export function createBakeryPeople({characters,civicWorld,cafeActivity,mobile=false}){
 const {give,enjoy}=cafeActivity.service,guests=[];let baker=null,dressed=null,clock=0,busy=0;
 function make(){
  const apron={shirt:0x6f8fa3,shoes:0x262925,skin:0xb98560,hair:0x5c4a3e,style:'curls'};
  baker=characters.create({x:TILL,z:COUNTER,model:'neighbor',customizable:true,shirt:apron.shirt});characters.setAppearance(baker,apron);baker.name='Maple Bakery baker';baker.rotation.y=0;
  GUESTS.slice(0,mobile?2:3).forEach((g,i)=>{
   const seat=civicWorld.seats.find(s=>Math.hypot(s.x-g.seat[0],s.z-g.seat[1])<.1);if(!seat||seat.occupiedBy)return;
   const actor=characters.create({x:seat.x,z:seat.z,model:g.model,customizable:true,shirt:g.shirt});characters.setAppearance(actor,g);actor.name='Bakery guest '+(i+1);
   seat.occupiedBy='bakery-guest-'+i;actor.position.set(seat.x,.21,seat.z);actor.rotation.y=seat.heading;characters.setSeated(actor,{height:seat.height});
   const c={actor,seat,item:g.item,order:null,bite:null};give(c,g.item);guests.push(c);});
 }
 return {baker:()=>baker,guests,away:false,closed:false,
  handOver(){busy=2.2;},
  update(dt,player){
   const d=Math.hypot(player.x-AT.x,player.z-AT.z);if(!baker){if(d>MAKE)return;make();}
   const near=d<SEEN;baker.visible=near&&!this.away&&!this.closed;for(const c of guests)c.actor.visible=near;if(!near)return;
   const worn=baker.userData.character?.accessories;if(worn&&!dressed){dressed=bakerClothes(bodyFront(baker.userData.character.visual,worn.torso));worn.head.add(dressed.cap);worn.torso.add(dressed.apron);}
   clock+=dt;busy=Math.max(0,busy-dt);characters.setActivity(baker,busy?'handoff':'idle');
   const data=baker.userData.character,close=Math.hypot(player.x-TILL,player.z-COUNTER)<4.5;if(!globalThis.partyTalk&&data)data.lookAt=close?new THREE.Vector3(player.x,(player.y??.21)+1.15,player.z):null;
   guests.forEach((c,i)=>enjoy(c,c.seat,Math.sin(clock*.55+i*2.3)>.35));
  }};
}
