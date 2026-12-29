import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {createFacadeKit} from './facade-kit.js';
import {ROOM_LAMPS} from './room-lamps.js';
import {furnitureShadows} from './civic-interiors.js';
import {CLOTHES} from './wardrobe.js';
import {DISPLAY_TABLES} from './clothing-world.js';
// New-look fittings for Thread & Sole. Racks, counter, plinths and mirror stand where the classic pieces stand and
// keep their colliders. The two display tables are new and bring their own (clothing-world.js). Stock uses the colours
// the shop really sells.
const F=.21,V=(x,y,z)=>new THREE.Vector3(x,y,z),OAK=0xa67c52,WALNUT=0x5f4029,IRON=0x232627,CREAM=0xeee6d6,BRASS=0xb08d57,STONE=0xcfc8bb;
const colours=slot=>CLOTHES.filter(c=>c.slot===slot&&c.color!=null).map(c=>c.color);
export function buildClothingInterior({visualKit,document=globalThis.document}){
 const kit=createFacadeKit({visualKit,name:'New look clothing store'}),letters=kit.lettering(document,[{text:'THREAD & SOLE',colour:'#3a2f27'}]);kit.start('clothing');
 const dark=[];let at=new THREE.Matrix4(),n=29;const rnd=()=>{n=(n*16807+11)%2147483647;return n/2147483647;},shade=(x,z,w,d,k=.55,flat=.5)=>dark.push([x,z,w,d,k,flat]);
 const tops=colours('top'),bottoms=colours('bottom'),shoes=[...colours('shoes'),0xe8e2d6,0x5a3a26,0x2b2f36],hats=[...colours('hat'),0xb8a381],bags=[...colours('backpack'),0x7a5236];
 const place=(x,y,z,turn=0)=>{at=new THREE.Matrix4().makeRotationY(turn).setPosition(x,y,z);};
 const put=(m,c,g,low=1,shadow=true)=>kit.shape(m,c,g.applyMatrix4(at),low,shadow);
 const soft=(m,c,x,y,z,w,h,d,r=.012,low=1,turn=0)=>{const g=new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2.01,h/2.01,d/2.01));if(turn)g.rotateY(turn);g.translate(x,y+h/2,z);put(m,c,g,low);};
 const rod=(m,c,a,b,r0,r1=r0,sides=8)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),sides);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);put(m,c,g);};
 const turned=(m,c,x,y,z,profile,sides=20,low=1,deep=1)=>{const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),sides);if(deep!==1)g.scale(1,1,deep);g.translate(x,y,z);put(m,c,g,low);};
 const ball=(m,c,x,y,z,r,sx=1,sy=1,sz=1)=>{const g=new THREE.SphereGeometry(r,14,10);g.scale(sx,sy,sz);g.translate(x,y,z);put(m,c,g,.8);};

 walls();rack(37,27,0);rack(37,34,4);counter();for(const [i,t] of DISPLAY_TABLES.entries())table(t,i);mannequin(46.8,29,tops[2],bottoms[1],-1.25);mannequin(46.8,35,tops[3],bottoms[2],-1.7);mirror();floor();lamps();
 const set=kit.finish();set.group.add(furnitureShadows(dark,'New look clothing store: contact shadows'));return set;

 // ---- Stock
 // A top as cloth: sloped shoulders, short sleeves and a hem, seen from its +z side. y is the hanger's bar.
 function shirt(x,y,z,turn,c,k=1){
  const s=new THREE.Shape();s.moveTo(-.075,0);s.quadraticCurveTo(0,-.055,.075,0);s.lineTo(.2,-.055);s.quadraticCurveTo(.27,-.12,.305,-.27);s.lineTo(.215,-.3);s.lineTo(.19,-.21);s.quadraticCurveTo(.185,-.45,.2,-.66);s.quadraticCurveTo(0,-.69,-.2,-.66);s.quadraticCurveTo(-.185,-.45,-.19,-.21);s.lineTo(-.215,-.3);s.lineTo(-.305,-.27);s.quadraticCurveTo(-.27,-.12,-.2,-.055);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.022,bevelEnabled:true,bevelThickness:.012,bevelSize:.008,bevelSegments:1,curveSegments:4});
  // Folds: the cloth swings in and out more towards the hem.
  const p=g.attributes.position,ph=rnd()*6;for(let i=0;i<p.count;i++){const q=Math.min(1,-p.getY(i)/.66);p.setZ(i,p.getZ(i)-.011+Math.sin(p.getX(i)*26+ph)*.014*q);}
  g.computeVertexNormals();g.scale(k,k,1);g.rotateY(turn);g.translate(x,y,z);put('inside',c,g,.72);
  const bar=new THREE.TorusGeometry(.028,.004,5,10,Math.PI*1.4);bar.rotateY(turn);bar.translate(x,y+.05,z);put('steel',0xb9bdb8,bar);
 }
 function folded(x,y,z,count,palette,turn=0,start=0,w=.27,d=.33){for(let k=0;k<count;k++)soft('inside',palette[(start+(k>>1))%palette.length],x+(rnd()-.5)*.012,y+k*.043,z+(rnd()-.5)*.012,w,.041,d,.018,.82,turn);}
 function shoe(x,y,z,c,turn){const g=new THREE.CapsuleGeometry(.042,.15,4,10);g.rotateX(Math.PI/2);g.scale(1,.8,1);const u=new THREE.SphereGeometry(.05,10,8);u.scale(.86,1.15,1.15);u.translate(0,.045,-.06);const sole=new RoundedBoxGeometry(.088,.022,.25,1,.01);sole.translate(0,-.032,0);
  for(const [m,q,k] of [['satin',g,c],['satin',u,c],['inside',sole,0xf1ede4]]){q.rotateY(turn);q.translate(x,y+.043,z);put(m,k,q,.8);}}
 function pair(x,y,z,c,turn){for(const e of [-1,1])shoe(x+Math.cos(turn)*e*.055,y,z-Math.sin(turn)*e*.055,c,turn+e*.05);}
 function hat(x,y,z,c){turned('inside',c,x,y,z,[[0,.004],[.17,.0],[.172,.01],[.1,.018],[.095,.07],[.08,.115],[.03,.125],[0,.122]],24,.8);turned('inside',IRON,x,y+.018,z,[[.099,0],[.099,.022]],24);}
 function bag(x,y,z,c,turn=0){soft('inside',c,x,y,z,.28,.36,.15,.05,.78,turn);soft('inside',c,x+Math.sin(turn)*.085,y+.04,z+Math.cos(turn)*.085,.2,.16,.05,.02,.9,turn);rod('inside',IRON,V(x-.04,y+.35,z),V(x-.04,y+.42,z),.008);rod('inside',IRON,V(x+.04,y+.35,z),V(x+.04,y+.42,z),.008);rod('inside',IRON,V(x-.04,y+.42,z),V(x+.04,y+.42,z),.009);}

 // ---- Fittings
 // Two rails back to back, garments facing along them, folded stock and shoes on the plinth.
 function rack(x,z,first){
  soft('satin',OAK,x,F,z,1.46,.15,3.96,.015,.8);shade(x,z,1.0,2.3,.6,.62);
  for(const dz of [-1.86,1.86]){for(const e of [-1,1])rod('metal',IRON,V(x+e*.36,F+.15,z+dz),V(x+e*.36,F+1.62,z+dz),.018);rod('metal',IRON,V(x-.36,F+1.62,z+dz),V(x+.36,F+1.62,z+dz),.018);rod('metal',IRON,V(x-.36,F+.5,z+dz),V(x+.36,F+.5,z+dz),.012);}
  for(const e of [-1,1]){rod('steel',BRASS,V(x+e*.36,F+1.62,z-1.86),V(x+e*.36,F+1.62,z+1.86),.016);
   for(let k=0,u=-1.7,c=first+(e>0?0:3);u<1.72;k++){const gap=k%7===6?.16:.078;if(k%7===0)c++;shirt(x+e*.36,F+1.55,z+u,(rnd()-.5)*.16,tops[c%tops.length],.98+rnd()*.05);u+=gap;}
   for(let k=0;k<6;k++)if((k+first)%3)folded(x+e*.36,F+.15,z-1.5+k*.6,3+(k%3),bottoms,Math.PI/2,k+first,.25,.36);else pair(x+e*.4,F+.15,z-1.5+k*.6,shoes[(k+first)%shoes.length],e*Math.PI/2);}
 }
 function counter(){
  const x=45,z=22,top=1.34;shade(x,z,3,1.0,.62,.7);soft('inside',0x1c1d1e,x,F,z,4.86,.1,1,.01);soft('inside',0x3c4247,x,F+.1,z,4.96,top-F-.16,1.1,.012,.8);
  // Upright oak slats on the customer side.
  for(let k=0;k<31;k++)soft('satin',OAK,x-2.4+k*.16,F+.12,z+.555,.125,top-F-.2,.03,.006,.78);
  soft('satin',0xd9d2c4,x,top-.06,z,5.16,.06,1.28,.014);
  // Till, card reader, folded sale, paper bags and a small vase.
  soft('metal',IRON,46.1,top,22.05,.2,.02,.16,.006);rod('metal',IRON,V(46.1,top+.02,22.05),V(46.1,top+.2,22.02),.014);{const g=new RoundedBoxGeometry(.36,.25,.02,1,.008);g.rotateX(.35);g.translate(46.1,top+.29,22);put('metal',IRON,g);const p=new THREE.PlaneGeometry(.32,.21);p.rotateX(-.35);p.rotateY(Math.PI);p.translate(46.1,top+.294,21.987);put('lamp',0xbfd8e6,p,1,false);}
  soft('metal',IRON,45.55,top,22.32,.09,.035,.16,.012);folded(44.6,top,22.12,2,tops,.1,3);for(let k=0;k<4;k++)soft('inside',CREAM,43.35+k*.035,top,21.9+k*.03,.28,.34,.09,.006,.9);
  turned('satin',0x6d8580,47.1,top,22.25,[[0,0],[.05,0],[.075,.07],[.05,.17],[.032,.2],[.038,.22]],18);for(let k=0;k<9;k++){const a=k*2.4,r=.05+rnd()*.09,h=.36+rnd()*.16;rod('leaf',0x55743f,V(47.1,top+.2,22.25),V(47.1+Math.cos(a)*r,top+h,22.25+Math.sin(a)*r),.004,.003,5);ball('leaf',[0xe6d7c8,0xc98a7a,0x7d9468][k%3],47.1+Math.cos(a)*r,top+h,22.25+Math.sin(a)*r,.026,1,.8,1);}
 }
 // A wooden table beside the central aisle, sold from both sides. Drawn lengthways, then turned along the aisle.
 function table(t,i0){
  const x=0,z=0,w=t.d,d=t.w,top=F+.8;shade(t.x,t.z,d*.66,w*.62,.5,.45);place(t.x,0,t.z,Math.PI/2);
  soft('satin',WALNUT,x,top-.05,z,w,.05,d,.014);for(const a of [-1,1])for(const b of [-1,1])rod('satin',WALNUT,V(x+a*(w/2-.1),top-.05,z+b*(d/2-.1)),V(x+a*(w/2-.07),F,z+b*(d/2-.07)),.032,.022);soft('satin',WALNUT,x,F+.24,z,w-.24,.03,d-.22,.008);
  for(let i=0;i<5;i++)for(const e of [-1,1])folded(x-w/2+.3+i*.46,top,z+e*.24,3+((i*2+e+7)%4),(i+i0)%2?bottoms:tops,0,i*2+i0*3+(e>0?1:0));
  for(let k=0;k<5;k++)pair(x-.9+k*.45,F+.27,z+.12,shoes[(k+i0*2)%shoes.length],k%2?.2:-.2);
  bag(x-.62,F+.27,z-.22,bags[i0%bags.length]);hat(x+w/2-.3,top+.19,z+.24,hats[i0%hats.length]);place(0,0,0);
 }
 function mannequin(x,z,top,trousers,turn){
  soft('inside',0xe3dccf,x,F,z,1.96,.12,1.96,.02,.8);shade(x,z,1.3,1.3,.55,.7);place(x,F+.12,z,turn);
  const skin=0xddd5c8;
  for(const e of [-1,1]){const step=e*.05;turned('inside',trousers,e*.095,.06,step,[[.052,0],[.062,.02],[.074,.4],[.092,.72],[.1,.84],[.02,.86]],14,.72);shoe(e*.095,0,step+.05,0xe8e2d6,0);
   // Sleeve, then a bare forearm.
   rod('inside',top,V(e*.185,1.42,0),V(e*.245,1.2,.01),.058,.062,12);rod('inside',skin,V(e*.24,1.22,.01),V(e*.262,.93,.07),.034,.024,10);ball('inside',skin,e*.265,.89,.08,.032,.7,1.35,1);}
  ball('inside',trousers,0,.93,0,.165,1.02,.72,.72);
  turned('inside',top,0,.88,0,[[.165,0],[.17,.03],[.152,.2],[.17,.4],[.19,.5],[.165,.57],[.085,.615],[.06,.62]],24,.74,.62);
  rod('inside',skin,V(0,1.46,0),V(0,1.57,.01),.05,.045,12);ball('inside',skin,0,1.68,.015,.098,.82,1.16,.95);
  place(x,F+.12,z,0);rod('steel',0xb9bdb8,V(-.0,.0,-.0),V(0,.9,0),.012);place(0,0,0);
  bag(x+.62,F+.12,z-.55,bags[(z>30?1:0)%bags.length],.4);
 }
 function mirror(){const x=48.61;for(const e of [-1,1])soft('satin',WALNUT,x,.45,29+e*.98,.09,2.5,.09,.012);for(const y of [.45,2.88])soft('satin',WALNUT,x,y,29,.09,.09,2.05,.012);soft('steel',0xc3cccc,x+.01,.52,29,.02,2.38,1.9,.002);}
 // Slatted oak behind the racks and the counter, with shelves, face-out shirts and the shop's name.
 function walls(){
  const X=35.32;kit.box('inside',0x6e4f33,X+.005,F,30.6,.012,3.3,12.8,.8,1,false);for(let z=24.35;z<37;z+=.25)soft('satin',OAK,X+.018,F,z,.03,3.3,.21,.006,.72);soft('satin',WALNUT,X+.04,F+3.3,30.6,.1,.07,12.9,.01);
  for(const [i,z] of [27,34].entries()){for(const y of [2.1,2.62]){soft('satin',WALNUT,X+.19,F+y,z,.34,.035,3.7,.008);for(let k=0;k<7;k++){const u=z-1.55+k*.52,j=k+i*3+(y>2.4?2:0);if(j%4===3)hat(X+.2,F+y+.035,u,hats[j%hats.length]);else if(j%5===4)bag(X+.2,F+y+.035,u,bags[j%bags.length],Math.PI/2);else folded(X+.2,F+y+.035,u,3+j%4,j%2?bottoms:tops,Math.PI/2,j);}}}
  for(const [k,z] of [29.7,30.5,31.3].entries()){rod('steel',BRASS,V(X,F+2.3,z),V(X+.24,F+2.3,z),.01);shirt(X+.2,F+2.24,z,Math.PI/2,tops[(k*2+1)%tops.length],1.12);}
  const Z=20.33;kit.box('inside',0x6e4f33,42.05,F,Z+.005,12,3.3,.012,.8,1,false);for(let x=36.2;x<48;x+=.25)soft('satin',OAK,x,F,Z+.018,.21,3.3,.03,.006,.72);soft('satin',WALNUT,42.05,F+3.3,Z+.04,12.1,.07,.1,.01);
  for(const y of [.28,.72,1.16,1.6,2.04]){soft('satin',WALNUT,39.1,F+y,Z+.18,4.2,.035,.3,.008);for(let k=0;k<10;k++){const u=37.2+k*.42;if(y<1)pair(u,F+y+.035,Z+.19,shoes[(k*2+(y>.5?1:0))%shoes.length],(k%3-1)*.12);else if(y<1.5)folded(u,F+y+.035,Z+.19,4+k%3,bottoms,0,k,.3,.24);else if(y<2)k%2?hat(u,F+y+.035,Z+.19,hats[k%hats.length]):folded(u,F+y+.035,Z+.19,5,tops,0,k,.3,.24);else if(k%3===1)bag(u,F+y+.035,Z+.19,bags[k%bags.length]);}}
  for(const x of [36.98,39.1,41.22])soft('satin',WALNUT,x,F,Z+.18,.035,2.36,.31,.006);
  soft('inside',CREAM,45,F+1.72,Z+.05,4.3,.95,.04,.012);letters(kit.face(45,Z+.08,[0,1]),0,0,F+2.2,.01,.56);
  // Two framed colour studies on the wall by the till.
  for(const [z,cs] of [[24.4,[0xb85c4a,0xd8b98c,0x3b6a78]],[26.1,[0x63805d,0xe0c9a2,0x253d59]]]){const P=48.67;soft('satin',WALNUT,P-.02,F+1.25,z,.04,1.5,1.15,.008);soft('inside',CREAM,P-.044,F+1.3,z,.012,1.4,1.05,.004);for(const [k,c] of cs.entries())soft('inside',c,P-.052-k*.002,F+1.45+k*.36,z+(k-1)*.14,.008,.46,.52,.003);}
  // Shelves behind the mannequins.
  const R=48.67;for(const y of [.5,1.05,1.6,2.15]){soft('satin',WALNUT,R-.17,F+y,35,.32,.035,5.2,.008);for(let k=0;k<10;k++){const u=32.7+k*.5,j=k+Math.round(y*2);if(y<1)pair(R-.18,F+y+.035,u,shoes[j%shoes.length],-Math.PI/2);else if(j%5===2)bag(R-.18,F+y+.035,u,bags[j%bags.length],-Math.PI/2);else folded(R-.18,F+y+.035,u,3+j%4,j%2?tops:bottoms,Math.PI/2,j);}}
  for(const z of [32.4,35,37.6])soft('satin',WALNUT,R-.17,F+.3,z,.33,2.05,.035,.006);
 }
 function floor(){soft('inside',0x8f8472,42,F+.012,31,4.6,.014,5.2,.005);soft('inside',0xd8cfbd,42,F+.014,31,4.3,.015,4.9,.005);}
 // Ceiling tracks. Each head points where its light goes.
 function lamps(){
  for(const [x,z] of [[39.6,31],[44.4,31.5]])kit.box('metal',0x20272a,x,3.98,z,.05,.04,11,1,1,false);kit.box('metal',0x20272a,42,3.98,23.4,9.4,.04,.05,1,1,false);
  for(const [from,to] of ROOM_LAMPS.clothing.tracks){const a=V(...from),dir=V(...to).sub(a).normalize(),turn=new THREE.Quaternion().setFromUnitVectors(V(0,-1,0),dir);
   for(const e of [-1.1,0,1.1]){const can=new THREE.CylinderGeometry(.055,.07,.2,14),bulb=new THREE.CylinderGeometry(.056,.056,.02,14);bulb.translate(0,-.1,0);const along=from[2]<24?[a.x+e,a.y+.14,a.z]:[a.x,a.y+.14,a.z+e];for(const [m,q,c] of [['metal',can,0x20272a],['bulb',bulb,0xffffff]]){q.applyQuaternion(turn);q.translate(...along);kit.shape(m,c,q,1,false);}}}
 }
}
