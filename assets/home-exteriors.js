import * as THREE from 'three';
import {createFacadeKit} from './facade-kit.js';
import {COMMUNITY_HOMES} from './world-rules.js';
// New-look outsides for the 26 neighbourhood homes built by planned-community.js. The house itself
// stays: walls, rooms, doors, garage, porch deck and colliders. This adds cladding just outside the
// walls, real roofs, porches and windows, and replaces only the parts tagged `classicSkin` there.
// 101 Maple Grove (maple-grove-1) is its own scanned model and 139 Willow Way keeps its see-through windows.
export const HOME_PALETTES=Object.freeze([
 {siding:0xddd7c9,masonry:['brick',0xa8705a],roof:0x56585a,accent:0x2c4254,trim:0xf0ece1},
 {siding:0x8c9ea8,masonry:['stone',0xb0a998],roof:0x4a5054,accent:0x2f3a42,trim:0xeeebe2},
 {siding:0xa3ae94,masonry:['brick',0x94715b],roof:0x5a544c,accent:0x3c4f40,trim:0xeee8d9},
 {siding:0xbcae97,masonry:['brick',0x9d7761],roof:0x57504a,accent:0x5a3b2d,trim:0xefe7d6},
 {siding:0xe4e3dc,masonry:['stone',0x9a9b95],roof:0x43484b,accent:0x23282b,trim:0xf2f0ea},
 {siding:0xc1beb0,masonry:['brick',0xa36c58],roof:0x515457,accent:0x3f4a46,trim:0xefebdf},
]);
export const HOME_STYLES=Object.freeze(['colonial','craftsman','farmhouse','traditional']);
const REAL_WINDOWS='maple-grove-20',LANDMARK='maple-grove-1',WALL=.17; // cladding face, measured from the wall line
export const dressedHomes=()=>COMMUNITY_HOMES.filter(h=>h.id!==LANDMARK);
// Where planned-community.js puts the openings, in house coordinates: +z is the street side.
export function homeLayout(home){
 const {w,d}=home,garageX=-w*.23,doorX=w*.2,porchX=w*.28,rearDoorX=w*.24,real=home.id===REAL_WINDOWS,upper=home.plan===3?1.45:1.35,win=(x,y,ww,h,open=real)=>({x,y,w:ww,h,open});
 return {garageX,doorX,porchX,rearDoorX,
  front:[win(w*.4,1.12,1.05,1.35),...[-w*.29,0,w*.29].map(x=>win(x,4.27,upper,1.45))],
  rear:[win(-w*.27,1.2,1.45,1.4,false),...[-w*.27,w*.27].map(x=>win(x,4.27,1.35,1.45))],
  left:[-d*.27,d*.24].flatMap(z=>[1.2,4.27].map(y=>win(z,y,1.1,1.38,real&&!(z<0&&y<2)))),right:[-d*.27,d*.24].flatMap(z=>[1.2,4.27].map(y=>win(z,y,1.1,1.38)))};
}
export function buildHomeExteriors({visualKit}){
 const kit=createFacadeKit({visualKit,name:'New look homes'});
 for(const home of dressedHomes())dress(home);
 return kit.finish();

 function dress(home){
  kit.start(home.street+(home.street==='Maple Street'?home.address:''),home.street+home.address);
  const {w,d}=home,s=home.heading===0?1:-1,L=homeLayout(home),P=HOME_PALETTES[home.palette],style=HOME_STYLES[home.plan],[stoneKind,stoneTone]=P.masonry,front=d/2;
  const place=new THREE.Matrix4().makeRotationY(home.heading).setPosition(home.x,0,home.z);
  const box=(m,c,x,y,z,ww,h,dd,low=1,high=1,shadow=true)=>kit.box(m,c,home.x+s*x,y,home.z+s*z,ww,h,dd,low,high,shadow);
  const shape=(m,c,g,low=1,shadow=true)=>kit.shape(m,c,g.applyMatrix4(place),low,shadow);
  const F=kit.face(home.x,home.z+s*(front+WALL),[0,s]),B=kit.face(home.x,home.z-s*(front+WALL),[0,-s]),R=kit.face(home.x+s*(w/2+WALL),home.z,[s,0]),E=kit.face(home.x-s*(w/2+WALL),home.z,[-s,0]);
  const opening=(o,u)=>{const grow=o.open?.13:0;return {...o,u,y:o.y-grow,w:o.w+grow*2,h:o.h+grow*2};};
  const walls=[
   {f:F,half:w/2+WALL,windows:L.front.map(o=>opening(o,o.x)),gaps:[{u:L.garageX,y:0,w:6.02,h:2.86},{u:L.doorX,y:0,w:1.72,h:2.86}]},
   {f:B,half:w/2+WALL,windows:L.rear.map(o=>opening(o,-o.x)),gaps:[{u:-L.rearDoorX,y:0,w:1.72,h:2.86}]},
   {f:R,half:front+.11,windows:L.right.map(o=>opening(o,-o.x)),gaps:[]},{f:E,half:front+.11,windows:L.left.map(o=>opening(o,o.x)),gaps:[]}];
  // Which walls are masonry at street level, and how the upper storey is clad.
  const clad=style==='farmhouse'?'battens':'boards',base=f=>style==='farmhouse'?['siding',P.siding]:style==='craftsman'&&f!==F?['siding',P.siding]:P.masonry;
  for(const {f,half,windows,gaps} of walls){
   const [kind,tone]=base(f),all=[...windows,...gaps],O={out:-.03,thick:.06,shadow:false};
   f.wall(kind==='siding'?clad:kind,tone,-half,half,.27,3.06,all,{...O,foot:.8});f.wall(clad,P.siding,-half,half,3.2,6.42,all,{...O,foot:.93});
   if(kind==='siding'||style==='craftsman')f.wall(stoneKind,stoneTone,-half,half,.05,kind==='siding'?.62:.27,all,{out:-.01,thick:.08,foot:.75,shadow:false});
   else f.wall('stone',0xb3ab9b,-half,half,.05,.42,all,{out:-.01,thick:.08,foot:.75,shadow:false});
   f.wall('paint',P.trim,-half-.02,half+.02,3.04,3.24,all,{out:0,thick:.09,shadow:false});f.box('paint',P.trim,0,6.24,.01,half*2+.04,.2,.09,.94,1,false);
   for(const e of [-1,1])f.wall('paint',P.trim,e<0?-half-.03:half-.13,e<0?-half+.13:half+.03,.42,6.3,all,{out:.005,thick:.08,shadow:false});
   for(const o of windows)if(!o.open)sash(f,o,f===F);
  }
  frames();roof();porch();details();

  function sash(f,o,street){
   const dark=style==='farmhouse',frame=dark?0x23282b:P.trim,deep=.02,up=o.y>3;
   f.pane(o.u,o.y,-deep-.03,o.w,o.h,{sill:up?.8:.9,roomHeight:2.7,depth:3.6});
   for(const e of [-1,1])f.box('paint',frame,o.u+e*(o.w/2-.03),o.y,-deep,.06,o.h,.05,1,1,false);for(const y of [0,o.h-.06,o.h/2-.03])f.box('paint',frame,o.u,o.y+y,-deep+(y?.004:0),o.w,.06,.05,1,1,false);
   // Colonial sashes have small panes, craftsman ones only up top.
   const bars=style==='colonial'?2:1;for(let k=1;k<=bars;k++)f.box('paint',frame,o.u-o.w/2+k*o.w/(bars+1),style==='craftsman'?o.y+o.h/2:o.y,-deep-.004,.028,style==='craftsman'?o.h/2:o.h,.04,1,1,false);
   if(style==='colonial')for(const y of [.25,.75])f.box('paint',frame,o.u,o.y+o.h*y-.014,-deep-.004,o.w,.028,.04,1,1,false);
   for(const e of [-1,1])f.box('paint',P.trim,o.u+e*(o.w/2+.055),o.y-.02,.03,.12,o.h+.04,.09,.96,1);f.box('paint',P.trim,o.u,o.y+o.h,.04,o.w+.26,.15,.11);f.box('paint',P.trim,o.u,o.y+o.h+.15,.055,o.w+.36,.045,.17);f.box('paint',P.trim,o.u,o.y-.08,.065,o.w+.34,.07,.19);f.box('paint',P.trim,o.u,o.y-.17,.03,o.w+.2,.09,.07,1,1,false);
   if((style==='colonial'||style==='traditional')&&street&&up)for(const e of [-1,1]){const u=o.u+e*(o.w/2+.37);f.box('paint',P.accent,u,o.y-.05,.025,.44,o.h+.12,.05,.94,1);for(let y=o.y+.05;y<o.y+o.h-.08;y+=.095)f.box('paint',P.accent,u,y,.055,.32,.045,.02,.8,1,false);}
   if(street&&!up)f.planter(o.u,o.y-.4,o.w+.2);
  }
  function frames(){
   for(const [f,u,ww] of [[F,L.garageX,3.0],[F,L.doorX,.85],[B,-L.rearDoorX,.85]]){for(const e of [-1,1])f.box('paint',P.trim,u+e*(ww+.09),.1,-.03,.18,2.75,.24,.92,1);f.box('paint',P.trim,u,2.85,-.02,ww*2+.42,.2,.26);f.box('paint',P.trim,u,3.05,.03,ww*2+.56,.05,.32);}
   // Lanterns where the classic lamps were, plus one at the back door.
   F.lantern(L.garageX-3.32,2.02);F.lantern(L.doorX+1.16,2.02);B.lantern(-L.rearDoorX-1.16,2.02);
   if(style!=='farmhouse')for(let k=0;k<3;k++)F.box('stone',0xcfc7b6,L.garageX+(k-1)*2.6,2.83,.1,.26,.34,.12,.95,1,false);
   F.box('paint',0x4a3c30,L.doorX,.3,.42,1.05,.018,.6,1,1,false);
  }
  // Two slopes over a rectangle, in house coordinates. `along` is the ridge direction.
  function gable({x,z,span,length,base,rise,along,ends=[-1,1],over=.42,eave=over,face=['siding',P.siding],vent=true,skin='roof',tone=P.roof}){
   const run=span/2+eave,drop=rise*eave/(span/2),slope=Math.hypot(run,rise+drop),angle=Math.atan2(rise+drop,run),turn=along==='x'?Math.PI/2:0,long=length+over*(ends.length===2?2:1),shift=ends.length===2?0:ends[0]*over/2;
   const frame=new THREE.Matrix4().makeRotationY(turn).setPosition(x,base,z),put=(m,c,g,low=1,shadow=true)=>shape(m,c,g.applyMatrix4(frame),low,shadow);
   const plank=(m,c,e,thick,lift,len,off,wide=slope,slide=0,shadow=true)=>{const g=new THREE.BoxGeometry(wide,thick,len);g.translate(slide,lift,off);g.rotateZ(-e*angle);g.translate(e*run/2,(rise-drop)/2,0);put(m,c,g,1,shadow);};
   for(const e of [-1,1]){plank(skin,tone,e,.09,.12,long,shift);plank('paint',P.trim,e,.06,.045,long-.06,shift);
    // Barge boards, and a gutter along the eaves.
    for(const k of ends)plank('paint',P.trim,e,.24,.0,.05,k*(length/2+over)+0);
    if(eave){const g=new THREE.BoxGeometry(.13,.12,long);g.translate(e*(run+.05),-drop-.0,shift);put('metal',0xdedbd2,g);}}
   const cap=new THREE.BoxGeometry(.3,.07,long+.02);cap.translate(0,rise+.17,shift);put(skin,tone,cap);
   for(const k of ends){const half=span/2-.02,tri=new THREE.Shape();tri.moveTo(-half,-.02);tri.lineTo(half,-.02);tri.lineTo(0,rise);tri.closePath();const g=new THREE.ExtrudeGeometry(tri,{depth:.1,bevelEnabled:false});if(k<0)g.rotateY(Math.PI);g.translate(0,0,k*(length/2-.05));g.deleteAttribute('uv');g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));put(face[0]==='siding'?'boards':face[0],face[1],g);
    if(vent&&rise>1.1){const y=rise*.36,z=k*(length/2+.075);const f=new THREE.BoxGeometry(.78,.78,.05);f.translate(0,y,z);put('paint',P.trim,f);for(let i=0;i<5;i++){const v=new THREE.BoxGeometry(.6,.05,.03);v.translate(0,y-.24+i*.12,z+k*.03);put('paint',0x9c998f,v,1,false);}}}
  }
  function roof(){
   const pitch=style==='farmhouse'?.62:.5,base=6.42,shake=style==='craftsman'?['siding',P.accent]:['siding',P.siding];
   if(style==='farmhouse')gable({x:0,z:0,span:w+.3,length:d+.3,base,rise:pitch*.72*w/2,along:'z',face:['battens',P.siding]});
   else{
    const rise=pitch*d/2;gable({x:0,z:0,span:d+.3,length:w+.3,base,rise,along:'x',face:shake});
    // A front gable runs back until it meets the main slope. Its sides stop at the wall, clear of the rooms below.
    const cross=(x,span)=>{const r=pitch*span/2*1.15,back=r/pitch+.6;gable({x,z:front+.16-back/2,span,length:back,base,rise:r,along:'z',ends:[1],eave:0,face:style==='traditional'?P.masonry:shake});};
    if(style==='craftsman')cross(L.garageX,Math.min(6.9,w*.48));if(style==='traditional'){cross(L.porchX,5.8);cross(L.garageX,4.4);}
    if(style==='colonial')for(const x of home.address===205?[-w*.29,0,w*.29]:[-w*.24,w*.24])dormer(x,pitch,base);
    const cy=base+rise*.55;box(stoneKind,stoneTone,w*.36,cy,-1.4,1.05,rise*.45+1.5,.8,.85,1);box('stone',0xb9b1a1,w*.36,base+rise+1.45,-1.4,1.25,.14,1);for(const e of [-1,1])box('brick',0x8a5a48,w*.36+e*.26,base+rise+1.59,-1.4,.24,.32,.24,.8,1);
   }
   for(const [x,z] of [[-w*.12,-2.2],[w*.1,-3]]){const y=base+(style==='farmhouse'?pitch*.72*(w/2-Math.abs(x)):pitch*(d/2-Math.abs(z))),g=new THREE.CylinderGeometry(.055,.055,.75,8);g.translate(x,y+.3,z);shape('metal',0x8d9190,g,1,false);}
   for(const e of [-1,1]){F.box('metal',0xdedbd2,e*(w/2-.02),.2,.09,.1,5.95,.08,.9,1,false);B.box('metal',0xdedbd2,e*(w/2-.02),.2,.09,.1,5.95,.08,.9,1,false);}
  }
  function dormer(x,pitch,base){
   const z=front-1.0,y=base+pitch*1.0,ww=1.5,h=1.25,back=(h+.45)/pitch;
   box('boards',P.siding,x,y-.25,z-back/2,ww,h+.27,back);const f=kit.face(home.x+s*x,home.z+s*z,[0,s]);
   f.pane(0,y+.16,.015,.8,.95,{sill:.6,roomHeight:2.3,depth:3});for(const e of [-1,0,1])f.box('paint',P.trim,e*.42,y+.12,.04,e?.09:.035,1.03,.07,1,1,false);for(const v of [.1,.6,1.1])f.box('paint',P.trim,0,y+v,.04,.92,v===.6?.045:.09,.07,1,1,false);for(const e of [-1,1])f.box('paint',P.trim,e*(ww/2-.05),y-.1,.03,.12,h+.1,.07);
   gable({x,z:z-back/2,span:ww+.1,length:back,base:y+h,rise:.55,along:'z',ends:[1],over:.16,vent:false});
  }
  function porch(){
   const x0=w*.08,x1=w*.48,z=front+1.42,x=L.porchX,wide=w*.46;
   for(const px of [x0,x1]){
    if(style==='colonial'){box('paint',P.trim,px,.3,z,.36,.12,.36);const g=new THREE.CylinderGeometry(.115,.14,2.36,18);g.translate(px,1.6,z);shape('paint',P.trim,g,.94);box('paint',P.trim,px,2.76,z,.36,.12,.36);}
    else if(style==='craftsman'){box(stoneKind,stoneTone,px,.3,z,.5,.95,.5,.82,1);box('stone',0xc6bfaf,px,1.25,z,.58,.08,.58);const g=new THREE.CylinderGeometry(.16,.235,1.52,4);g.rotateY(Math.PI/4);g.translate(px,2.09,z);const flat=g.toNonIndexed();flat.computeVertexNormals();shape('paint',P.trim,flat,.94);box('paint',P.trim,px,2.8,z,.36,.08,.36);}
    else{box('paint',P.trim,px,.3,z,.24,2.58,.24,.94,1);box('paint',P.trim,px,.3,z,.32,.22,.32);box('paint',P.trim,px,2.7,z,.32,.14,.32);
     if(style==='farmhouse')for(const e of [-1,1]){const g=new THREE.BoxGeometry(.1,.72,.1);g.rotateZ(e*Math.PI/4);g.translate(px+e*.26,2.62,z);if(Math.abs(px+e*.3-x)<wide/2)shape('paint',P.trim,g);}}
   }
   box('paint',P.trim,x,2.88,z,wide,.26,.22);for(const e of [-1,1])box('paint',P.trim,x+e*(wide/2-.11),2.88,front+.82,.22,.26,1.3);box('paint',0xdfe5e2,x,3.1,front+.95,wide,.05,1.6);
   const lamp=new THREE.SphereGeometry(.11,12,8);lamp.scale(1,.7,1);lamp.translate(L.doorX,3.05,front+.95);shape('lamp',0xffffff,lamp,1,false);
   if(style==='traditional'||style==='craftsman')gable({x,z:front+.92,span:wide,length:1.5,base:3.15,rise:wide*.125,along:'z',ends:[1],over:.2,vent:false,face:style==='traditional'?P.masonry:['siding',P.accent]});
   else{const metal=style==='farmhouse',run=1.95,fall=.55,g=new THREE.BoxGeometry(wide+.3,.09,Math.hypot(run,fall));g.rotateX(Math.atan2(fall,run));g.translate(x,3.52,front+1.05);shape(metal?'metal':'roof',metal?0x3f4648:P.roof,g);if(metal)for(let k=0;k<=Math.floor(wide/.45);k++){const r=new THREE.BoxGeometry(.03,.05,Math.hypot(run,fall));r.rotateX(Math.atan2(fall,run));r.translate(x-wide/2+k*.45,3.58,front+1.05);shape('metal',0x3f4648,r,1,false);}
    for(const e of [-1,1]){const t=new THREE.Shape();t.moveTo(.0,0);t.lineTo(1.72,0);t.lineTo(0,.55);t.closePath();const side=new THREE.ExtrudeGeometry(t,{depth:.08,bevelEnabled:false});side.rotateY(-Math.PI/2);side.translate(x+e*(wide/2-.06)+.04,3.14,front+.1);side.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(side.attributes.position.count*2),2));shape('paint',P.siding,side);}
    box('metal',0xdedbd2,x,3.17,front+2.02,wide+.3,.1,.11);}
  }
  function details(){
   // Low flowers in the two beds that already hold shrubs.
   let n=home.address*97+1;const r=()=>{n=(n*16807+11)%2147483647;return n/2147483647;};
   for(const [from,to] of [[-w/2-.2,L.garageX-3.25],[w*.46-.6,w*.46+.6]])for(let k=0;k<(to-from)*14;k++){const bloom=k%2,g=new THREE.IcosahedronGeometry(bloom?.045+r()*.02:.07+r()*.04,0);g.setAttribute('normal',g.attributes.position.clone());const m=g.attributes.normal;for(let i=0;i<m.count;i++){const l=Math.hypot(m.getX(i),m.getY(i),m.getZ(i));m.setXYZ(i,m.getX(i)/l,m.getY(i)/l,m.getZ(i)/l);}
    g.translate(from+r()*(to-from),.15+r()*.06+(bloom?.09:0),front+.95+r()*.26);shape('leaf',bloom?[0xc4506a,0xe3b64a,0xe6dfd2,0x8a63b0][Math.floor(r()*4)]:[0x56823f,0x65934a,0x466f36][k%3],g,.7,false);}
   // Meter box by the air conditioner.
   E.box('metal',0x9aa09e,-(front-.7),1.2,.08,.32,.5,.14,.9,1);E.box('metal',0x7b817f,-(front-.7),.2,.05,.05,1,.05,1,1,false);
  }
 }
}
