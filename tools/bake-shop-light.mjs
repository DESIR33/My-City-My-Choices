#!/usr/bin/env node
// Bakes the light of Maple Cafe, Maple Bakery or Maple Market into assets/cafe/, assets/bakery/ or assets/market/ (see assets/shop-light.js).
//   npm install --no-save three-mesh-bvh@0.9.16 sharp@0.35.5
//   node tools/bake-shop-light.mjs cafe|bakery|market [--quick]
// Run it again after moving that shop's tables, seats or lamps, or changing civic-interiors.js.
import {mkdir,writeFile} from 'node:fs/promises';import {gzipSync} from 'node:zlib';import * as THREE from 'three';
const id=process.argv[2];if(!['cafe','bakery','market'].includes(id))throw Error('Which shop: cafe, bakery or market?');
const q=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document=globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>q})};
const {createCityMaterials}=await import('../assets/city-materials.js'),{createCivicWorld}=await import('../assets/civic-world.js'),{buildCivicInteriors}=await import('../assets/civic-interiors.js'),{buildCivicExteriors}=await import('../assets/civic-exteriors.js'),{ROOM_LAMPS}=await import('../assets/room-lamps.js'),SHOP=(await import('../assets/'+id+'-light.js'))[id.toUpperCase()+'_LIGHT'],{grid:G,glows,walls}=SHOP,LAMPS=ROOM_LAMPS[SHOP.lamps];
const {MeshBVH}=await import('three-mesh-bvh'),sharp=(await import('sharp')).default,quick=process.argv.includes('--quick'),t0=Date.now(),say=m=>console.log(Math.round((Date.now()-t0)/1000)+'s',m);
const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}};
const {furniture}=createCivicWorld({scene:new THREE.Scene(),visualKit,obstacles:[],buildings:[],groundSurfaces:[],characters:{create:()=>new THREE.Group()}});
const F=.21,[LX,LY,LZ]=G.lo,[SX,SY,SZ]=G.size,positions=[],albedo=[];
for(const {group} of [buildCivicExteriors({visualKit,document,only:id}),buildCivicInteriors({visualKit,document,furniture,only:id,lite:true})])for(const mesh of group.children){
 const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color,name=mesh.material.name;if(!c||/glass|bulb|lamps|letters|contact/i.test(name))continue;const metal=/metal/i.test(name),n=mesh.geometry.index;
 for(let i=0;i<(n?n.count:p.count);i+=3){const v=[0,1,2].map(k=>n?n.getX(i+k):i+k);if(v.every(k=>p.getZ(k)>walls.front+18))continue;for(const k of v)positions.push(p.getX(k),p.getY(k),p.getZ(k));const k=v[0];albedo.push(Math.min(.82,(c.getX(k)*.3+c.getY(k)*.55+c.getZ(k)*.15)*(metal?.7:1)));}}
{const x0=LX-19,x1=LX+SX+19,z0=LZ-19,z1=walls.front+17;positions.push(x0,.2,z1,x0,.2,z0,x1,.2,z1,x1,.2,z1,x0,.2,z0,x1,.2,z0);};albedo.push(.42,.42);
const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));const bvh=new MeshBVH(geometry),index=geometry.index,P=geometry.attributes.position,ray=new THREE.Ray();say('triangles '+albedo.length);
let seed=1;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const lights=[...LAMPS.pendants.map(([x,z])=>({x,y:2.49,z,i:4.4,r:.09})),...LAMPS.tracks.flatMap(([[x,y,z]])=>[-1.1,0,1.1].map(e=>({x:x+e,y:y-.12,z:z-.12,i:5,r:.06}))),...glows.map(([x,y,z,i])=>({x,y,z,i,r:.05}))];
const L=[0,0,0];
function shadow(x,y,z,l){const u=rnd()*2-1,a=rnd()*6.2832,s=Math.sqrt(1-u*u);let dx=l.x+s*Math.cos(a)*l.r-x,dy=l.y+u*l.r-y,dz=l.z+s*Math.sin(a)*l.r-z;const d=Math.hypot(dx,dy,dz)||1e-3;dx/=d;dy/=d;dz/=d;L[0]=dx;L[1]=dy;L[2]=dz;ray.origin.set(x,y,z);ray.direction.set(dx,dy,dz);return bvh.raycastFirst(ray,THREE.DoubleSide,0,Math.max(.01,d-.1))?0:l.i/(d*d+.12);}
const sky=y=>y>.12?1.15+.35*y:y>0?.6:.3;
const N=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),D=new THREE.Vector3(),cdf=[],out=[0,0];
// Follows one ray through up to three surfaces. Returns [lamp light, daylight] coming back along it.
function seen(x,y,z,d){
 let through=1,lamps=0,day=0;D.copy(d);
 for(let hop=0;hop<4;hop++){
  ray.origin.set(x,y,z);ray.direction.copy(D);const h=bvh.raycastFirst(ray,THREE.DoubleSide,.001,60);if(!h){day+=through*sky(D.y);break;}
  const t=Math.floor(index.getX(h.faceIndex*3)/3);A.fromBufferAttribute(P,t*3);B.fromBufferAttribute(P,t*3+1);C.fromBufferAttribute(P,t*3+2);N.subVectors(B,A).cross(C.sub(A)).normalize();if(N.dot(D)>0)N.negate();
  through*=albedo[t];x=h.point.x+N.x*.008;y=h.point.y+N.y*.008;z=h.point.z+N.z*.008;
  if(z<walls.front+.12){let total=0;for(let i=0;i<lights.length;i++){const l=lights[i];total+=l.i/((l.x-x)**2+(l.y-y)**2+(l.z-z)**2+.12);cdf[i]=total;}const v=rnd()*total;let i=0;while(cdf[i]<v)i++;const w=(i?cdf[i]-cdf[i-1]:cdf[0])/total,s=shadow(x,y,z,lights[i]);if(s)lamps+=through/Math.PI*Math.min(20,s*Math.max(0,N.x*L[0]+N.y*L[1]+N.z*L[2])/w);}
  if(hop===3)break;const a=rnd()*6.2832,u=rnd(),r=Math.sqrt(u);A.set(Math.abs(N.x)>.7?0:1,Math.abs(N.x)>.7?1:0,0).cross(N).normalize();B.crossVectors(N,A);D.copy(N).multiplyScalar(Math.sqrt(1-u)).addScaledVector(A,r*Math.cos(a)).addScaledVector(B,r*Math.sin(a)).normalize();
 }
 out[0]=lamps;out[1]=day;return out;
}
const [NX,NY,NZ]=G.cells,cells=NX*NY*NZ,layers=[new Float32Array(cells*4),new Float32Array(cells*4)],solid=new Uint8Array(cells),DIRS=quick?32:128,golden=Math.PI*(3-Math.sqrt(5)),dir=new THREE.Vector3();
for(let z=0;z<NZ;z++){for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){
 const i=(z*NX*NY+y*NX+x)*4,px=LX+(x+.5)/NX*SX,py=LY+(y+.5)/NY*SY,pz=LZ+(z+.5)/NZ*SZ,turn=rnd()*6.28,add=(layer,e,dx,dy,dz)=>{const t=layers[layer];t[i]+=e*dx;t[i+1]+=e*dy;t[i+2]+=e*dz;t[i+3]+=e;};
 for(let k=0;k<DIRS;k++){const u=1-2*(k+.5)/DIRS,s=Math.sqrt(1-u*u),a=k*golden+turn;dir.set(s*Math.cos(a),u,s*Math.sin(a));const [l,d]=seen(px,py,pz,dir),w=4*Math.PI/DIRS;add(0,l*w,dir.x,dir.y,dir.z);add(1,d*w,dir.x,dir.y,dir.z);}
 for(const l of lights){const n=quick?2:l.i>1?6:3;for(let k=0;k<n;k++){const e=shadow(px,py,pz,l)/n;if(e)add(0,e,...L);}}
 let close=0;for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){ray.origin.set(px,py,pz);ray.direction.set(dx,dy,dz);if(bvh.raycastFirst(ray,THREE.DoubleSide,0,.06))close++;}if(close>2||px<walls.x[0]+.2||px>walls.x[1]-.2||pz<walls.back+.2)solid[i/4]=1;
}if(z%8===0)say('grid '+z+'/'+NZ);}
// Smoothing takes out noise and fills cells inside walls and furniture from their neighbours.
const smooth=(src,k)=>{const to=new Float32Array(src.length);for(let z=0;z<NZ;z++)for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){const i=(z*NX*NY+y*NX+x)*4,sum=[0,0,0,0];let n=0;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b,Z=z+c;if(X<0||Y<0||Z<0||X>=NX||Y>=NY||Z>=NZ)continue;const j=Z*NX*NY+Y*NX+X,w=(solid[j]?.01:1)*(a||b||c?k:1);n+=w;for(let m=0;m<4;m++)sum[m]+=src[j*4+m]*w;}for(let m=0;m<4;m++)to[i+m]=sum[m]/n;}return to;};
const bytes=new Uint8Array(cells*8);for(const [n,max,k] of [[0,G.lampMax,.12],[1,G.dayMax,.3]]){const v=smooth(layers[n],k);let peak=0,mean=0;for(let i=0;i<cells;i++){const e=v[i*4+3]||1e-5;peak=Math.max(peak,e);mean+=e/cells;for(let m=0;m<3;m++)bytes[n*cells*4+i*4+m]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,v[i*4+m]/e)));bytes[n*cells*4+i*4+3]=Math.round(255*Math.sqrt(Math.min(1,e/max)));}say((n?'daylight':'lamps')+' peak '+peak.toFixed(1)+', mean '+mean.toFixed(2));}
await mkdir('assets/'+id,{recursive:true});await writeFile('assets/'+id+'/light.bin.gz',gzipSync(bytes,{level:9}));
// The floor, fine enough for chair legs. Red holds the lamps, green the daylight.
const FW=Math.round(SX*(quick?20:40)),FH=Math.round(SZ*(quick?20:40)),floor=new Float32Array(FW*FH*2),BOUNCE=quick?12:20,image=Buffer.alloc(FW*FH*3);
for(let y=0;y<FH;y++){for(let x=0;x<FW;x++){const px=LX+(x+.5)/FW*SX,pz=LZ+(y+.5)/FH*SZ,py=F+.045,i=(y*FW+x)*2,turn=rnd()*6.28;
 for(let k=0;k<BOUNCE;k++){const a=(k+rnd())/BOUNCE,s=Math.sqrt(a);dir.set(s*Math.cos(k*golden+turn),Math.sqrt(1-a),s*Math.sin(k*golden+turn));const [l,d]=seen(px,py,pz,dir);floor[i]+=l*Math.PI/BOUNCE;floor[i+1]+=d*Math.PI/BOUNCE;}
 for(const l of lights){if(Math.hypot(l.x-px,l.z-pz)>9)continue;const n=quick?2:l.i>1?6:2;for(let k=0;k<n;k++)floor[i]+=shadow(px,py,pz,l)/n*Math.max(0,L[1]);}}
 if(y%80===0)say('floor '+y+'/'+FH);}
const top=[0,0];for(let y=0;y<FH;y++)for(let x=0;x<FW;x++)for(let m=0;m<2;m++){const R=quick?2:3;let s=0,n=0;for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=FW||Y>=FH)continue;const w=Math.exp(-(a*a+b*b)/(m?5:3));s+=floor[(Y*FW+X)*2+m]*w;n+=w;}const v=s/n;top[m]=Math.max(top[m],v);image[(y*FW+x)*3+m]=Math.round(255*Math.sqrt(Math.min(1,v/(m?G.dayFloor:G.lampFloor))));}
await sharp(image,{raw:{width:FW,height:FH,channels:3}}).webp({quality:95,smartSubsample:true}).toFile('assets/'+id+'/floor.webp');await writeFile('assets/'+id+'/bake.json',JSON.stringify({version:1,quality:quick?'quick':'full',layout:SHOP.layout(furniture)})+'\n');say('floor peaks '+top.map(v=>v.toFixed(2)));
