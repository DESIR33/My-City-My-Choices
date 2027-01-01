import {canopyLamps,fasciaLetters} from './shop-type.js';
import * as THREE from 'three';
import {createFacadeKit,solidSpans} from './facade-kit.js';
import {ROOM_LAMPS} from './room-lamps.js';
import {CAFE,BAKERY,FIRE_STATION} from './city-rules.js';
import {MARKET} from './market-rules.js';
import {CLOTHING_STORE} from './wardrobe.js';
import {POLICE_STATION} from './police-force.js';
// New-look outsides for the places kids go into or ask for help. Cafe, bakery and clothing store are
// real rooms: their glass, doorways, furniture and colliders stay, and these walls stand where the
// classic walls stand. The two stations are solid. Below 2.4 m nothing passes a collider by more than .35 m.
const SHOPS=[
 {id:'cafe',x:CAFE.x,front:-27,w:22,d:14,glass:[1.4,10.8],glassTop:3.91,ceiling:4.1,top:5.3,wall:['brick',0x96604a],trim:0xc4b79f,paint:0x22392f,awning:[0x2f5a48,0xe0d8c4],stock:'dining',sign:0,letters:1.05,plaster:0xd9cdb6,panel:0x5d4632,floor:0x8f6a47,pendants:ROOM_LAMPS.cafe.pendants,tracks:ROOM_LAMPS.cafe.tracks},
 {id:'bakery',x:BAKERY.x,front:-80,w:14,d:20,glass:[1.4,6.9],glassTop:3.71,ceiling:3.98,top:9.1,storey:4.25,wall:['stucco',0xc8b797],trim:0xd9cfba,paint:0x24454c,awning:[0x8c3f3a,0xe6dcc8],stock:'dining',sign:1,letters:.92,plaster:0xe2d6bf,panel:0x4d6a69,floor:0xa07d56,pendants:ROOM_LAMPS.bakery.pendants,tracks:ROOM_LAMPS.bakery.tracks},
 {id:'market',x:MARKET.x,front:-80,w:14,d:20,glass:[1.4,6.9],glassTop:3.71,ceiling:3.98,top:9.1,storey:4.25,wall:['brick',0x8a5b4b],trim:0xcfc4ad,paint:0x2a4b3a,awning:[0x2f6b4a,0xf1e7cf],stock:'market',sign:5,letters:.92,plaster:0xe9e4d6,panel:0x6f8a72,floor:0xb59a78,pendants:ROOM_LAMPS.market.pendants,tracks:ROOM_LAMPS.market.tracks},
 {id:'clothing',x:CLOTHING_STORE.x,front:40,w:14,d:20,glass:[1.42,6.87],glassTop:3.61,ceiling:4.28,top:5.9,wall:['brick',0xd5a076],trim:0xcfc5b0,paint:0x193632,awning:[0x193632,0xf1e4cc],stock:'fashion',plaster:0xe0d8ca,panel:0xcfc3b0,floor:0x9b8264,pendants:ROOM_LAMPS.clothing.pendants,backShop:true},
];
export const CIVIC_SHOPS=Object.freeze(SHOPS.map(s=>Object.freeze(s)));
// `only` builds one shop by itself; `without` builds everything but the named ones.
export function buildCivicExteriors({visualKit,document=globalThis.document,only=null,without=[],lite=false,name='New look civic'}){
 const kit=createFacadeKit({visualKit,name,lite}),letters=kit.lettering(document,[{text:'MAPLE CAFE',colour:'#f0dfb6'},{text:'MAPLE BAKERY',colour:'#f0dfb6'},{text:'MAPLE STREET POLICE',colour:'#1f2c3a'},{text:'MAPLE FIRE & RESCUE',colour:'#6d1d16'},{text:'EMERGENCY? CALL 911',colour:'#f3efe4'},{text:'MAPLE MARKET',colour:'#f3e6c4'}]);
 for(const s of SHOPS)if(only?s.id===only:!without.includes(s.id))shop(s);
 if(only){const result=kit.finish();result.materials=kit.materials;return result;}
 police();fire();
 const result=kit.finish();
 const front=fasciaLetters(),rear=front.clone();
 front.position.set(CLOTHING_STORE.x,3.49,40.268);
 rear.position.set(CLOTHING_STORE.x,3.82,19.871);rear.rotation.y=Math.PI;
 const lamps=canopyLamps();lamps.position.set(CLOTHING_STORE.x,4.53,40.178);
 result.group.add(front,rear,lamps);
 return result;

 function shop(s){
  kit.start(s.id);const half=s.w/2,back=s.front-s.d,mid=s.front-s.d/2,F=.21,[wall,tone]=s.wall,[g0,g1]=s.glass,glassW=g1-g0,middle=(g0+g1)/2;
  const front=kit.face(s.x,s.front+.13,[0,1]),west=kit.face(s.x-half,mid,[-1,0]),east=kit.face(s.x+half,mid,[1,0]),rear=kit.face(s.x,back,[0,-1]);
  // Shopfront: timber round the existing glass, open at the doorway.
  const fascia=s.glassTop-.55;
  for(const e of [-1,1]){
   front.box('paint',s.paint,e*middle,F,-.06,glassW,.5,.16,.75,1);front.box('paint',s.paint,e*middle,F+.5,-.02,glassW,.07,.24,1,1,false);
   for(let k=1;k<Math.round(glassW/2.4);k++)front.box('paint',s.paint,e*(g0+k*glassW/Math.round(glassW/2.4)),F+.5,-.05,.08,fascia-F-.5,.14,1,1,false);
   front.box('paint',s.paint,e*middle,2.62,-.045,glassW,.08,.15,1,1,false);
   front.box('paint',s.paint,e*(g0+.05),F,-.07,.18,fascia-F,.26);front.box(wall,tone,e*(half-.18),F,-.13,.36,fascia-F,.34,.66,1);front.box('stone',s.trim,e*(half-.18),F,-.11,.42,.5,.4,.7,.95);
   front.lantern(e*(g0+.05),2.35);
   // Awnings hang clear of heads and stop short of the doorway.
   front.awning(...(e<0?[-g1+.1,-g0-.25]:[g0+.25,g1-.1]),fascia+.02,2.68,1.35,s.awning);
   if(s.id!=='clothing')for(let k=0;k<Math.round(glassW/2.4);k++){const n=Math.round(glassW/2.4);front.planter(e*(g0+(k+.5)*glassW/n),F+.3,glassW/n-.5);}
  }
  front.box('paint',s.paint,0,fascia,-.04,s.w-.1,.86,.34,.92,1);front.box('stone',s.trim,0,fascia+.86,0,s.w+.06,.2,.36,.86,1);
  front.box('paint',s.paint,0,2.95,-.07,g0*2,fascia-2.95,.2);
  if(s.id!=='clothing')letters(front,s.sign,0,fascia+.43,.15,s.letters);
  if(s.id!=='clothing')for(let k=0;k<Math.round(s.w/3.4);k++)front.gooseneck((k+.5-Math.round(s.w/3.4)/2)*3.2,fascia+1.12);
  // Masonry above the shopfront, then sides and back.
  const line=fascia+1.06,uppers=s.storey?[-4.5,0,4.5].map(u=>({u,y:5.35,w:1.7,h:2.2})):[];
  front.wall(wall,tone,-half,half,line,s.top,uppers);for(const o of uppers){front.window(o,{trim:s.trim,frame:0xe9e2d2,roomHeight:3,depth:3.5});front.planter(o.u,o.y-.02,1.6);}
  if(!s.storey&&s.id!=='clothing')front.box('stone',s.trim,0,s.top-.62,.02,s.w*.42,.36,.1,.9,1);
  for(const f of [west,east]){
   const n=s.d>15?4:3,bay=s.d/n,low=[...Array(n)].map((_,k)=>({u:(k-(n-1)/2)*bay,y:1.15,w:1.9,h:1.75})),high=s.storey?low.map(o=>({...o,y:5.35,w:1.5,h:2.2})):[];
   f.wall(wall,tone,-s.d/2+.01,s.d/2-.01,F-.12,s.top,[...low,...high],{out:-.08,thick:.16,foot:.62});
   for(const o of low)f.window(o,{trim:s.trim,frame:s.paint,deep:.08,rail:false,bars:3,sill:.9,roomHeight:3.4,depth:5,shop:s.stock});for(const o of high)f.window(o,{trim:s.trim,frame:0xe9e2d2,deep:.08,roomHeight:3,depth:3.5});
   for(let k=0;k<=n;k++)f.box(wall,tone,Math.max(-s.d/2+.22,Math.min(s.d/2-.22,(k-n/2)*bay)),F-.12,.03,.44,s.top-F-.3,.14,.66,1.03);
   f.box('stone',s.trim,0,F-.12,.05,s.d,.52,.16,.68,.95);if(s.storey)f.box('stone',s.trim,0,s.storey+.1,.05,s.d,.26,.22,.88,1);
   f.box('metal',0x4e5452,s.d/2-.6,F,.14,.1,s.top-.5,.1,.9,1);
  }
  const rearOpen=s.backShop?[-1,1].map(e=>({u:e*3.7,y:.75,w:4.6,h:2.25})):[-1,1].map(e=>({u:e*(half-3),y:1.7,w:1.7,h:1.15}));
  rear.wall(wall,tone,-half,half,F-.12,s.top,rearOpen,{out:-.08,thick:.16,foot:.62});rear.box('stone',s.trim,0,F-.12,.05,s.w,.5,.16,.68,.95);
  for(const o of rearOpen)rear.window(o,{trim:s.trim,frame:s.paint,deep:.08,rail:false,bars:s.backShop?3:2,sill:s.backShop?.6:1.5,roomHeight:3.4,depth:s.backShop?4:3,shop:s.backShop?s.stock:undefined});
  if(s.backShop){rear.box('paint',s.paint,0,3.42,.04,s.w-.6,.8,.16,.92,1);for(const e of [-1,1])rear.awning(...(e<0?[-6,-1.4]:[1.4,6]),3.4,2.68,1.1,s.awning);for(const e of [-1,0,1])rear.gooseneck(e*3.6,4.42);}
  else{rear.box('metal',0x4c5a55,0,F-.1,.02,1.15,2.2,.08,.8,1);rear.box('metal',0xb8bbb4,.42,1.15,.08,.05,.16,.06,1,1,false);rear.lantern(0,2.6);}
  if(s.backShop)for(const f of [front,rear])f.box('concrete',0xa39c8f,0,.065,4.6,s.w+1.6,.05,9.3,1,1,false);
  if(s.id==='cafe')front.box('concrete',0xa39c8f,0,.055,.95,s.w,.05,2.1,1,1,false); // joins the terrace to the step
  for(const [f,l] of [[front,s.w],[rear,s.w],[west,s.d],[east,s.d]])f.cornice(-l/2,l/2,s.top-.04,s.trim);
  // Roof, plant and, on the single-storey cafe, a skylight.
  kit.box('roof',0x565653,s.x,s.top-.5,mid,s.w-.3,.14,s.d-.3);const R=s.top-.36,k=s.w/22;
  kit.box('metal',0x8b9190,s.x-5*k,R,mid-2.5,2.2,1.15,1.5,.8);kit.box('metal',0x5b605f,s.x-5*k,R+1.15,mid-2.5,1.6,.08,1.1);kit.box('metal',0x7b8180,s.x+4*k,R,mid-3.8,1.4,.9,1.3,.8);
  for(const [x,z] of [[2,1],[6.5,3.6]]){const g=new THREE.CylinderGeometry(.13,.13,1.2,10);g.translate(s.x+x*k,R+.6,mid+z);kit.shape('metal',0x6d7371,g,.8);}
  // Inside: plaster and panelling on the wall line the furniture already stands against.
  const top=s.ceiling,wide=s.w-.6;kit.box('inside',0xe9e2d4,s.x,top,mid,s.w-.32,.1,s.d-.2,1,1,true);
  for(const e of [-1,1]){const x=s.x+e*(half-.23);kit.box('plastered',s.plaster,x,1.3,mid,.14,top-1.3,s.d-.16,.96,1);kit.box('inside',s.panel,x,F,mid,.14,1.09,s.d-.16,.8,1);}
  const inner=back+.23;kit.box('plastered',s.plaster,s.x,1.3,inner,wide+.2,top-1.3,.14,.96,1);kit.box('inside',s.panel,s.x,F,inner,wide+.2,1.09,.14,.8,1);
  // Thread & Sole already has its own textured oak flooring under the runner.
  if(s.id!=='clothing'){
   // Boards butt together: a real gap is thinner than a pixel and only shimmers. Tone and staggered ends show the planks.
   const boards=Math.round(wide/.17),bw=wide/boards,z0=mid+.05-(s.d-.5)/2,z1=z0+s.d-.5;
   for(let k=0;k<boards;k++)for(let z=z0,n=0;z<z1;n++){const len=n?1.7+((k*13+n*7)%5)*.22:.5+((k*29)%11)*.16,e=Math.min(z1,z+len),c=new THREE.Color(s.floor).multiplyScalar(.84+((k*37+n*53)%17)/17*.3);kit.box('floor',c.getHex(),s.x-wide/2+(k+.5)*bw,F,(z+e)/2,bw,.014,e-z,1,1,false);z=e;}
  }
  for(const [x,z] of s.pendants){kit.box('metal',0x20272a,x,2.78,z,.02,top-2.78,.02,1,1,false);const g=new THREE.CylinderGeometry(.055,.31,.26,24,1,true);g.translate(x,2.64,z);kit.shape('cloth',0x2f4a40,g,.9,false);const rim=new THREE.TorusGeometry(.31,.008,5,28);rim.rotateX(Math.PI/2);rim.translate(x,2.51,z);kit.shape('steel',0xb08d57,rim,1,false);const bulb=new THREE.SphereGeometry(.085,12,9);bulb.translate(x,2.55,z);kit.shape('bulb',0xffffff,bulb,1,false);}
  // A short ceiling track over the counter, its heads turned the way its light points.
  for(const [[x,y,z],[,ty,tz]] of s.tracks||[]){kit.box('metal',0x20272a,x,y+.2,z,2.6,.04,.05,1,1,false);for(const e of [-1,0,1]){const g=new THREE.CylinderGeometry(.05,.075,.2,14),b=new THREE.CylinderGeometry(.06,.06,.02,14),t=Math.atan2(z-tz,y-ty);b.translate(0,-.105,0);for(const [m,q,c] of [['metal',g,0x20272a],['bulb',b,0xffffff]]){q.rotateX(t);q.translate(x+e*1.1,y+.1,z);kit.shape(m,c,q,1,false);}}}
 }

 // Shared shell for the two stations, which face the road to their west.
 function station(at,{h,wall,tone,trim,front:openings,plinth=.55}){
  const x0=at.x-9.5,f=kit.face(x0,at.z,[-1,0]),north=kit.face(at.x,at.z-12.5,[0,-1]),south=kit.face(at.x,at.z+12.5,[0,1]),rear=kit.face(at.x+9.5,at.z,[1,0]);
  f.wall(wall,tone,-12.5,12.5,.1,h,openings,{foot:.68});
  for(const [g,l,n] of [[north,19,5],[south,19,5],[rear,25,6]]){const row=y=>[...Array(n)].map((_,k)=>({u:(k-(n-1)/2)*l/n,y,w:1.5,h:1.6})),all=[...row(1.35),...row(4.45)];
   g.wall(wall,tone,-l/2,l/2,.1,h,all,{foot:.66});for(const o of all)g.window(o,{trim,frame:0x2d3a40,deep:.17,roomHeight:3,depth:4,...(o.y<2?{shop:'office'}:{})});g.box('stone',trim,0,.1,.04,l,plinth,.2,.68,.95);g.box('stone',trim,0,3.62,.04,l,.24,.2,.9,1);}
  for(const [g,l] of [[f,25],[rear,25],[north,19],[south,19]]){g.cornice(-l/2,l/2,h-.05,trim,.7);g.wall(wall,tone,-l/2,l/2,h+.4,h+1,[],{foot:.9});g.box('stone',trim,0,h+1,-.1,l+.04,.12,.4);}
  kit.box('roof',0x565653,at.x,h,at.z,18.6,.14,24.6);kit.box('metal',0x8b9190,at.x+4,h+.14,at.z-5,2.6,1.3,2,.8);kit.box('metal',0x7b8180,at.x+5,h+.14,at.z+4,1.8,1,1.6,.8);
  return f;
 }
 // Sectional door in an opening, with one or more glazed rows.
 function bayDoor(f,{u,y,w,h},{colour,rows,glazed,line}){
  f.box('paint',0x14181a,u,y,-.5,w,h,.06,1,1);const r=h/rows;for(let k=0;k<rows;k++){if(glazed.includes(k)){const n=5,p=(w-.4)/n;for(let c=0;c<n;c++)f.pane(u+(c-(n-1)/2)*p,y+k*r+.12,-.24,p-.16,r-.24,{sill:y+k*r,roomHeight:4.4,depth:6,shop:'workshop'});f.box('paint',colour,u,y+k*r+.02,-.3,w-.1,r-.04,.06,.9,1);for(let c=0;c<=n;c++)f.box('paint',colour,u+(c-n/2)*p,y+k*r+.02,-.22,.16,r-.04,.08,1,1,false);for(const e of [0,1])f.box('paint',colour,u,y+k*r+.02+e*(r-.16),-.22,w-.2,.12,.08,1,1,false);}
   else{f.box('paint',colour,u,y+k*r+.02,-.24,w-.1,r-.04,.08,.86,1);f.box('paint',line,u,y+k*r+r*.5-.03,-.18,w-.5,.06,.05,1,1,false);}}
  for(const e of [-1,1])f.box('metal',0x59625f,u+e*(w/2-.05),y,-.17,.1,h,.14,1,1,false);
 }
 function police(){
  kit.start('police');const trim=0xc3bca9,bays=[-1,1].map(e=>({u:e*6.1,y:.2,w:4.7,h:3.1})),low=[-1,1].map(e=>({u:e*10.6,y:1.2,w:1.9,h:1.9})),door={u:0,y:.2,w:2.3,h:2.95},high=[-10.5,-7,-3.5,0,3.5,7,10.5].map(u=>({u,y:4.95,w:1.5,h:1.65}));
  const f=station(POLICE_STATION,{h:7.1,wall:'brick',tone:0xa48b72,trim,front:[...bays,...low,door,...high]});
  // Stone ground floor over the brick, so the entrance reads from across the road.
  f.wall('stucco',0xc9c2b0,-12.56,12.56,.1,3.6,[...bays,...low,door],{out:.07,thick:.14,foot:.72});for(let y=.7;y<3.5;y+=.58)for(const [l,r] of solidSpans(-12.6,12.6,[...bays,...low,{...door,w:3.4}],y))f.box('stucco',0x8f897b,(l+r)/2,y,.143,r-l,.035,.012,1,1,false);
  f.box('stone',trim,0,3.6,.08,25.2,1.02,.2,.9,1);f.box('stone',trim,0,4.62,.12,25.3,.12,.32);
  for(const o of low)f.window(o,{trim,frame:0x22303c,roomHeight:3,depth:4,shop:'office'});for(const o of high)f.window(o,{trim,frame:0x22303c,roomHeight:3,depth:4});
  for(const o of bays)bayDoor(f,o,{colour:0xc9cdca,rows:6,glazed:[4],line:0x8f9694});
  // Glazed double doors under a flat canopy with the blue lamps that mark a police station.
  f.pane(0,.3,-.24,2.2,2.2,{sill:.1,roomHeight:3,depth:5,shop:'office'});f.pane(0,2.6,-.24,2.2,.5,{sill:2.4,roomHeight:3,depth:5});for(const u of [-1.1,0,1.1])f.box('paint',0x22303c,u,.2,-.18,.12,2.95,.12,1,1,false);for(const y of [.2,1.15,2.48,3.05])f.box('paint',0x22303c,0,y,-.18,2.3,.1,.12,1,1,false);for(const e of [-1,1])f.box('metal',0xc9a95a,e*.14,1.0,-.1,.04,.6,.05,1,1,false);
  for(const e of [-1,1]){f.box('stone',trim,e*1.38,.1,.14,.42,3.2,.3,.75,1);f.box('metal',0x25302f,e*1.38,2.62,.4,.08,.06,.34,1,1,false);const [x,z]=f.at(e*1.38,.56),g=new THREE.SphereGeometry(.17,16,12);g.translate(x,2.86,z);kit.shape('blue',0xffffff,g,1,false);f.box('metal',0x25302f,e*1.38,2.64,.56,.18,.06,.18,1,1,false);}
  f.box('stone',trim,0,3.28,.55,4.2,.26,1.1,.9,1);f.box('metal',0x22303c,0,3.54,.55,4.3,.08,1.2);f.box('concrete',0xb3aea2,0,.02,.5,4.4,.13,1,1,1,false);
  letters(f,2,0,4.12,.2,1.3);
  const [px,pz]=f.at(0,-1.4),pole=new THREE.CylinderGeometry(.05,.07,6,10);pole.translate(px,10.9,pz);kit.shape('metal',0xd6d8d4,pole);const ball=new THREE.SphereGeometry(.11,10,8);ball.translate(px,13.95,pz);kit.shape('metal',0xd9b65a,ball);flag(px,12.55,pz+.08);
 }
 // A flag drawn as stripes, with a gentle fixed ripple so it does not read as a board.
 function flag(x,y,z){const wave=u=>Math.sin(u*2.6)*.13*u/2.2,n=14;for(let k=0;k<n;k++){const u=(k+.5)*2.3/n,dx=wave(u);for(let s=0;s<13;s++){const inCanton=u<.92&&s>5;kit.box('cloth',inCanton?0x25345c:s%2?0xeee9df:0xa32a32,x+dx,y+s*.095,z+u,.022,.096,2.3/n+.01,1,1,s===6);}}
  for(let r=0;r<4;r++)for(let c=0;c<5;c++){const u=.12+c*.17;for(const e of [-1,1])kit.box('cloth',0xf2eee6,x+wave(u)+e*.014,y+.66+r*.15,z+u-.02,.004,.045,.045,1,1,false);}}
 function fire(){
  kit.start('fire');const trim=0xcfc4ad,bays=[-1,1].map(e=>({u:e*6,y:.2,w:7.4,h:4.4}));
  const f=station(FIRE_STATION,{h:7,wall:'brick',tone:0xa5503d,trim,front:bays});
  for(const o of bays){bayDoor(f,o,{colour:0xb3261e,rows:7,glazed:[3,4],line:0xe6d9c2});for(const e of [-1,1]){f.box('stone',trim,o.u+e*(o.w/2+.2),.1,.04,.4,4.5,.18,.72,1);f.lantern(o.u+e*(o.w/2+.2),3.3);}f.box('stone',trim,o.u,4.6,.05,o.w+1,.36,.26,.9,1);for(let k=0;k<3;k++)f.box('stone',trim,o.u+(k-1)*o.w*.34,4.58,.1,.34,.46,.24,.95,1,false);}
  f.box('stone',trim,0,5.24,.05,24.6,1.18,.14,.92,1);letters(f,3,0,5.82,.135,1.5);
  // Bell and notice on the pier; the wall below stays clear for the extinguisher.
  f.box('metal',0x3a3f3d,0,3.72,.22,.1,.08,.44);{const [x,z]=f.at(0,.34),g=new THREE.CylinderGeometry(.1,.24,.36,18);g.translate(x,3.5,z);kit.shape('metal',0xc79a45,g,.7);const rim=new THREE.CylinderGeometry(.27,.27,.05,18);rim.translate(x,3.31,z);kit.shape('metal',0xd8ad55,rim);}
  f.box('paint',0x8f1f18,0,2.62,.03,2.6,.4,.05);letters(f,4,0,2.82,.062,.24);
  // Hose tower: the landmark that tells children which building this is.
  const cx=FIRE_STATION.x-5.4,cz=FIRE_STATION.z+8.4,s=3.6,y0=7.1,h=5;for(const n of [[-1,0],[1,0],[0,-1],[0,1]]){const g=kit.face(cx+n[0]*s/2,cz+n[1]*s/2,n);g.wall('brick',0xa5503d,-s/2,s/2,y0,y0+h,[{u:0,y:y0+2.9,w:1.5,h:1.5}]);for(let k=0;k<7;k++)g.box('paint',0x6d6a60,0,y0+2.94+k*.21,-.14,1.5,.13,.12,.7,1,false);g.box('stone',trim,0,y0+2.74,.03,1.9,.16,.22);g.box('stone',trim,0,y0+4.4,.02,1.8,.2,.18);for(const e of [-1,1])g.box('brick',0xa5503d,e*(s/2-.22),y0,.04,.44,h,.12);g.cornice(-s/2,s/2,y0+h-.05,trim,.45);}
  const roof=new THREE.ConeGeometry(s*.78,1.5,4);roof.rotateY(Math.PI/4);roof.translate(cx,y0+h+1.15,cz);kit.shape('metal',0x4f5a57,roof,.85);const tip=new THREE.SphereGeometry(.13,10,8);tip.translate(cx,y0+h+1.98,cz);kit.shape('metal',0xd8ad55,tip);
 }
}
