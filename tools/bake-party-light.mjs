#!/usr/bin/env node
// Bakes the light of Maple Hall into assets/party/ (see assets/party-light.js for how it is used).
//   npm install --no-save three-mesh-bvh@0.9.16 sharp@0.35.5
//   node tools/bake-party-light.mjs [--quick]
// Run it again after moving walls, furniture or lamps in party-hall.js or party-decor.js.
import {mkdir,writeFile} from 'node:fs/promises';import {gzipSync} from 'node:zlib';import * as THREE from 'three';
const q=new Proxy({},{get:()=>()=>({width:1})});globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>q})};
const {decorateHall}=await import('../assets/party-decor.js'),{HALL_LAYOUT}=await import('../assets/party-hall.js'),{LIGHT_GRID:G,layoutKey}=await import('../assets/party-light.js');
const {MeshBVH}=await import('three-mesh-bvh'),sharp=(await import('sharp')).default,quick=process.argv.includes('--quick'),t0=Date.now(),say=m=>console.log(Math.round((Date.now()-t0)/1000)+'s',m);
const work=decorateHall({...HALL_LAYOUT,mobile:true});let step=work.next();while(!step.done)step=work.next();const room=step.value,lamps=room.userData.lamps,F=HALL_LAYOUT.floor,[LX,LY,LZ]=G.lo,[SX,SY,SZ]=G.size;
const big=lamps.filter(l=>l.power>2),positions=[],albedo=[];
const LAMP=[1,.74,.46];
for(const mesh of room.children){if(!/^Maple Hall (matte|satin|gold)$/.test(mesh.name))continue;const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color,metal=mesh.name.endsWith('gold');
 for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;if(big.some(l=>y>2.2&&Math.hypot(x-l.x,z-l.z)<1.2&&y<5.2))continue;
  for(let k=0;k<3;k++)positions.push(p.getX(i+k),p.getY(i+k),p.getZ(i+k));albedo.push([c.getX(i),c.getY(i),c.getZ(i)].map(v=>Math.min(.85,v*(metal?.7:1))));}}
positions.push(-9,F,-7,-9,F,7,9,F,-7,9,F,-7,-9,F,7,9,F,7);albedo.push([.62,.52,.42],[.62,.52,.42]);
const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));const bvh=new MeshBVH(geometry),index=geometry.index,ray=new THREE.Ray();say('triangles '+albedo.length+', lamps '+lamps.length);
let seed=1;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const o=new THREE.Vector3(),dir=new THREE.Vector3();
// A lamp is a glowing ball, so its shadows are soft and get softer with distance.
const lights=lamps.map(l=>({x:l.x,y:l.y+(l.power>2?.25:0),z:l.z,i:l.power*(l.power>2?2.1:1.15),r:l.power>2?l.power*.27:l.power>1?.9:.16}));
function shadow(x,y,z,l,out){const u=rnd()*2-1,a=rnd()*6.2832,s=Math.sqrt(1-u*u),px=l.x+s*Math.cos(a)*l.r,py=l.y+u*l.r*.55,pz=l.z+s*Math.sin(a)*l.r;let dx=px-x,dy=py-y,dz=pz-z;const d=Math.hypot(dx,dy,dz)||1e-3;dx/=d;dy/=d;dz/=d;out[0]=dx;out[1]=dy;out[2]=dz;ray.origin.set(x,y,z);ray.direction.set(dx,dy,dz);if(bvh.raycastFirst(ray,THREE.DoubleSide,0,Math.max(.01,d-.12)))return 0;return l.i/(d*d+.25);}
const L=[0,0,0],hitN=new THREE.Vector3(),pa=new THREE.Vector3(),pb=new THREE.Vector3(),pc=new THREE.Vector3(),rgb=[0,0,0],cdf=[];
const isWindow=p=>Math.abs(p.x)>7.7&&p.y>1.1&&p.y<4.1&&(Math.abs(p.z+2.45)<.95||Math.abs(p.z-2.85)<.95);
// Radiance arriving along a ray: the lit colour of whatever it meets, or the evening sky in a window.
function seen(x,y,z,d){
 ray.origin.set(x,y,z);ray.direction.copy(d);const h=bvh.raycastFirst(ray,THREE.DoubleSide,.001,40);rgb[0]=rgb[1]=rgb[2]=0;if(!h)return rgb;const t=Math.floor(index.getX(h.faceIndex*3)/3),A=albedo[t],P=h.point;
 if(isWindow(P)){rgb[0]=.16;rgb[1]=.09;rgb[2]=.26;return rgb;}
 const p=geometry.attributes.position;pa.fromBufferAttribute(p,t*3);pb.fromBufferAttribute(p,t*3+1);pc.fromBufferAttribute(p,t*3+2);hitN.subVectors(pb,pa).cross(pc.sub(pa)).normalize();if(hitN.dot(d)>0)hitN.negate();
 const hx=P.x+hitN.x*.01,hy=P.y+hitN.y*.01,hz=P.z+hitN.z*.01;let total=0;for(let i=0;i<lights.length;i++){const l=lights[i],dd=(l.x-hx)**2+(l.y-hy)**2+(l.z-hz)**2;total+=l.i/(dd+.25);cdf[i]=total;}
 let e=0;for(let k=0;k<2;k++){const v=rnd()*total;let i=0;while(cdf[i]<v)i++;const l=lights[i],w=(i?cdf[i]-cdf[i-1]:cdf[0])/total,s=shadow(hx,hy,hz,l,L);e+=s*Math.max(0,hitN.x*L[0]+hitN.y*L[1]+hitN.z*L[2])/w/2;}
 // Later bounces, as an even warm fill.
 for(let k=0;k<3;k++)rgb[k]=A[k]/Math.PI*(Math.min(12,e)*LAMP[k]+[.62,.44,.3][k]*A[k]*1.6);return rgb;
}
const [NX,NY,NZ]=G.cells,cells=NX*NY*NZ,S0=new Float32Array(cells*3),S1=new Float32Array(cells*3),solid=new Uint8Array(cells),DIRS=quick?24:72,golden=Math.PI*(3-Math.sqrt(5));
for(let z=0;z<NZ;z++){for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){
 const i=z*NX*NY+y*NX+x,px=LX+(x+.5)/NX*SX,py=LY+(y+.5)/NY*SY,pz=LZ+(z+.5)/NZ*SZ,turn=rnd()*6.28,add=(w,r,g,b,dx,dy,dz)=>{S0[i*3]+=r*w;S0[i*3+1]+=g*w;S0[i*3+2]+=b*w;const lum=(r*.3+g*.55+b*.15)*w;S1[i*3]+=lum*dx;S1[i*3+1]+=lum*dy;S1[i*3+2]+=lum*dz;};let close=0;
 for(let k=0;k<DIRS;k++){const u=1-2*(k+.5)/DIRS,s=Math.sqrt(1-u*u),a=k*golden+turn;dir.set(s*Math.cos(a),u,s*Math.sin(a));ray.origin.set(px,py,pz);ray.direction.copy(dir);seen(px,py,pz,dir);add(4*Math.PI/DIRS,rgb[0],rgb[1],rgb[2],dir.x,dir.y,dir.z);}
 for(const l of lights){const n=quick?2:l.i>4?10:3;for(let k=0;k<n;k++){const e=shadow(px,py,pz,l,L)/n;if(e)add(e,LAMP[0],LAMP[1],LAMP[2],...L);}}
 for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){ray.origin.set(px,py,pz);ray.direction.set(dx,dy,dz);if(bvh.raycastFirst(ray,THREE.DoubleSide,0,.045))close++;}if(close>2)solid[i]=1;
}if(z%8===0)say('grid '+z+'/'+NZ);}
// A light 3x3x3 smooth removes sampling noise and fills cells buried in furniture from their neighbours.
const smooth=(src,k)=>{const out=new Float32Array(src.length);for(let z=0;z<NZ;z++)for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){const i=z*NX*NY+y*NX+x,sum=[0,0,0];let n=0;for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b,Z=z+c;if(X<0||Y<0||Z<0||X>=NX||Y>=NY||Z>=NZ)continue;const j=Z*NX*NY+Y*NX+X,w=(solid[j]?.02:1)*(a||b||c?k:1);n+=w;for(let m=0;m<3;m++)sum[m]+=src[j*3+m]*w;}for(let m=0;m<3;m++)out[i*3+m]=sum[m]/n;}return out;};
const A=smooth(S0,.12),B=smooth(S1,.12),bytes=new Uint8Array(cells*8);let peak=0;
for(let i=0;i<cells;i++){const lum=A[i*3]*.3+A[i*3+1]*.55+A[i*3+2]*.15||1e-4;for(let k=0;k<3;k++){peak=Math.max(peak,A[i*3+k]);bytes[i*4+k]=Math.round(255*Math.sqrt(Math.min(1,A[i*3+k]/G.max)));bytes[cells*4+i*4+k]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,B[i*3+k]/lum)));}bytes[i*4+3]=bytes[cells*4+i*4+3]=255;}
say('grid done, brightest '+peak.toFixed(1));await mkdir('assets/party',{recursive:true});await writeFile('assets/party/light.bin.gz',gzipSync(bytes,{level:9}));
// The marble: fine enough for table legs and column feet.
const FW=quick?320:640,FH=quick?260:520,floor=new Float32Array(FW*FH*3),BOUNCE=quick?16:40;
for(let y=0;y<FH;y++){for(let x=0;x<FW;x++){const px=LX+(x+.5)/FW*SX,pz=LZ+(y+.5)/FH*SZ,py=F+.016,i=(y*FW+x)*3,turn=rnd()*6.28;
 for(let k=0;k<BOUNCE;k++){const a=(k+.5)/BOUNCE,s=Math.sqrt(a);dir.set(s*Math.cos(k*golden+turn),Math.sqrt(1-a),s*Math.sin(k*golden+turn));seen(px,py,pz,dir);for(let m=0;m<3;m++)floor[i+m]+=rgb[m]*Math.PI/BOUNCE;}
 for(const l of lights){const n=quick?3:l.i>4?18:3;for(let k=0;k<n;k++){const e=shadow(px,py,pz,l,L)/n*Math.max(0,L[1]);for(let m=0;m<3;m++)floor[i+m]+=e*LAMP[m];}}}
 if(y%80===0)say('floor '+y+'/'+FH);}
const image=Buffer.alloc(FW*FH*3);let top=0,mean=0;for(let y=0;y<FH;y++)for(let x=0;x<FW;x++)for(let m=0;m<3;m++){let s=0,n=0;for(let b=-2;b<3;b++)for(let a=-2;a<3;a++){const X=x+a,Y=y+b;if(X<0||Y<0||X>=FW||Y>=FH)continue;const w=Math.exp(-(a*a+b*b)/2.6);s+=floor[(Y*FW+X)*3+m]*w;n+=w;}const v=s/n;top=Math.max(top,v);mean+=v;image[(y*FW+x)*3+m]=Math.round(255*Math.sqrt(Math.min(1,v/G.floorMax)));}
await writeFile('assets/party/bake.json',JSON.stringify({version:1,quality:quick?'quick':'full',layout:layoutKey(HALL_LAYOUT,lamps)})+'\n');
await sharp(image,{raw:{width:FW,height:FH,channels:3}}).webp({quality:92,smartSubsample:true}).toFile('assets/party/floor.webp');say('floor done, brightest '+top.toFixed(2)+', mean '+(mean/image.length).toFixed(2));
