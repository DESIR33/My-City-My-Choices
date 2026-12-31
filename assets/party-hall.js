// Maple Hall: one decorated ballroom for the school dance, and the guests in it. It stands well away
// from the city, so nothing outside is near enough to draw. Its door is on the building beside Thread & Sole.
import * as THREE from 'three';
import {decorateHall,decorateDoor} from './party-decor.js';
import {loadRoomLight,lightPeople} from './party-light.js';
import {dressGuest} from './party-dress.js';
import {createFloorMirror} from './party-mirror.js';
import {createDancer,together} from './dance-moves.js';
const PHOTO_Z=-4.4,X=2600,Z=60,W=16,D=13,H=5.4,FLOOR=.1,at=(x,z)=>Object.freeze({x:X+x,z:Z+z});
export const PARTY_HALL=Object.freeze({name:'Maple Hall',x:X,z:Z,door:Object.freeze({x:18,z:42.2}),inside:at(0,3.9),exit:at(0,6),photo:at(0,PHOTO_Z),dance:at(0,.5)});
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
export const HALL_LAYOUT=Object.freeze({w:W,d:D,h:H,floor:FLOOR,tables:TABLES,piano:PIANO,chairs:CHAIRS,photoZ:PHOTO_Z});
export const partyGuests=mobile=>GUESTS.slice(0,mobile?6:8);
const POSE={clara:[.66,-.04,-.12],ivy:[-.6,0,.12],theo:[-1.15,-.5,.2]};

export function createPartyHall({scene,characters,groundSurfaces,mobile=false}){
 const root=new THREE.Group();root.name='Maple Hall';root.position.set(X,0,Z);root.visible=false;scene.add(root);const mirror=createFloorMirror(scene,FLOOR);scene.add(mirror.group);
 groundSurfaces.push({minX:X-W/2,maxX:X+W/2,minZ:Z-D/2,maxZ:Z+D/2,top:FLOOR,kind:'tile'});
 const list=partyGuests(mobile).map(g=>({...g,x:X+g.x,z:Z+g.z})),actors=new Map();
 const furniture=[...TABLES.map(t=>[t.x,t.z,t.w,t.d]),...CHAIRS.map(c=>[c[0],c[1],.46,.46]),[PIANO.x,PIANO.z+.3,1.6,3.1],[-2.75,-5.35,.5,.5],[2.75,-5.35,.5,.5]].map(([x,z,w,d])=>({minX:X+x-w/2,maxX:X+x+w/2,minZ:Z+z-d/2,maxZ:Z+z+d/2}));
 let work=null,built=false,porch=null,wasHere=false,frame=0;
 function build(all){
  loadRoomLight();work??=decorateHall({...HALL_LAYOUT,mobile});
  do{const step=work.next();if(step.done){root.add(step.value);built=true;work=null;}}while(all&&!built);
 }
 // `last` is where the character system thinks someone was, so a jump across the room is not taken for a step.
 const settle=a=>a.userData.character.last?.set(a.position.x,a.position.z);
 function place(actor,g){actor.position.x=g.x;actor.position.z=g.z;actor.position.y=FLOOR;actor.rotation.y=g.heading;characters.setSeated(actor,g.seat==null?null:{height:SEAT});settle(actor);
  // Seated guests keep their eyes up and on the room. Poised: one of the seated clips folds people over their knees.
  actor.userData.character.lookAt=g.seat==null?null:new THREE.Vector3(g.x+Math.sin(g.heading)*4,g.model==='fc02'?1.25:1.4,g.z+Math.cos(g.heading)*4-1);}
 function gather(){
  for(const g of list)if(!actors.has(g.id)){
   const a=characters.create({x:g.x,z:g.z,model:g.model,ambient:g.seat==null?g.ambient||'browse':undefined,turn:g.turn,interactive:!!g.talk&&g.seat==null,ambientSeed:actors.size*2+1});a.name='Dance guest · '+g.id;a.visible=false;place(a,g);actors.set(g.id,a);
  }
 }
 // Inside, everyone blinks, looks about and shifts their weight in every graphics mode. For the photo they hold still.
 function lively(player,how){for(const a of [player,...actors.values()])if(a?.userData.character)a.userData.character.lively=how;}
 const contains=p=>Math.abs(p.x-X)<W/2&&Math.abs(p.z-Z)<D/2;
 const interior=p=>contains(p)?{minX:X-W/2+.05,maxX:X+W/2-.05,minZ:Z-D/2+.05,maxZ:Z+D/2-.05,ceiling:H-.7}:null;
 function blocked(x,z){
  if(Math.abs(x-X)>W/2-.35||Math.abs(z-Z)>D/2-.35)return true;
  return furniture.some(f=>x>f.minX-.3&&x<f.maxX+.3&&z>f.minZ-.3&&z<f.maxZ+.3)||list.some(g=>g.seat==null&&Math.hypot(x-g.x,z-g.z)<.55);
 }
 // `expected` is true while the invitation is open: the guests then load quietly as she nears the door.
 function update(position,{expected=false,player=null}={}){
  const here=contains(position),soon=expected&&Math.hypot(position.x-PARTY_HALL.door.x,position.z-PARTY_HALL.door.z)<25;
  if((here||soon)&&!built)build(here);root.visible=here;
  if(expected&&!porch){porch=decorateDoor();porch.position.set(PARTY_HALL.door.x,-.07,PARTY_HALL.door.z);scene.add(porch);}if(porch)porch.visible=expected&&!here;
 if(here||soon)gather();
  for(const [,a] of actors){if(a.visible!==here)a.visible=here;}
  // One guest changes clothes per frame, before she is through the door if there is time.
  // Rigs and gowns can arrive late, so look again now and then.
  if(here!==wasHere||here&&++frame%20===0){const everyone=here?[player,...actors.values()]:[];lightPeople(everyone,here);mirror.gather(everyone);mirror.group.visible=here;if(here!==wasHere)lively(player,here);wasHere=here;}
  if(here||soon)for(const a of actors.values())if(!a.userData.character.formalDance&&dressGuest(a))break;
  if(soon&&!here)for(const [,a] of actors)if(!characters.prepare(a,{position:new THREE.Vector3(position.x,FLOOR,position.z)}))break;
 }
 const photoView={position:[X,FLOOR+1.42,Z+PHOTO_Z+4.1],target:[X,FLOOR+1.24,Z+PHOTO_Z]};
 // While she talks to someone they answer with their hands and keep eye contact. Returns the end of the talk.
 function talk(id,player){
  const actor=actors.get(id),d=actor?.userData.character;if(!d)return null;const ambient=d.ambient,looked=d.lookAt,eyes=new THREE.Vector3(player.position.x,FLOOR+1.27,player.position.z);
  if(!d.seated)d.ambient='talk';d.lookAt=eyes;player.rotation.y=Math.atan2(actor.position.x-player.position.x,actor.position.z-player.position.z);
  return ()=>{d.ambient=ambient;d.lookAt=looked;};
 }
 // Beside the two of them, from the open side of the room, a little further back on a tall screen.
 function talkView(id,player,aspect){
  const a=actors.get(id).position,p=player.position,mx=(a.x+p.x)/2,mz=(a.z+p.z)/2,l=Math.hypot(a.x-p.x,a.z-p.z)||1,dx=(a.x-p.x)/l,dz=(a.z-p.z)/l,back=aspect<.8?3.35:2.6,side=(X-mx)*-dz+(Z-mz)*dx>=0?1:-1;
  const x=mx-dz*side*back-dx*.75,z=mz+dx*side*back-dz*.75;
  return {position:[Math.min(X+W/2-.4,Math.max(X-W/2+.4,x)),FLOOR+1.5,Math.min(Z+D/2-.4,Math.max(Z-D/2+.4,z))],target:[mx+dx*.12,FLOOR+(aspect<.8?.55:.84),mz+dz*.12],fov:aspect<.8?58:44};
 }
 // The player and the host side by side on the floor, facing the room. The standing guests join in for the last dance.
 function dance(player){
  const spot=PARTY_HALL.dance,was={x:player.position.x,z:player.position.z,turn:player.rotation.y,look:player.userData.character.lookAt},moved=[],back=[];
  const start=(a,x,z,heading)=>{a.position.x=x;a.position.z=z;a.rotation.y=heading;settle(a);const d=a.userData.character;d.lookAt=null;return d.ready?d.dance=createDancer(a,d):null;};
  const lead=start(player,spot.x-.85,spot.z,.18),host=(id,x,z,h)=>{const a=actors.get(id);if(!a)return null;const d=a.userData.character;moved.push([id,d.interactive]);d.interactive=false;return start(a,x,z,h);},clara=host('clara',spot.x+.85,spot.z,-.18);
  for(const id of ['chat-1','chat-2']){const g=list.find(g=>g.id===id);if(g&&actors.has(id))back.push([id,g]);}
  let followers=null;const all=()=>[lead,clara,...(followers||[])].filter(Boolean);
  return {get dancing(){return clara?.current?clara.left:0;},clear(){for(const d of all())d.clear();},host(moves,wait){clara?.add(moves,wait);},both(move,wait){clara?.clear();lead?.add(move,wait);clara?.add(move,wait);},
   everyone(moves,wait){followers??=back.map(([id,g],i)=>host(id,g.x,g.z,.3-i*.1));together(all(),moves,wait);},
   end(){for(const a of [player,...actors.values()]){const d=a.userData.character;d.dance?.release();d.dance=null;}for(const [id,talks] of moved){place(actors.get(id),list.find(g=>g.id===id));actors.get(id).userData.character.interactive=talks;}player.position.x=was.x;player.position.z=was.z;player.rotation.y=was.turn;player.userData.character.lookAt=was.look;settle(player);}};
 }
 // Gathers the host and two guests around her under the arch. Returns the way back.
 function pose(player){
  const spot=PARTY_HALL.photo,moved=[];lively(player,'photo');player.position.set(spot.x,FLOOR,spot.z);player.rotation.y=0;settle(player);
  for(const [id,[dx,dz,turn]] of Object.entries(POSE)){const a=actors.get(id);if(!a)continue;const d=a.userData.character;moved.push([id,d.ambientReady]);d.interactive=false;d.ambientReady=false;place(a,{x:spot.x+dx,z:spot.z+dz,heading:turn});d.lookAt=new THREE.Vector3(...photoView.position);}
  return ()=>{lively(player,contains(player.position));for(const [id,ready] of moved){const g=list.find(g=>g.id===id),d=actors.get(id).userData.character;place(actors.get(id),g);d.interactive=g.talk&&g.seat==null;d.ambientReady=ready;}};
 }
 const lamps=[[-4.8,-2.6],[0,-3.4],[4.8,-2.6],[-4.8,2.4],[0,1.6],[4.8,2.4]].map(([x,z])=>({x:X+x,y:H-1.6,z:Z+z,power:24}));
 return {root,guests:list,furniture,contains,interior,blocked,update,pose,shown:()=>[...actors.values()].filter(a=>a.visible),actor:id=>actors.get(id),lampRoom:()=>({key:'party-hall',lamps}),
  safePoint:p=>contains(p)?{...PARTY_HALL.door}:null,photoView,talk,talkView,dance,center:PARTY_HALL.dance};
}
