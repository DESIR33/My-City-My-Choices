import * as THREE from 'three';
import {display} from './boutique.js';
import {SHOP_TABLES,CLOTHING_SLOTS} from './wardrobe.js';

// Draw the shop's Roman capitals in cap-height units. Straight strokes have
// slab feet. Curved strokes are closed contours with their own counters.
const alphabet=new Map();
function letter(key){
 if(alphabet.has(key))return alphabet.get(key);
 const parts=[];
 function contour(points,holes=[]){
  const outline=a=>new THREE.Shape(a.map(([x,y])=>new THREE.Vector2(x,y)));
  const s=outline(points);s.holes=holes.map(outline);parts.push(s);
 }
 function line(a,b,c,d,w=.052){
  const scale=w/(2*Math.hypot(c-a,d-b)),x=(a-c)*scale,y=(b-d)*scale;
  contour([[a+y,b-x],[c+y,d-x],[c-y,d+x],[a-y,b+x]]);
 }
 function stem(x){
  line(x,0,x,1,.121);for(const y of [.024,.976])line(x-.15,y,x+.15,y,.048);
 }
 function bar(y,width,up){line(.15,y,width,y);line(width-.041,y,width,y+.136*up,.056);}
 function arc(cx,cy,rx,ry,start=0,end=2*Math.PI){
  return Array.from({length:21},(_,i)=>{
   const a=start+(end-start)*i/20;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)];
  });
 }
 const pi=Math.PI;
 if('HELPRDMB'.includes(key))stem(.15);
 if('EL'.includes(key))bar(.026,.692,1);
 if('ET'.includes(key))bar(.974,key==='T'?.781:.685,-1);
 if('PRB'.includes(key))contour([[.15,1],...arc(.419,.75,.29,.25,pi/2,-pi/2),[.15,.5]],
  [[[.206,.947],...arc(.396,.75,.181,.197,pi/2,-pi/2),[.206,.553]]]);
 switch(key){
  case 'B':contour([[.15,.54],...arc(.426,.27,.31,.27,pi/2,-pi/2),[.15,0]],
   [[[.206,.49],...arc(.414,.27,.19,.22,pi/2,-pi/2),[.206,.05]]]);break;
  case 'D':contour([[.15,1],...arc(.352,.5,.468,.5,pi/2,-pi/2),[.15,0]],
   [[[.206,.947],...arc(.337,.5,.344,.447,pi/2,-pi/2),[.206,.053]]]);break;
  case 'T':stem(.405);line(.015,.974,.24,.974);line(.017,.838,.059,.974);break;
  case 'H':stem(.718);line(.15,.526,.725,.526);break;
  case 'E':line(.15,.526,.542,.526);line(.542,.422,.542,.637);break;
  case 'R':line(.405,.526,.723,.035,.123);line(.645,.024,.818,.024);break;
  case 'A':line(.099,.022,.46,1);line(.436,.979,.783,.022,.13);line(.233,.359,.66,.359);
   line(0,.026,.248,.026);line(.608,.026,.94,.026);break;
  case 'M':stem(.921);line(.166,.985,.571,.046,.112);line(.545,.018,.925,.967);break;
  case 'G':case 'O':{
   if(key==='O')contour(arc(.477,.5,.44,.515),[arc(.477,.5,.292,.46)]);
   else{
    contour([...arc(.478,.5,.439,.515,.74,5.62),...arc(.478,.5,.314,.457,5.62,.74)]);
    line(.791,.17,.791,.468,.113);line(.58,.453,.929,.453);
   }break;
  }
  case 'S':{
   const s=new THREE.Shape();s.moveTo(.585,.945);
   s.bezierCurveTo(.11,1.212,-.183,.696,.261,.461);
   s.bezierCurveTo(.932,.153,.36,-.164,.098,.208);
   s.lineTo(.062,.267);s.lineTo(.076,.068);
   s.bezierCurveTo(.60,-.221,.96,.349,.432,.593);
   s.bezierCurveTo(-.156,.858,.417,1.125,.553,.816);
   s.lineTo(.59,.758);s.lineTo(.585,.945);parts.push(s);break;
  }
  case '&':{
   const s=new THREE.Shape();s.moveTo(.91,.028);
   s.bezierCurveTo(.58,-.14,.037,.655,.183,.894);
   s.bezierCurveTo(.302,1.106,.71,1.019,.584,.774);
   s.bezierCurveTo(.491,.573,-.008,.477,.221,.147);
   s.bezierCurveTo(.407,-.097,.717,.254,.76,.547);s.lineTo(.837,.547);
   s.bezierCurveTo(.673,-.019,.278,-.126,.097,.094);
   s.bezierCurveTo(-.127,.402,.429,.57,.515,.784);
   s.bezierCurveTo(.581,.954,.383,1.018,.309,.891);
   s.bezierCurveTo(.173,.682,.675,.028,.91,.083);s.closePath();parts.push(s);line(.66,.553,.94,.553);break;
  }
  case 'U':line(.104,1,.104,.31,.118);line(.754,1,.754,.31);
   contour([...arc(.429,.313,.384,.324,pi,2*pi),...arc(.445,.313,.282,.249,2*pi,pi)]);
   for(const x of [.104,.754])line(x-.121,.974,x+.121,.974);break;
 }
 const glyph={parts,width:({M:1.07,O:.953,A:.936,S:.661,L:.71,E:.712,P:.722,'&':.95,G:.963,' ':.314})[key]??.864};
 alphabet.set(key,glyph);return glyph;
}

export function inscription(batch,text,x,y,z,size,{yaw=0,pitch=0,depth=0,spacing=.105,color=0xf3ce8d}={}){
 const glyphs=[...text.toUpperCase()].map(letter);
 let offset=-(glyphs.reduce((a,g)=>a+g.width+spacing,0)-spacing)/2;
 const shapes=[];
 for(const {parts,width} of glyphs){
  for(const s of parts){
   const path=p=>new THREE.Shape(p.getPoints(6).map(v=>v.add(new THREE.Vector2(offset,-.5))));
   const face=path(s);face.holes=s.holes.map(path);shapes.push(face);
  }
  offset+=width+spacing;
 }
 const g=depth?new THREE.ExtrudeGeometry(shapes,{depth:depth/size,bevelEnabled:false}):new THREE.ShapeGeometry(shapes);
 batch.add(g.scale(size,size,size).rotateX(pitch).rotateY(yaw),color,x,y,z);
}

export function canopyLamps(){
 const d=display('Thread & Sole · arched canopy lamps');
 for(let i=0;i<4;i++){
  const x=(i-1.5)*3.42;
  const curve=new THREE.CatmullRomCurve3([[0,0,-.17],[0,0,.06],[0,.195,.246],[0,.174,.458],[0,-.053,.636]].map(v=>new THREE.Vector3(...v)));
  d.add(new THREE.TubeGeometry(curve,20,.025,7),0x282721,x,0,0);
  d.add(new THREE.CylinderGeometry(.104,.104,.115,18).rotateX(Math.PI/2),0x302e26,x,0,-.036);
  d.add(new THREE.LatheGeometry([[.013,0],[.076,-.037],[.102,-.12],[.213,-.218],[.214,-.235],[.195,-.235],[.139,-.184]]
   .map(v=>new THREE.Vector2(...v)),20),0x20241f,x,-.027,.636);
  d.rod(0xffdf92,x,-.255,.636,.194,.021);
 }
 const lamps=d.finish();lamps.userData.cameraIgnore=true;return lamps;
}

export function fasciaLetters(){
 const type=display('Thread & Sole · cast brass lettering');
 inscription(type,'Thread & Sole',0,0,0,.628,{spacing:.212,depth:.058});
 const m=type.finish();
 const {position,color,normal}=m.geometry.attributes;
 for(let i=0;i<position.count;i++){
  const t=position.getY(i),u=position.getX(i);
  const shine=.85+.35*Math.cos(t*7+u*.78)+.47*(t+.31);
  const a=normal.getZ(i)>.9?shine:.37;
  color.setXYZ(i,a,a*.65,a*.28);
 }
 m.material.emissive.setHex(0x492c0d);m.material.metalness=.25;m.material.roughness=.26;m.userData.cameraIgnore=true;
 return m;
}

export function interiorSigns(){
 const type=display('Thread & Sole · department and counter lettering');
 type.box(0x153b31,45,2.98,20.414,5.1,1.275,.028);
 inscription(type,'Thread & Sole',45,3.071,20.431,.321,{depth:.022});
 inscription(type,'Maple Street',45,2.633,20.431,.094,{spacing:.32});
 for(const t of SHOP_TABLES){
  type.box(0xcba16a,t.x,1.006,t.z+1.288,.648,.116,.012);
  type.box(0x18382e,t.x,1.006,t.z+1.295,.632,.103,.008);
  inscription(type,CLOTHING_SLOTS[t.slot],t.x,1.006,t.z+1.301,.057);
 }
 for(const z of [24.7,35.7])inscription(type,z===35.7?'Heels':'Shoes',48.255,1.963,z,.092,{yaw:-Math.PI/2});
 const signs=type.finish();signs.userData.cameraIgnore=true;return signs;
}
