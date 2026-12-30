import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {inscription} from './shop-type.js';

const bone=0xefe5d0,teal=0x275957,brass=0xe3b16a,hide=0x935537;

// Sweep a puffed cross section from the shoulder fold to the turned hem.
// Each stripe has its own vertices so its colour breaks sharply at the seam.
function fold(batch,x,y,z,color,striped=false){
 const section=[[-1,0],[-.968,.65],[-.86,.91],[-.57,.97],[-.27,.9],[.02,1],[.43,.93],[.78,.99],[.947,.83],[1,.16],[.988,-.5],[.93,-.82],[.67,-.98],[-.61,-.98],[-.96,-.75]];
 const rows=[[-.238,0],[-.226,.69],[-.201,.95],[-.15,1],[-.09,.96],[-.03,1],[.03,.99],[.09,1],[.15,.97],[.202,.94],[.226,.66],[.238,0]];
 const point=(j,i)=>{
  const [v,r]=rows[j],[u,h]=section[i%section.length];
  return [u*(.229+.031*r+.004*Math.sin(v*36+y*39)),h*r*.045+.003*r*Math.sin(17*u+5*v+y*51),v+.005*Math.cos(u*6+y*25)];
 };
 for(let j=0;j<rows.length-1;j++){
  const positions=[],indices=[];
  for(let i=0;i<section.length;i++){
   positions.push(...point(j,i),...point(j+1,i));
   const a=i*2,b=(a+2)%(section.length*2);
   indices.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setIndex(indices);g.computeVertexNormals();
  batch.add(g,striped&&[2,4,6,8].includes(j)?teal:color,x,y+.044,z);
 }
}

export function sneakers(batch,x,y,z,yaw=0){
 for(const side of [-1,1]){
  const angle=yaw+side*.073;
  const put=(g,color,u,v,w)=>{
   const p=new THREE.Vector3(u,v,w).applyAxisAngle(new THREE.Vector3(0,1,0),angle);
   batch.add(g.rotateY(angle),color,x+p.x+side*.08*Math.cos(yaw),y+p.y,z+p.z-side*.08*Math.sin(yaw));
  };
  const panel=(c,w,h,d,r,u,v,t)=>put(new RoundedBoxGeometry(w,h,d,1,r),c,u,v,t);
  panel(0xb88250,.138,.031,.339,.015,0,.016,0);
  panel(0xf1e8d6,.139,.038,.341,.014,0,.044,0);
  panel(0xe4d5bd,.132,.074,.327,.035,0,.087,0);
  panel(0xf2e8d6,.129,.11,.209,.046,0,.113,-.056);
  put(new THREE.CylinderGeometry(.044,.045,.004,16).scale(1,1,1.36),0x78604a,0,.169,-.071);
  put(new THREE.TorusGeometry(.049,.009,5,18).rotateX(Math.PI/2).scale(1,1,1.35),bone,0,.172,-.071);
  for(let i=0;i<5;i++){
   const h=.125+i*.011,t=.081-i*.023;
   put(new THREE.CylinderGeometry(.004,.004,.085,5).rotateZ(Math.PI/2).rotateY(i%2?.16:-.16),0xfffaf0,0,h+.004,t);
   for(const s of [-1,1])put(new THREE.CylinderGeometry(.007,.007,.008,7),0x947f62,s*.04,h,t);
  }
 }
}

function pack(stock,metal,x,y,z){
 const piece=(w,h,d,r,c,dy,dz=0)=>stock.add(new RoundedBoxGeometry(w,h,d,2,r),c,x,y+dy,z+dz);
 const olive=0x75714c;
 piece(.452,.604,.215,.087,olive,.305);
 piece(.456,.112,.226,.041,hide,.06);
 piece(.46,.21,.106,.045,0x888460,.483,.079);
 piece(.38,.237,.091,.041,olive,.194,.136);
 piece(.392,.071,.065,.023,0x878160,.282,.161);
 stock.add(new THREE.TorusGeometry(.081,.015,6,16,Math.PI),hide,x,y+.593,z);
 for(const side of [-1,1]){
  const u=x+side*.128;
  stock.add(new THREE.TorusGeometry(.107,.022,5,16,Math.PI).scale(1,2.09,1).rotateZ(Math.PI/2).rotateY(-Math.PI/2),hide,u,y+.316,z-.088);
  stock.box(hide,u,y+.466,z+.135,.047,.254,.013);
  stock.box(hide,u,y+.31,z+.177,.044,.171,.052);
  for(const a of [-1,1]){
   metal.box(brass,u+.032*a,y+.356,z+.191,.008,.065,.01);
   metal.box(brass,u,y+.356+a*.032,z+.191,.069,.009,.01);
  }
  for(let i=0;i<3;i++)metal.add(new THREE.CylinderGeometry(.005,.005,.007,6).rotateX(Math.PI/2),0x583826,u,y+.269+i*.023,z+.205);
  stock.box(0xb87440,x,y+.283+side*.033,z+.196,.363,.005,.005);
 }
 stock.box(hide,x,y+.487,z+.136,.128,.063,.012);
 stock.box(0xc6884d,x,y+.485,z+.143,.11,.047,.005);
}

// The front table stays one department. The complete look shares the
// gallery's existing stock, brass, wood and contact-shadow buffers.
export function collectionTable({stock,metal,timber,shade},x,z){
 const y=1.065,u=x-.315,v=z+.893;
 for(const side of [-1,1]){
  const a=x+side*.315;
  shade(a,y,v,.78,.68,.78);
  for(let i=0;i<3;i++)fold(stock,a+.009*Math.sin(i*5),y+i*.086,z-.856,[0x364237,0x994728,0xb7895a][i]);
  shade(a,y,z-.856,.78,.68,.68);
 }
 for(const [i,c] of [0x525739,0xcdb691,bone].entries())fold(stock,u+i*.005,y+i*.086,v,c,i===2);
 const collar=y+.264;
 stock.add(new THREE.CylinderGeometry(.099,.098,.013,24).scale(1,1,.79),0x183833,u,collar,v-.105);
 stock.add(new THREE.TorusGeometry(.103,.019,7,40).rotateX(Math.PI/2).scale(1,1,.83),teal,u,collar+.004,v-.105);
 stock.box(bone,u,collar+.009,v-.121,.136,.005,.043);
 // The woven label lies flat on the inside of the neckline.
 inscription(stock,'Thread & Sole',u,collar+.013,v-.121,.0098,{pitch:-Math.PI/2,color:0x35231a});
 const a=x+.318;
 for(let i=0;i<3;i++){
  const h=y+i*.079;
  for(const j of [0,1])stock.add(new RoundedBoxGeometry(.519,.043,.442,1,.021),j?0x324866:0x22354c,a+.009*j,h+.022+.037*j,v);
  stock.box(0x283c55,a,h+.082,v-.149,.493,.015,.091);
  for(const t of [-.194,-.108,.194]){
   stock.box(0xc28c50,a,h+.091,v+t,.481,.003,.003);
   if(t>0)for(let k=-23;k<=23;k++)stock.box(0xd6a362,a+k*.01,h+.085,v+.201,.006,.003,.003);
  }
  for(const s of [-1,1])metal.rod(0xb66739,a+.213*s,h+.093,v-.141,.008,.006);
 }
 const h=y+.252;
 stock.box(0x26374b,a-.097,h-.009,v+.021,.205,.014,.194);
 for(const s of [-1,1])stock.box(0xc88d52,a-.096+s*.094,h,v+.021,.003,.003,.187);
 stock.box(0xc88d52,a-.096,h,v+.111,.191,.003,.003);
 stock.box(0xaa663b,a+.132,h,v-.141,.133,.009,.087);
 stock.box(0xc08252,a+.132,h+.006,v-.141,.119,.004,.073);
 shade(u,y,z+.215,.69,.54,.78);pack(stock,metal,u,y,z+.19);
 const riser=z+.21;
 timber.box(0x543526,a,y+.054,riser,.527,.108,.493);
 metal.box(brass,a,y+.1,riser,.532,.008,.496);
 sneakers(stock,a,y+.108,riser,.48);shade(a,y+.108,riser,.46,.484,.74);
}
