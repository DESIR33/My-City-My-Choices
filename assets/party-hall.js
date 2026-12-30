// Maple Hall: one decorated ballroom for the school dance, and the guests in it. It stands well away
// from the city, so nothing outside is near enough to draw. Its door is on the building beside Thread & Sole.
import * as THREE from 'three';
import {decorateHall,decorateDoor} from './party-decor.js';
import {dressGuest} from './party-dress.js';
const PHOTO_Z=-4.4,X=2600,Z=60,W=16,D=13,H=5.4,FLOOR=.1,at=(x,z)=>Object.freeze({x:X+x,z:Z+z});
export const PARTY_HALL=Object.freeze({name:'Maple Hall',x:X,z:Z,door:Object.freeze({x:18,z:42.2}),inside:at(0,3.9),exit:at(0,6),photo:at(0,PHOTO_Z)});
const LEFT=-Math.PI/2,RIGHT=Math.PI/2,SEAT=.465;
const CHAIRS=[[-6.6,1.95,RIGHT],[-6.6,3.75,RIGHT],[6.6,1.95,LEFT],[6.6,3.75,LEFT]];
// The banquet table, then a small round one between each pair of chairs.
const TABLES=[{x:-6.5,z:-2.4,w:1.1,d:3.3},{x:-6.6,z:2.85,w:.7,d:.7},{x:6.6,z:2.85,w:.7,d:.7}],PIANO={x:5.9,z:-3.1};
// The first four have something to say. The host and the first seated guest are the only two outside a phone's small street crowd.
const GUESTS=Object.freeze([
 {id:'clara',model:'fp02',x:1.7,z:1.5,heading:0,talk:true},
 {id:'theo',model:'m03',x:4.25,z:-2.2,heading:LEFT,talk:true},
 {id:'ivy',model:'fc02',seat:2,talk:true},
 {id:'bell',model:'f04',x:-5.2,z:-2.4,heading:RIGHT,talk:true},
 {id:'seated-1',model:'f15',seat:0},{id:'seated-2',model:'m08',seat:1},
 {id:'chat-1',model:'f02',x:-2.9,z:-.5,heading:Math.PI*.72,ambient:'talk',turn:0},{id:'chat-2',model:'m04',x:-2,z:-1.3,heading:-Math.PI*.28,ambient:'talk',turn:1}
].map(g=>Object.freeze(g.seat==null?g:{...g,x:CHAIRS[g.seat][0],z:CHAIRS[g.seat][1],heading:CHAIRS[g.seat][2]})));
export const partyGuests=mobile=>GUESTS.slice(0,mobile?6:8);
const POSE={clara:[.66,-.04,-.12],ivy:[-.6,0,.12],theo:[-1.15,-.5,.2]};

export function createPartyHall({scene,characters,groundSurfaces,mobile=false}){
 const root=new THREE.Group();root.name='Maple Hall';root.position.set(X,0,Z);root.visible=false;scene.add(root);
 groundSurfaces.push({minX:X-W/2,maxX:X+W/2,minZ:Z-D/2,maxZ:Z+D/2,top:FLOOR,kind:'tile'});
 const list=partyGuests(mobile).map(g=>({...g,x:X+g.x,z:Z+g.z})),actors=new Map();
 const furniture=[...TABLES.map(t=>[t.x,t.z,t.w,t.d]),...CHAIRS.map(c=>[c[0],c[1],.46,.46]),[PIANO.x,PIANO.z+.3,1.6,3.1],[-2.75,-5.35,.5,.5],[2.75,-5.35,.5,.5]].map(([x,z,w,d])=>({minX:X+x-w/2,maxX:X+x+w/2,minZ:Z+z-d/2,maxZ:Z+z+d/2}));
 let work=null,built=false,porch=null;
 function build(all){
  work??=decorateHall({w:W,d:D,h:H,floor:FLOOR,tables:TABLES,piano:PIANO,chairs:CHAIRS,photoZ:PHOTO_Z,mobile});
  do{const step=work.next();if(step.done){root.add(step.value);built=true;work=null;}}while(all&&!built);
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
 const interior=p=>contains(p)?{minX:X-W/2+.05,maxX:X+W/2-.05,minZ:Z-D/2+.05,maxZ:Z+D/2-.05,ceiling:H-.7}:null;
 function blocked(x,z){
  if(Math.abs(x-X)>W/2-.35||Math.abs(z-Z)>D/2-.35)return true;
  return furniture.some(f=>x>f.minX-.3&&x<f.maxX+.3&&z>f.minZ-.3&&z<f.maxZ+.3)||list.some(g=>g.seat==null&&Math.hypot(x-g.x,z-g.z)<.55);
 }
 // `expected` is true while the invitation is open: the guests then load quietly as she nears the door.
 function update(position,{expected=false}={}){
  const here=contains(position),soon=expected&&Math.hypot(position.x-PARTY_HALL.door.x,position.z-PARTY_HALL.door.z)<25;
  if((here||soon)&&!built)build(here);root.visible=here;
  if(expected&&!porch){porch=decorateDoor();porch.position.set(PARTY_HALL.door.x,-.07,PARTY_HALL.door.z);scene.add(porch);}if(porch)porch.visible=expected&&!here;
 if(here||soon)gather();
  for(const [,a] of actors){if(a.visible!==here)a.visible=here;}
  // One guest changes clothes per frame, before she is through the door if there is time.
  if(here||soon)for(const a of actors.values())if(!a.userData.character.formalDance&&dressGuest(a))break;
  if(soon&&!here)for(const [,a] of actors)if(!characters.prepare(a,{position:new THREE.Vector3(position.x,FLOOR,position.z)}))break;
 }
 // Gathers the host and two guests around her under the arch. Returns the way back.
 function pose(player){
  const spot=PARTY_HALL.photo,moved=[];player.position.set(spot.x,FLOOR,spot.z);player.rotation.y=0;settle(player);
  for(const [id,[dx,dz,turn]] of Object.entries(POSE)){const a=actors.get(id);if(!a)continue;const d=a.userData.character;moved.push([id,d.ambientReady]);d.interactive=false;d.ambientReady=false;place(a,{x:spot.x+dx,z:spot.z+dz,heading:turn});}
  return ()=>{for(const [id,ready] of moved){const g=list.find(g=>g.id===id),d=actors.get(id).userData.character;place(actors.get(id),g);d.interactive=g.talk&&g.seat==null;d.ambientReady=ready;}};
 }
 const lamps=[[-4.8,-2.6],[0,-3.4],[4.8,-2.6],[-4.8,2.4],[0,1.6],[4.8,2.4]].map(([x,z])=>({x:X+x,y:H-1.6,z:Z+z,power:24}));
 return {root,guests:list,furniture,contains,interior,blocked,update,pose,shown:()=>[...actors.values()].filter(a=>a.visible),actor:id=>actors.get(id),lampRoom:()=>({key:'party-hall',lamps}),
  safePoint:p=>contains(p)?{...PARTY_HALL.door}:null,photoView:{position:[X,FLOOR+1.3,Z+PHOTO_Z+3.35],target:[X,FLOOR+1.02,Z+PHOTO_Z]}};
}
