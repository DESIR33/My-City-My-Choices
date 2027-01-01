// Every order at Maple Cafe and Maple Bakery as something you can recognise: on the pick-up tray, in a hand and on the table.
// One small mesh each, coloured per vertex, all sharing one material.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const CHINA=0xf4eee2,COFFEE=0x3a2014,CREMA=0xa9713c,FOAM=0xf1dfc3,TOAST=0xc98a3f,CRUST=0x8f5524,CHEESE=0xf0ac2c;
export const foodMaterial=new THREE.MeshStandardMaterial({name:'Cafe order',color:0xffffff,vertexColors:true,roughness:.42});
export const FOOD=new Set(['sandwich','fruit','roll','croissant','muffin']);
export function sculpt(build){
 const list=[],shade=new THREE.Color(),add=(g,c,x=0,y=0,z=0)=>{g.translate(x,y,z);const m=g.index?g.toNonIndexed():g,n=m.attributes.position.count,colour=new Float32Array(n*3);shade.set(c);for(let i=0;i<n;i++)colour.set([shade.r,shade.g,shade.b],i*3);m.setAttribute('color',new THREE.BufferAttribute(colour,3));list.push(m);};
 build({add,
  turned:(c,profile,y=0,sides=22)=>add(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),sides),c,0,y),
  disc:(c,y,r,h=.002,x=0,z=0)=>add(new THREE.CylinderGeometry(r,r,h,20),c,x,y,z),
  ball:(c,x,y,z,r,sy=1)=>{const g=new THREE.SphereGeometry(r,10,7);g.scale(1,sy,1);add(g,c,x,y,z);},
  ring:(c,x,y,r,t)=>add(new THREE.TorusGeometry(r,t,6,14),c,x,y,0)});
 return mergeGeometries(list,false);
}
const cup=(t,r,h,c,drink)=>{t.turned(c,[[0,.003],[r*.62,.003],[r*.7,.008],[r,h*.55],[r,h],[r*.9,h],[r*.9,h*.8],[0,h*.8]]);t.disc(drink,h*.84,r*.9);t.ring(c,r+h*.16,h*.52,h*.27,h*.07);};
const saucer=(t,r)=>t.turned(CHINA,[[0,0],[r*.6,0],[r,.012],[r*.98,.016],[r*.55,.006],[0,.006]]);
export const wedge=(points,h)=>{const s=new THREE.Shape(points.map(p=>new THREE.Vector2(...p))),g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);return g;};
// Half a grilled cheese, cut corner to corner, lying flat with its toasted side up.
export function half(t,x,y,z,turn){
 const put=(g,c)=>{g.rotateY(turn);t.add(g,c,x,y,z);},corner=(k,h,c,up)=>{const g=wedge([[-.062*k,-.031*k],[.062*k,-.031*k],[0,.031*k]],h);g.translate(0,up,0);put(g,c);};
 corner(1,.014,CRUST,0);corner(.94,.0155,TOAST,0);corner(1.07,.007,CHEESE,.0145);corner(1,.014,CRUST,.021);corner(.94,.0155,TOAST,.021);
 for(const u of [-.026,0,.026]){const g=new THREE.BoxGeometry(.005,.001,.05-Math.abs(u)*.9);g.translate(u,.037,.008+Math.abs(u)*.35);put(g,CRUST);}
}
const strawberry=(t,x,y,z,r=.016)=>{const g=new THREE.ConeGeometry(r,r*2.1,9);g.rotateX(Math.PI);t.add(g,0xc42a2f,x,y+r,z);t.ball(0xc42a2f,x,y+r*1.9,z,r*.98,.5);t.disc(0x4f8a3a,y+r*2.4,r*.7,.003,x,z);};
const plate=(t,r=.085)=>t.turned(CHINA,[[0,0],[r*.62,0],[r,.011],[r*.975,.015],[r*.6,.006],[0,.006]],0,26);
// A roll with a pale floury split along the top.
export function roll(t,y){t.ball(0xb06c2c,0,y+.027,0,.046,.62);t.ball(0xc98a45,0,y+.031,0,.043,.66);const g=new THREE.SphereGeometry(.0437,16,10);g.scale(.98,.68,.2);t.add(g,0xf0dcb4,0,y+.031,0);}
// Rolled dough: fat rings in the middle, thin ends bent round into a crescent.
export function croissant(t,y){for(let k=-4;k<=4;k++){const a=k*.27,r=.031*(1-.62*Math.pow(Math.abs(k)/4.4,1.5)),g=new THREE.SphereGeometry(r,10,7);g.scale(.62,.86,1);g.rotateY(a);t.add(g,k%2?0xb8702a:0xd59a4c,Math.sin(a)*.068,y+r*.84,.068-Math.cos(a)*.068);}}
export function muffin(t,y){t.turned(0xe9d9b8,[[0,0],[.026,0],[.034,.036],[.03,.036],[0,.034]],y,20);for(let k=0;k<20;k++){const a=k*Math.PI/10,g=new THREE.BoxGeometry(.003,.034,.002);g.translate(0,y+.018,.0305);g.rotateY(a);t.add(g,0xcdb88e);}t.ball(0xc98f4a,0,y+.043,0,.041,.62);for(const [a,r,h] of [[.3,.026,.059],[1.7,.018,.064],[3,.028,.057],[4.3,.02,.063],[5.4,.03,.054],[2.4,.005,.068]])t.ball(0x3a3566,Math.cos(a)*r,y+h,Math.sin(a)*r,.0066);}
const MODELS={
 coffee:t=>cup(t,.043,.095,CHINA,COFFEE),
 espresso:t=>{saucer(t,.062);cup({...t,turned:(c,p,y=0)=>t.turned(c,p,y+.008),disc:(c,y,r)=>t.disc(c,y+.008,r),ring:(c,x,y,r,w)=>t.ring(c,x,y+.008,r,w)},.031,.052,CHINA,CREMA);t.disc(COFFEE,.054,.019);},
 latte:t=>{saucer(t,.082);cup({...t,turned:(c,p,y=0)=>t.turned(c,p,y+.008),disc:(c,y,r)=>t.disc(c,y+.008,r),ring:(c,x,y,r,w)=>t.ring(c,x,y+.008,r,w)},.058,.066,CHINA,CREMA);
  // Milk poured as a heart.
  const s=new THREE.Shape();s.moveTo(0,-.034);s.bezierCurveTo(.05,0,.03,.036,0,.014);s.bezierCurveTo(-.03,.036,-.05,0,0,-.034);const g=new THREE.ShapeGeometry(s,8);g.rotateX(-Math.PI/2);t.add(g,FOAM,0,.0655,0);},
 cocoa:t=>{cup(t,.045,.092,0xa8322c,0x5b3322);for(let k=0;k<3;k++)t.ball(0xfbf3e6,0,.086+k*.012,0,.034-k*.009,.45);for(const [x,z] of [[.024,.012],[-.02,.02],[-.006,-.027]]){const g=new THREE.CylinderGeometry(.008,.008,.012,9);g.rotateX(.5);t.add(g,0xffffff,x,.094,z);}},
 juice:t=>{t.turned(0xdfeaea,[[0,0],[.03,0],[.0305,.008]]);t.turned(0xf08a1d,[[.0305,.008],[.0362,.1],[0,.1]]);t.turned(0xdfeaea,[[.0362,.1],[.0375,.122],[.0355,.122],[.0345,.1]]);const straw=new THREE.CylinderGeometry(.0035,.0035,.15,7);straw.rotateZ(-.2);t.add(straw,0x2f7d6a,.012,.105,-.008);const slice=new THREE.CylinderGeometry(.021,.021,.005,18);slice.rotateX(Math.PI/2);t.add(slice,0xf6a531,-.034,.124,0);const pith=new THREE.TorusGeometry(.02,.0028,6,18);t.add(pith,0xe8761a,-.034,.124,0);},
 fruit:t=>{t.turned(0x7f9488,[[0,0],[.045,0],[.05,.006],[.085,.05],[.081,.05],[.05,.016],[0,.016]]);t.disc(0xe9a13b,.036,.064,.004);for(let k=0;k<5;k++){const a=k*1.257;strawberry(t,Math.cos(a)*.045,.034,Math.sin(a)*.045);}for(let k=0;k<4;k++){const a=k*1.571+.5;t.ball(0x34406f,Math.cos(a)*.027,.052,Math.sin(a)*.027,.0095);}for(const a of [.2,2.3,4.4]){const g=new THREE.CylinderGeometry(.021,.021,.006,16,1,false,0,Math.PI);g.rotateX(.9);g.rotateY(a);t.add(g,0xf39a26,Math.cos(a)*.03,.056,Math.sin(a)*.03);}for(const a of [1.1,3.6]){const g=new THREE.CylinderGeometry(.024,.024,.008,14,1,false,0,2);g.rotateX(1.1);g.rotateY(a);t.add(g,0xbfd36a,Math.cos(a)*.012,.062,Math.sin(a)*.012);}},
 sandwich:t=>{t.turned(CHINA,[[0,0],[.075,0],[.118,.013],[.115,.017],[.072,.006],[0,.006]],0,28);half(t,-.012,.006,.032,.15);half(t,.02,.014,-.03,2.7);for(const [x,z,a] of [[-.07,-.03,.4],[-.078,-.012,1.3],[-.06,-.05,2.2]]){const g=new THREE.SphereGeometry(.013,8,5);g.scale(1,.35,.7);g.rotateY(a);t.add(g,0xe0b04a,x,.013,z);}},
 roll:t=>{plate(t);roll(t,.006);},
 croissant:t=>{plate(t,.092);croissant(t,.006);},
 muffin:t=>{plate(t);muffin(t,.006);},
 milk:t=>{t.turned(0xdfeaea,[[0,0],[.028,0],[.029,.008]]);t.turned(0xfbf8f0,[[.029,.008],[.0335,.084],[0,.084]]);t.turned(0xdfeaea,[[.0335,.084],[.035,.105],[.033,.105],[.032,.084]]);const g=new THREE.CylinderGeometry(.0305,.0298,.02,22,1,true);t.add(g,0x4f7f96,0,.04,0);},
 // On the baker's board during a shift.
 bowl:t=>{t.turned(0xe9e2d2,[[0,0],[.055,0],[.06,.008],[.105,.05],[.125,.095],[.128,.1],[.12,.1],[.1,.055],[0,.05]],0,30);t.turned(0xf3e6c8,[[0,.078],[.05,.082],[.09,.072],[.108,.068]],0,24);const g=new THREE.CylinderGeometry(.006,.006,.24,8);g.rotateZ(-.75);t.add(g,0xb98a52,.09,.135,.02);},
 // What a hand lifts to the mouth, while the plate stays on the table.
 'bite-sandwich':t=>half(t,0,-.018,0,0),
 'bite-fruit':t=>{const f=new THREE.CylinderGeometry(.0028,.004,.13,6);f.rotateZ(Math.PI/2-.35);t.add(f,0xb9bdb8,.03,-.01,0);strawberry(t,-.035,-.03,0,.015);},
 'bite-roll':t=>roll(t,-.03),
 'bite-croissant':t=>croissant(t,-.03),
 'bite-muffin':t=>muffin(t,-.03),
};
const shapes=new Map(),shape=id=>{if(!shapes.has(id)){const g=sculpt(MODELS[id]);g.computeBoundingBox();shapes.set(id,g);}return shapes.get(id);};
function model(id,name){const g=shape(id),m=new THREE.Mesh(g,foodMaterial);m.name=name;m.castShadow=m.receiveShadow=true;return m;}
// The origin sits half way up a drink, where fingers go, and under a plate. `foot` is how far that is above the table.
export function orderModel(id){const group=new THREE.Group(),m=model(MODELS[id]?id:'coffee','Order: '+id),h=m.geometry.boundingBox.max.y,foot=FOOD.has(id)?0:h*.45;m.position.y=-foot;group.add(m);group.userData.foot=foot;return group;}
export function biteModel(id){const group=new THREE.Group(),m=model('bite-'+(FOOD.has(id)?id:'sandwich'),'Bite: '+id);m.position.y=.1;group.add(m);return group;} // .1: from the wrist to the fingers
