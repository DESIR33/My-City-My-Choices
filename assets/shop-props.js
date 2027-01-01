// Things you can hold, fill and count while working in a shop: cups that fill up, slices, money, and shop fittings that
// move. One small mesh each, coloured per vertex like the finished orders in cafe-food.js and sharing their material.
import * as THREE from 'three';
import {sculpt,wedge,foodMaterial,croissant,muffin,roll} from './cafe-food.js';
const CHINA=0xf4eee2,glass=new THREE.MeshStandardMaterial({name:'Shop glass',color:0xe6f2f2,transparent:true,opacity:.42,roughness:.12,depthWrite:false,side:THREE.DoubleSide});
const shapes=new Map();
export function prop(key,build,material=foodMaterial){if(!shapes.has(key))shapes.set(key,sculpt(build));const m=new THREE.Mesh(shapes.get(key),material);m.name='Prop: '+key;m.castShadow=m.receiveShadow=material!==glass;return m;}
const open=(t,r,h,c,ring=true)=>{t.turned(c,[[0,.003],[r*.62,.003],[r*.7,.008],[r,h*.55],[r,h],[r*.9,h],[r*.84,h*.5],[r*.6,.012],[0,.012]]);if(ring)t.ring(c,r+h*.16,h*.52,h*.27,h*.07);};
const saucer=(t,r)=>t.turned(CHINA,[[0,0],[r*.6,0],[r,.012],[r*.98,.016],[r*.55,.006],[0,.006]]);
// Radius, height, foot above the table, colour, and whether it stands on a saucer.
const VESSELS={mug:[.043,.095,0,CHINA],small:[.031,.052,.008,CHINA,.062],big:[.058,.066,.008,CHINA,.082],red:[.045,.092,0,0xa8322c],glass:[.037,.122,0,null],bowl:[.083,.05,0,0x7f9488]};
const DRINK={brew:0x3a2014,shot:0xa9713c,milk:0xf1dfc3,squeeze:0xf08a1d,choc:0x5b3322};
// An empty cup, glass or bowl whose contents can be seen rising: `fill(level, colour)`.
export function vessel(kind){
 const [r,h,foot,c,plate]=VESSELS[kind],g=new THREE.Group();g.name='Vessel: '+kind;
 if(kind==='glass')g.add(prop('glass',t=>t.turned(0xffffff,[[0,0],[.03,0],[.0375,.122]]),glass));
 else if(kind==='bowl')g.add(prop('bowl-empty',t=>t.turned(c,[[0,0],[.045,0],[.05,.006],[.085,.05],[.081,.05],[.05,.016],[0,.016]])));
 else{const m=prop('empty-'+kind,t=>{if(plate)saucer(t,plate);const up={...t,turned:(q,p)=>t.turned(q,p,foot),ring:(q,x,y,a,b)=>t.ring(q,x,y+foot,a,b)};open(up,r,h,c);});g.add(m);}
 const liquid=new THREE.Mesh(new THREE.CylinderGeometry(1,.8,1,22),new THREE.MeshStandardMaterial({name:'Shop drink',color:DRINK.brew,roughness:.3}));liquid.visible=false;g.add(liquid);
 g.userData={foot:0,kind,fill(level,what){liquid.visible=level>.02;const top=h*.86*level,w=r*(.66+.25*level)*(kind==='glass'?.97:.93);liquid.scale.set(w,Math.max(.002,top),w);liquid.position.y=foot+.006+top/2;if(what)liquid.material.color.setHex(DRINK[what]??what);}};
 return g;
}
const fruits={berry:t=>{for(let k=0;k<5;k++){const a=k*1.257,g=new THREE.ConeGeometry(.016,.034,9);g.rotateX(Math.PI);t.add(g,0xc42a2f,Math.cos(a)*.045,.042,Math.sin(a)*.045);}},blue:t=>{for(let k=0;k<6;k++)t.ball(0x34406f,Math.cos(k)*.026,.045+(k%2)*.008,Math.sin(k)*.026,.0105);},orange:t=>{for(const a of [.2,2.3,4.4]){const g=new THREE.CylinderGeometry(.021,.021,.006,16,1,false,0,Math.PI);g.rotateX(.9);g.rotateY(a);t.add(g,0xf39a26,Math.cos(a)*.03,.062,Math.sin(a)*.03);}}};
export const fruitIn=what=>prop('in-bowl-'+what,fruits[what]);
// Sandwich in the making. `layers`: 1 bread, 2 with cheese, 3 closed. Toast goes from pale through golden to burnt.
const PALE=new THREE.Color(0xf0dcae),GOLDEN=new THREE.Color(0xc98a3f),BURNT=new THREE.Color(0x2a1a10);
export function sandwich(layers=1){
 const g=new THREE.Group();g.name='Sandwich';const bread=()=>{const m=new THREE.Mesh(new THREE.BoxGeometry(.13,.016,.125),new THREE.MeshStandardMaterial({name:'Shop bread',color:PALE,roughness:.9}));m.castShadow=m.receiveShadow=true;return m;},low=bread(),top=bread(),cheese=new THREE.Mesh(new THREE.BoxGeometry(.138,.007,.133),new THREE.MeshStandardMaterial({name:'Shop cheese',color:0xf0ac2c,roughness:.6}));
 low.position.y=.008;cheese.position.y=.0195;top.position.y=.031;g.add(low,cheese,top);const toasted=[0,0];
 const tone=(m,t)=>m.material.color.copy(PALE).lerp(GOLDEN,Math.min(1,t)).lerp(BURNT,Math.max(0,Math.min(1,t-1.6)));
 g.userData={foot:0,layers(n){cheese.visible=n>1;top.visible=n>2;},toast(a,b){toasted[0]=a;toasted[1]=b;tone(low,a);tone(top,b);}};g.userData.layers(layers);return g;
}
export const stove=()=>prop('griddle',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x8f9693,0,0,0,.5,.1,.44);b(0x1f2223,0,.1,0,.46,.018,.38);b(0xc9ccc8,0,.1,-.2,.5,.06,.02);for(const x of [-.235,.235])b(0xc9ccc8,x,.1,0,.02,.04,.42);for(const x of [-.12,.12]){const g=new THREE.CylinderGeometry(.026,.026,.03,16);g.rotateX(Math.PI/2);t.add(g,0x1d1815,x,.05,.23);}});
export const juicer=()=>prop('juicer',t=>{t.turned(0xb9483b,[[0,0],[.1,0],[.105,.02],[.08,.2],[.085,.22],[0,.22]]);t.turned(0xe8ebe6,[[.085,.22],[.12,.25],[.125,.275],[.115,.275],[.05,.24],[0,.24]]);t.turned(0xe8ebe6,[[.045,.24],[.04,.28],[.012,.315],[0,.315]]);const g=new THREE.CylinderGeometry(.012,.014,.09,10);g.rotateX(Math.PI/2-.3);t.add(g,0xe8ebe6,0,.2,.11);});
export const brewer=()=>prop('brewer',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x24292a,0,0,0,.28,.035,.34);b(0x24292a,0,.035,.12,.28,.42,.1);b(0xb9beba,0,.33,-.02,.28,.13,.3);b(0x7d2a26,0,.455,-.02,.29,.025,.31);const g=new THREE.CylinderGeometry(.014,.01,.05,10);t.add(g,0x1d1815,0,.305,-.06);b(0x6d7371,0,.036,-.05,.2,.008,.18);});
export const tin=(c,lid)=>prop('tin'+c,t=>{t.turned(c,[[0,0],[.055,0],[.055,.12],[0,.12]]);t.turned(lid,[[.058,.118],[.058,.138],[0,.14]]);});
export const jug=()=>prop('cream-jug',t=>{t.turned(0xc9ccc8,[[0,0],[.05,0],[.056,.06],[.042,.11],[.05,.13],[.044,.13],[.036,.11],[0,.1]]);t.disc(0xfbf3e6,.118,.042,.01);});
export const crate=(key,fill)=>prop('crate-'+key,t=>{t.turned(0xe9e2d2,[[0,0],[.07,0],[.1,.055],[.095,.055],[.066,.01],[0,.01]]);fill(t);});
export const strawberries=()=>crate('berry',t=>{for(let k=0;k<11;k++){const a=k*2.4,r=.018+.055*Math.sqrt(k/11),g=new THREE.ConeGeometry(.017,.036,9);g.rotateX(Math.PI-.3);t.add(g,k%3?0xc42a2f:0xa91f28,Math.cos(a)*r,.062-r*.2,Math.sin(a)*r);}});
export const blueberries=()=>crate('blue',t=>{for(let k=0;k<26;k++){const a=k*2.4,r=.075*Math.sqrt(k/26);t.ball(k%4?0x34406f:0x4a568a,Math.cos(a)*r,.056-r*.16,Math.sin(a)*r,.0125);}});
export const oranges=()=>crate('orange',t=>{for(let k=0;k<7;k++){const a=k*.9,r=k?.05:0;t.ball(0xf08a1d,Math.cos(a)*r,.07-r*.2,Math.sin(a)*r,.03);}});
export const loafCut=()=>prop('loaf-cut',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x9b6b42,0,0,0,.34,.018,.2);b(0xa9662c,-.06,.018,0,.19,.11,.125);b(0xf0dcae,.038,.022,0,.006,.1,.115);for(const x of [.075,.1,.125])b(0xf0dcae,x,.018+(x-.075)*.1,0,.014,.1,.115);});
export const cheeseBoard=()=>prop('cheese-board',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x9b6b42,0,0,0,.2,.018,.2);for(let k=0;k<5;k++)b(k%2?0xf0ac2c:0xe79f22,(k%2)*.008,.018+k*.008,(k%3)*.006,.13,.007,.125);});
export const plates=()=>prop('plates',t=>{for(let k=0;k<6;k++)t.turned(CHINA,[[0,0],[.075,0],[.118,.013],[.115,.017],[.072,.006],[0,.006]],k*.011,28);});
export const stackOf=kind=>{const g=new THREE.Group();const [r,h]=VESSELS[kind];for(let k=0;k<(kind==='bowl'?4:2);k++){const v=vessel(kind);v.position.y=k*(kind==='bowl'?.02:h*.72);if(kind!=='bowl'&&k){v.rotation.y=.5;}g.add(v);}g.userData.tall=h*1.9;return g;};
export const bin=()=>prop('bin',t=>{t.turned(0x55605c,[[0,0],[.15,0],[.18,.52],[0,.52]]);t.turned(0x2c3533,[[.19,.52],[.19,.55],[.06,.62],[0,.62]]);const g=new THREE.BoxGeometry(.1,.02,.08);t.add(g,0x2c3533,0,.03,.18);});
// Money, drawn a little larger than life so it can be told apart and tapped.
const faces=new Map();
function face(label,bill,document=globalThis.document){
 const key=label+bill;if(faces.has(key))return faces.get(key);const c=document.createElement('canvas');c.width=256;c.height=bill?116:256;const q=c.getContext('2d');
 if(bill){q.fillStyle='#8fb08c';q.fillRect(0,0,256,116);q.strokeStyle='#3c5f42';q.lineWidth=6;q.strokeRect(9,9,238,98);q.fillStyle='#dfe9d4';q.beginPath();q.ellipse(128,58,40,38,0,0,7);q.fill();q.fillStyle='#22402a';q.font='bold 46px Georgia';q.textAlign='center';q.textBaseline='middle';q.fillText(label,128,60);q.font='bold 24px Georgia';for(const x of [36,220])for(const y of [28,90])q.fillText(label.replace('$',''),x,y);}
 else{q.fillStyle=label==='1¢'?'#b9764a':'#c9ccc8';q.beginPath();q.arc(128,128,127,0,7);q.fill();q.strokeStyle='#00000030';q.lineWidth=9;q.beginPath();q.arc(128,128,112,0,7);q.stroke();q.fillStyle='#22282a';q.font='bold 92px Georgia';q.textAlign='center';q.textBaseline='middle';q.fillText(label,128,134);}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;faces.set(key,map);return map;
}
const COIN={5:.036,10:.031,25:.041,1:.033,50:.045};
// Lies flat and reads the right way up for someone who looks towards +z.
export function money(d){
 const bill=d.kind?.includes('bill')||d.value>=100,g=new THREE.Group(),top=new THREE.MeshStandardMaterial({name:'Shop money',map:face(d.label,bill),roughness:bill?.9:.4,metalness:bill?0:.25}),edge=new THREE.MeshStandardMaterial({name:'Shop money edge',color:bill?0x7d9c7b:0xa9adaa,roughness:.6});
 const m=bill?new THREE.Mesh(new THREE.BoxGeometry(.19,.004,.086),[edge,edge,top,edge,edge,edge]):new THREE.Mesh(new THREE.CylinderGeometry(COIN[d.value]||.036,COIN[d.value]||.036,.007,28),[edge,top,edge]);m.position.y=.004;m.rotation.y=bill?Math.PI:-Math.PI/2;m.castShadow=m.receiveShadow=true;g.add(m);g.name='Money '+d.label;return g;
}
export const baked=id=>prop('piece-'+id,t=>({croissant,muffin,roll})[id](t,0));
export const dough=id=>prop('dough-'+id,t=>{if(id==='muffin'){t.turned(0xe9d9b8,[[0,0],[.026,0],[.034,.036],[.03,.036],[0,.028]]);t.ball(0xf1e2bd,0,.032,0,.03,.35);}else if(id==='croissant')for(let k=-4;k<=4;k++){const a=k*.27,r=.025*(1-.62*Math.pow(Math.abs(k)/4.4,1.5)),g=new THREE.SphereGeometry(r,10,7);g.scale(.62,.8,1);g.rotateY(a);t.add(g,k%2?0xf0dfb4:0xf6e8c4,Math.sin(a)*.06,r*.8,.06-Math.cos(a)*.06);}else t.ball(0xf2e4c0,0,.02,0,.036,.6);});
// The bakery: a bowl that fills, measuring cups, ingredients, a baking tray and a paper bag.
export function mixingBowl(){const g=new THREE.Group();g.name='Mixing bowl';g.add(prop('mixing-bowl',t=>t.turned(0xe9e2d2,[[0,0],[.07,0],[.076,.01],[.13,.06],[.155,.115],[.158,.122],[.148,.122],[.122,.065],[.06,.014],[0,.014]],0,30)));
 const m=new THREE.Mesh(new THREE.SphereGeometry(1,24,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({name:'Shop batter',color:0xf3e6c8,roughness:.95}));m.visible=false;g.add(m);g.userData={foot:0,fill(k,colour=0xf3e6c8){m.visible=k>0;const r=.07+.065*Math.min(1,k);m.scale.set(r,.03+.03*Math.min(1,k),r);m.position.y=.012+.06*Math.min(1,k);m.material.color.setHex(colour);}};return g;}
export function measuringCup(value){const r=.022+.019*Math.cbrt(value/12),h=r*1.35,g=new THREE.Group();g.name='Measuring cup';g.add(prop('cup-'+value,t=>{t.turned(0xc9ccc8,[[0,0],[r*.86,0],[r,h],[r*.93,h],[r*.8,.006],[0,.006]]);const b=new THREE.BoxGeometry(.018,.006,.1);t.add(b,0xc9ccc8,0,h-.004,-r-.045);}));const m=new THREE.Mesh(new THREE.CylinderGeometry(r*.92,r*.9,.006,20),new THREE.MeshStandardMaterial({name:'Shop scoop',color:0xf3ecdc,roughness:.95}));m.position.y=h-.004;m.visible=false;g.add(m);g.userData={foot:0,load(c){m.visible=c!=null;if(c!=null)m.material.color.setHex(c);}};return g;}
export const INGREDIENTS=Object.freeze({flour:0xf6efe0,milk:0xfbf8f0,butter:0xf2d470,blueberries:0x3a3f6b});
export const ingredient=id=>prop('in-'+id,t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);
 if(id==='flour'){t.turned(0xb9bdb8,[[0,0],[.1,0],[.11,.15],[.103,.15],[.095,.02],[0,.02]],0,26);t.add(new THREE.SphereGeometry(.1,20,6,0,Math.PI*2,0,Math.PI/2).scale(1,.35,1),0xf6efe0,0,.115,0);}
 else if(id==='milk'){t.turned(0xe8eef0,[[0,0],[.055,0],[.062,.06],[.058,.15],[.04,.19],[.048,.215],[.042,.215],[.034,.19],[0,.18]],0,24);t.ring(0xe8eef0,.075,.12,.035,.008);t.disc(0xffffff,.2,.038,.004);}
 else if(id==='butter'){b(0xe9e2d2,0,0,0,.24,.014,.14);b(0xf2d470,-.02,.014,0,.15,.055,.075);b(0xf6e08e,.075,.014,0,.018,.053,.075);}
 else{t.turned(0xdfeaea,[[0,0],[.08,0],[.105,.08],[.1,.08],[.076,.01],[0,.01]],0,24);for(let k=0;k<34;k++){const a=k*2.4,r=.085*Math.sqrt(k/34);t.ball(k%4?0x34406f:0x4a568a,Math.cos(a)*r,.078-r*.1,Math.sin(a)*r,.0135);}}});
const SLOT=i=>[(i%3-1)*.14,.016,(i<3?-.07:.07)];
// A metal tray with up to six pieces of dough on it, which brown as they bake.
export function bakingTray(id){const g=new THREE.Group();g.name='Baking tray';g.add(prop('tray',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0x9da29f,0,0,0,.46,.008,.32);for(const e of [-1,1]){b(0xb9bdb8,0,0,e*.16,.47,.022,.01);b(0xb9bdb8,e*.23,0,0,.01,.022,.32);}b(0xeee6d3,0,.008,0,.42,.002,.28);}));
 const pieces=[];g.userData={foot:0,add(){const i=pieces.length;if(i>5)return i;const m=dough(id);m.position.set(...SLOT(i));g.add(m);pieces.push(m);return pieces.length;},bake(){for(const m of pieces.splice(0)){const n=baked(id);n.position.copy(m.position);m.removeFromParent();g.add(n);}},get count(){return pieces.length;}};return g;}
export function serveTray(id,n){const g=new THREE.Group();g.name='Serving tray '+id;g.add(prop('serve-tray',t=>{const b=(c,x,y,z,w,h,d)=>t.add(new THREE.BoxGeometry(w,h,d),c,x,y+h/2,z);b(0xb07f4e,0,0,0,.66,.02,.4);for(const e of [-1,1]){b(0x8a6035,0,.02,e*.195,.66,.025,.012);b(0x8a6035,e*.325,.02,0,.012,.025,.4);}}));const list=[];for(let i=0;i<12;i++){const m=baked(id);m.position.set((i%4-1.5)*.145,.02,(Math.floor(i/4)-1)*.115);m.rotation.y=id==='croissant'?.3:i;g.add(m);list.push(m);}g.userData={show(k){list.forEach((m,i)=>m.visible=i<k);}};g.userData.show(n);return g;}
export const paperBag=()=>prop('paper-bag',t=>{const s=.13,d=.08,h=.2;for(const [x,z,w,q] of [[0,d/2,s,.003],[0,-d/2,s,.003],[s/2,0,.003,d],[-s/2,0,.003,d]])t.add(new THREE.BoxGeometry(w,h,q),0xc49a6a,x,h/2,z);t.add(new THREE.BoxGeometry(s,.004,d),0xa97d4c,0,.002,0);t.add(new THREE.BoxGeometry(.06,.05,.002),0x35575d,0,.11,d/2+.003);});
export const bagStack=()=>prop('bag-stack',t=>{for(let k=0;k<9;k++)t.add(new THREE.BoxGeometry(.14,.004,.22),k%2?0xc49a6a:0xb48a5c,(k%3-1)*.003,k*.005+.002,0);});
export {wedge,glass as shopGlass};
