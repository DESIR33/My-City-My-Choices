// Maple Hall: one small decorated room for the school dance, and the guests in it. It stands well away
// from the city, so nothing outside is near enough to draw. Its door is on the building beside Thread & Sole.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const X=2600,Z=60,W=12,D=10,H=3.9,FLOOR=.1,at=(x,z)=>Object.freeze({x:X+x,z:Z+z});
export const PARTY_HALL=Object.freeze({name:'Maple Hall',x:X,z:Z,door:Object.freeze({x:18,z:42.2}),inside:at(0,2.7),exit:at(0,4.6),photo:at(0,-3.1)});
const LEFT=-Math.PI/2,RIGHT=Math.PI/2,SEAT=.465;
const CHAIRS=[[-4.95,1.9,RIGHT],[-4.95,3.05,RIGHT],[4.95,2.3,LEFT],[4.95,3.45,LEFT]];
const TABLES=[{x:-5.1,z:-1.9,w:1,d:2.6},{x:5.1,z:-1.6,w:1,d:2.4}];
// The first four have something to say. Everyone but the host is already part of a phone's small crowd.
const GUESTS=Object.freeze([
 {id:'clara',model:'fp02',x:1.3,z:.9,heading:0,talk:true},
 {id:'theo',model:'m04',x:3.75,z:-1.6,heading:LEFT,talk:true},
 {id:'ivy',model:'fc02',seat:2,talk:true},
 {id:'bell',model:'f04',x:-3.75,z:-1.9,heading:RIGHT,talk:true},
 {id:'seated-1',model:'f12',seat:0},{id:'seated-2',model:'m08',seat:1},
 {id:'chat-1',model:'f02',x:-2.3,z:-.4,heading:Math.PI*.72,ambient:'talk',turn:0},{id:'chat-2',model:'m03',x:-1.4,z:-1.2,heading:-Math.PI*.28,ambient:'talk',turn:1}
].map(g=>Object.freeze(g.seat==null?g:{...g,x:CHAIRS[g.seat][0],z:CHAIRS[g.seat][1],heading:CHAIRS[g.seat][2]})));
export const partyGuests=mobile=>GUESTS.slice(0,mobile?6:8);
const POSE={clara:[.66,-.04,-.12],ivy:[-.6,0,.12],theo:[-1.15,-.5,.2]};

const BALLOONS=[0xf0c15a,0xe57f93,0x7fb7ad,0xf6ead6,0xb79bd0];
function kit(){
 const parts={matte:[],satin:[],glow:[]},m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
 function put(kind,geometry,color,x,y,z,ry=0,rx=0,rz=0){
  const g=geometry.index?geometry.toNonIndexed():geometry.clone();g.deleteAttribute('uv');g.applyMatrix4(m.compose(new THREE.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),new THREE.Vector3(1,1,1)));
  const c=new THREE.Color(color),n=g.attributes.position.count,data=new Float32Array(n*3);for(let i=0;i<n;i++)data.set([c.r,c.g,c.b],i*3);
  g.setAttribute('color',new THREE.BufferAttribute(data,3));parts[kind].push(g);
 }
 const box=(color,x,y,z,w,h,d,kind='matte')=>put(kind,new THREE.BoxGeometry(w,h,d),color,x,y+h/2,z);
 return {parts,put,box};
}
function assemble(parts){
 const kinds={matte:{roughness:.86,side:THREE.DoubleSide},satin:{roughness:.34}};
 return Object.entries(parts).filter(([,list])=>list.length).map(([kind,list])=>{
  const mesh=new THREE.Mesh(mergeGeometries(list),kind==='glow'?new THREE.MeshBasicMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,...kinds[kind]}));
  mesh.castShadow=mesh.receiveShadow=kind!=='glow';mesh.userData.cameraIgnore=true;return mesh;
 });
}
// Out on the lawn while an invitation is open: balloons and a board, so the right door is easy to spot.
function doorway(){
 const {parts,put,box}=kit(),g=new THREE.Group();g.name='Maple Hall door';
 for(const side of [-1,1]){box(0x7a4b35,side*2.1,0,-.75,.5,.12,.5);put('matte',new THREE.CylinderGeometry(.02,.02,1.6,6),0xf6efe4,side*2.1,.9,-.75);for(let i=0;i<7;i++)put('satin',new THREE.SphereGeometry(.17+(i%3)*.02,12,9),BALLOONS[(i+side+1)%5],side*2.1+Math.cos(i*2.1)*.17,1.55+i*.13,-.75+Math.sin(i*2.1)*.17);}
 g.add(...assemble(parts));const board=lettering('DANCE TODAY',2.1,.6);board.position.set(2.1,.72,-.44);g.add(board);return g;
}
function decorate(){
 const {parts,put,box}=kit();
 for(let i=0;i<24;i++)for(let j=0;j<10;j++)box([0xb98a5c,0xad7e50,0xc29566][(i*7+j*5)%3],-W/2+.25+i*.5,FLOOR-.1,-D/2+.5+j,.492,.1,.992);
 box(0x322b47,0,H,0,W+.4,.2,D+.4);
 for(const [x,z,w,d] of [[0,-D/2-.1,W+.4,.2],[0,D/2+.1,W+.4,.2],[-W/2-.1,0,.2,D],[W/2+.1,0,.2,D]]){box(0x62507c,x,0,z,w,H,d);const s=.03;box(0x423659,x,0,z,w+s*2-(w>1?.4:0),1.05,d+s*2);box(0xe0b96a,x,1.05,z,w+s*4-(w>1?.4:0),.07,d+s*4);}
 // The way out.
 box(0xf6efe4,0,FLOOR,D/2-.02,1.5,2.35,.1);box(0x7a4b35,0,FLOOR,D/2-.06,1.24,2.2,.1);put('satin',new THREE.SphereGeometry(.045,10,8),0xd8b25a,.48,1.15,D/2-.14);
 // Photo corner: a draped backdrop under a balloon arch.
 for(let i=0;i<22;i++)put('satin',new THREE.CylinderGeometry(.085,.095,2.75,8),i%2?0xc9778c:0xd98fa1,-1.68+i*.16,FLOOR+1.375,-D/2+.16);
 for(let i=0;i<30;i++){const a=Math.PI*i/29,r=1.82+((i*7)%3)*.07,s=.15+((i*5)%4)*.018;put('satin',new THREE.SphereGeometry(s,12,9),BALLOONS[(i*3)%5],Math.cos(a)*r,FLOOR+1.1+Math.sin(a)*1.75,-D/2+.32+((i*11)%3)*.08);}
 for(const side of [-1,1])for(let i=0;i<7;i++)put('satin',new THREE.SphereGeometry(.16+(i%3)*.02,12,9),BALLOONS[(i+(side>0?2:0))%5],side*(1.84+((i*5)%3)*.09),FLOOR+.18+i*.15,-D/2+.34+((i*3)%3)*.09);
 // Strings of lights and paper bunting across the ceiling.
 const bulb=new THREE.IcosahedronGeometry(.058,1),flag=new THREE.CircleGeometry(.13,3,-Math.PI/2);
 for(let s=0;s<5;s++){const z=-3.4+s*1.7;for(let i=0;i<=20;i++){const t=i/20,x=-W/2+.15+t*(W-.3),y=H-.12-.72*Math.sin(t*Math.PI);if(s%2===0)put('glow',bulb,0xffd9a0,x,y,z);else if(i%2)put('matte',flag,BALLOONS[(i+s)%5],x,y-.08,z);}}
 // Snack table on the left, music on the right.
 for(const t of TABLES){box(0xfaf4ea,t.x,FLOOR,t.z,t.w,.78,t.d);box(0xd98fa1,t.x,FLOOR+.78,t.z,t.w+.06,.03,t.d+.06);}
 const s=TABLES[0],top=FLOOR+.81;for(let i=0;i<10;i++){const x=s.x-.24+(i%2)*.24,z=s.z-1.05+Math.floor(i/2)*.24;put('matte',new THREE.CylinderGeometry(.05,.037,.06,10),0x8a5a3c,x,top+.03,z);put('satin',new THREE.SphereGeometry(.052,10,7),BALLOONS[i%5],x,top+.075,z);}
 put('satin',new THREE.SphereGeometry(.24,18,10,0,Math.PI*2,Math.PI/2,Math.PI/2),0xdfeaf0,s.x,top+.25,s.z+.5);put('satin',new THREE.CylinderGeometry(.225,.225,.015,18),0xe4667c,s.x,top+.21,s.z+.5);
 for(let i=0;i<6;i++)put('satin',new THREE.CylinderGeometry(.036,.03,.1,10),0xf3f7f7,s.x-.2+(i%2)*.2,top+.05,s.z+.88+Math.floor(i/2)*.13);
 const u=TABLES[1];for(const dz of [-.86,.86]){box(0x2e2a33,u.x,top,u.z+dz,.4,.62,.4);for(const [y,r] of [[.2,.14],[.47,.07]])put('satin',new THREE.CylinderGeometry(r,r,.03,18),0x55505c,u.x-.2,top+y,u.z+dz,0,0,Math.PI/2);}
 box(0x7a4b35,u.x,top,u.z,.5,.12,.62);put('satin',new THREE.CylinderGeometry(.19,.19,.02,26),0x1d1a20,u.x,top+.13,u.z);put('satin',new THREE.CylinderGeometry(.06,.06,.022,18),0xf0c15a,u.x,top+.131,u.z);
 for(const [x,z] of CHAIRS){const k=Math.sign(x);box(0xc08a55,x,FLOOR+.42,z,.44,.045,.44);box(0xc08a55,x+k*.2,FLOOR+.5,z,.04,.44,.42);for(const a of [-1,1])for(const b of [-1,1])box(0x6f4a30,x+a*.18,FLOOR,z+b*.18,.035,.42,.035);}
 return parts;
}
function lettering(text,width,height){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*height/width);const c=canvas.getContext('2d'),h=canvas.height;
 c.fillStyle='#f6ead6';c.fillRect(0,0,1024,h);c.strokeStyle='#c9778c';c.lineWidth=10;c.strokeRect(12,12,1000,h-24);c.fillStyle='#55756f';c.font='bold '+Math.round(h*.52)+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,512,h*.53,940);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshStandardMaterial({map,roughness:.8}));mesh.userData.cameraIgnore=true;return mesh;
}
export function createPartyHall({scene,characters,groundSurfaces,mobile=false}){
 const root=new THREE.Group();root.name='Maple Hall';root.position.set(X,0,Z);root.visible=false;scene.add(root);
 groundSurfaces.push({minX:X-W/2,maxX:X+W/2,minZ:Z-D/2,maxZ:Z+D/2,top:FLOOR,kind:'wood'});
 const list=partyGuests(mobile).map(g=>({...g,x:X+g.x,z:Z+g.z})),actors=new Map();
 const furniture=[...TABLES.map(t=>[t.x,t.z,t.w,t.d]),...CHAIRS.map(c=>[c[0],c[1],.46,.46])].map(([x,z,w,d])=>({minX:X+x-w/2,maxX:X+x+w/2,minZ:Z+z-d/2,maxZ:Z+z+d/2}));
 let built=false,porch=null;
 function build(){
  built=true;root.add(...assemble(decorate()));
  const sign=lettering('MAPLE SCHOOL DANCE',4.2,.656);sign.position.set(0,3.38,-D/2+.62);root.add(sign);
 }
 // `last` is where the character system thinks someone was, so a jump across the room is not taken for a step.
 const settle=a=>a.userData.character.last?.set(a.position.x,a.position.z);
 function place(actor,g){actor.position.x=g.x;actor.position.z=g.z;actor.position.y=FLOOR;actor.rotation.y=g.heading;characters.setSeated(actor,g.seat==null?null:{height:SEAT});settle(actor);}
 function gather(){
  for(const g of list)if(!actors.has(g.id)){
   const a=characters.create({x:g.x,z:g.z,model:g.model,ambient:g.seat==null?g.ambient||'browse':undefined,turn:g.turn,interactive:!!g.talk&&g.seat==null,ambientSeed:actors.size*2+1});a.name='Dance guest · '+g.id;a.visible=false;place(a,g);actors.set(g.id,a);
  }
 }
 const contains=p=>Math.abs(p.x-X)<W/2&&Math.abs(p.z-Z)<D/2;
 const interior=p=>contains(p)?{minX:X-W/2+.05,maxX:X+W/2-.05,minZ:Z-D/2+.05,maxZ:Z+D/2-.05,ceiling:H-.35}:null;
 function blocked(x,z){
  if(Math.abs(x-X)>W/2-.35||Math.abs(z-Z)>D/2-.35)return true;
  return furniture.some(f=>x>f.minX-.3&&x<f.maxX+.3&&z>f.minZ-.3&&z<f.maxZ+.3)||list.some(g=>g.seat==null&&Math.hypot(x-g.x,z-g.z)<.55);
 }
 // `expected` is true while the invitation is open: the guests then load quietly as she nears the door.
 function update(position,{expected=false}={}){
  const here=contains(position),soon=expected&&Math.hypot(position.x-PARTY_HALL.door.x,position.z-PARTY_HALL.door.z)<25;
  if(here&&!built)build();root.visible=here;
  if(expected&&!porch){porch=doorway();porch.position.set(PARTY_HALL.door.x,-.07,PARTY_HALL.door.z);scene.add(porch);}if(porch)porch.visible=expected&&!here;
 if(here||soon)gather();
  for(const [,a] of actors){if(a.visible!==here)a.visible=here;}
  if(soon&&!here)for(const [,a] of actors)if(!characters.prepare(a,{position:new THREE.Vector3(position.x,FLOOR,position.z)}))break;
 }
 // Gathers the host and two guests around her under the arch. Returns the way back.
 function pose(player){
  const spot=PARTY_HALL.photo,moved=[];player.position.set(spot.x,FLOOR,spot.z);player.rotation.y=0;settle(player);
  for(const [id,[dx,dz,turn]] of Object.entries(POSE)){const a=actors.get(id);if(!a)continue;moved.push(id);a.userData.character.interactive=false;place(a,{x:spot.x+dx,z:spot.z+dz,heading:turn});}
  return ()=>{for(const id of moved){const g=list.find(g=>g.id===id);place(actors.get(id),g);actors.get(id).userData.character.interactive=g.talk&&g.seat==null;}};
 }
 const lamps=[[-3.6,-2.6],[0,-2.4],[3.6,-2.6],[-3.6,2],[0,1.6],[3.6,2]].map(([x,z])=>({x:X+x,y:H-.25,z:Z+z,power:30}));
 return {root,guests:list,furniture,contains,interior,blocked,update,pose,shown:()=>[...actors.values()].filter(a=>a.visible),actor:id=>actors.get(id),lampRoom:()=>({key:'party-hall',lamps}),
  safePoint:p=>contains(p)?{...PARTY_HALL.door}:null,photoView:{position:[X,FLOOR+1.3,Z-3.1+3.35],target:[X,FLOOR+1.02,Z-3.1]}};
}
