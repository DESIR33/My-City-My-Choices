// Parked cars for the streets, cut down from the same Mercedes, Mustang and McLaren that drive in traffic.
// Three levels each, in the street kit's file layout (tools/build-street-kit.py). Needs meshoptimizer, which the
// game itself does not: npm install --no-save meshoptimizer && node tools/build-parked-cars.mjs
import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {loadPremiumVehicleTemplates,farWheelGeometry} from '../assets/premium-vehicles.js';
import {decodeVehicleTemplate} from '../assets/vehicle-template.js';
import {mountVehicle} from '../assets/vehicles.js';

await MeshoptSimplifier.ready;globalThis.self??=globalThis;
const folder=new URL('../assets/vehicles/',import.meta.url),web=globalThis.fetch;
globalThis.fetch=async u=>{u=String(u.url||u);return u.startsWith('file:')?new Response(await readFile(new URL(u))):web(u);};
const warn=console.warn,templates=await loadPremiumVehicleTemplates(folder),raw=gunzipSync(await readFile(new URL('mustang-template.bin.gz',folder)));
templates.set('mustang',decodeVehicleTemplate(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)));console.warn=warn;
if(templates.size!==3)throw Error('A vehicle model did not load');

// kind 0 is matt, 1 takes the car's own paint, 2 is glossy in its own colour.
const palette=[],slots=new Map();
function slot(m,paint){
 const glass=m.transparent||/Glass|Windows/.test(m.name),kind=m===paint?1:glass||/Lamp/.test(m.name)?2:0;
 // Glass is solid here, so the cabin behind it is left out.
 const p=glass?{color:0x0f171c,roughness:.08,metalness:0,kind}:{color:m===paint?0xffffff:/radiator/.test(m.name)?0x0b0f12:m.color.getHex(),roughness:+m.roughness.toFixed(3),metalness:+m.metalness.toFixed(3),kind},key=JSON.stringify(p);
 if(!slots.has(key)){slots.set(key,palette.length);palette.push(p);}return slots.get(key);
}
const WHEEL=1000; // parts of a wheel are numbered from here, so they get their own share
const CABIN=/Leather|SeatAccent/,DROP=.061; // tyres meet the road this far above a car's own origin
function surfaces(id,level){
 const group=new THREE.Group(),data=mountVehicle(group,templates.get(id),0xffffff),root=data.levels?data.levels[level].root:data.rig,pivots=new Set((data.levels?data.levels[level].wheels:data.wheels).map(w=>w.pivot)),out=new Map();
 group.updateMatrixWorld(true);const v=new THREE.Vector3(),n=new THREE.Vector3(),normal=new THREE.Matrix3();
 root.traverse(o=>{
  if(!o.isMesh||/contact shadow/.test(o.name))return;let wheel=false;for(let q=o;q;q=q.parent)wheel||=pivots.has(q);const g=o.geometry,index=g.index,count=(index||g.attributes.position).count,groups=Array.isArray(o.material)?g.groups:[{start:0,count,materialIndex:0}],mats=[].concat(o.material);normal.getNormalMatrix(o.matrixWorld);const flip=o.matrixWorld.determinant()<0;
  for(const part of groups){const m=mats[part.materialIndex];if(CABIN.test(m.name)||m.color?.getHex()===0x20272b)continue;const s=slot(m,data.paint)+(wheel?WHEEL:0);if(!out.has(s))out.set(s,[]);const list=out.get(s);
   for(let i=part.start;i<Math.min(count,part.start+part.count);i+=3)for(const k of flip?[0,2,1]:[0,1,2]){const at=index?index.getX(i+k):i+k;v.fromBufferAttribute(g.attributes.position,at).applyMatrix4(o.matrixWorld);n.fromBufferAttribute(g.attributes.normal,at).applyMatrix3(normal).normalize();list.push(v.x,v.y-DROP,v.z,n.x,n.y,n.z);}}
 });
 return {parts:out,wheels:(data.levels?data.levels[0].wheels:data.wheels).map(w=>({center:w.center?.clone()??w.pivot.position.clone(),radius:w.radius||.327,side:w.side||Math.sign(w.pivot.position.x)}))};
}
// Draw the car from many sides into a small depth picture and keep only what shows, plus its direct neighbours.
// Engines, seats and door frames behind solid glass would otherwise use up most of the budget.
function visible(parts){
 const N=1400,flat=[...parts].flatMap(([s,list])=>Array.from({length:list.length/18},(_,i)=>[s,i])),lists=parts,seen=new Uint8Array(flat.length),depth=new Float32Array(N*N),id=new Int32Array(N*N),up=new THREE.Vector3(0,1,0),px=new Float32Array(9);
 const views=[];for(const [height,turns] of [[.02,24],[.35,20],[.8,14],[1.6,8]])for(let i=0;i<turns;i++){const a=(i+height)*Math.PI*2/turns;views.push(new THREE.Vector3(Math.sin(a),height,Math.cos(a)).normalize());}
 for(const d of views){
  const x=new THREE.Vector3().crossVectors(up,d).normalize(),y=new THREE.Vector3().crossVectors(d,x),k=N/5.6;depth.fill(-Infinity);id.fill(-1);
  flat.forEach(([s,i],t)=>{
   const l=lists.get(s),b=i*18;for(let v=0;v<3;v++){const a=b+v*6,X=l[a],Y=l[a+1]-.7,Z=l[a+2];px[v*3]=N/2+k*(X*x.x+Y*x.y+Z*x.z);px[v*3+1]=N/2+k*(X*y.x+Y*y.y+Z*y.z);px[v*3+2]=X*d.x+Y*d.y+Z*d.z;}
   const [ax,ay,az,bx,by,bz,cx,cy,cz]=px,area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(area<1e-9)return; // back faces are never drawn in the game either
   const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(N-1,Math.floor(Math.max(ax,bx,cx)+.5)),y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(N-1,Math.floor(Math.max(ay,by,cy)+.5));
   for(let q=y0;q<=y1;q++)for(let p=x0;p<=x1;p++){const u=((bx-p)*(cy-q)-(by-q)*(cx-p))/area,w=((cx-p)*(ay-q)-(cy-q)*(ax-p))/area,r=1-u-w;if(u<-.02||w<-.02||r<-.02)continue;const z=u*az+w*bz+r*cz,at=q*N+p;if(z>depth[at]){depth[at]=z;id[at]=t;}}
  });
  for(const t of id)if(t>=0)seen[t]=1;
 }
 const touch=new Map(),key=(s,l,a)=>s+':'+Math.round(l[a]*5e3)+','+Math.round(l[a+1]*5e3)+','+Math.round(l[a+2]*5e3),e=new THREE.Vector3(),f=new THREE.Vector3(),o=new THREE.Vector3();
 const face=(l,b)=>f.set(l[b+12],l[b+13],l[b+14]).sub(o.set(l[b],l[b+1],l[b+2])).cross(e.set(l[b+6],l[b+7],l[b+8]).sub(o)).negate().normalize();
 flat.forEach(([s,i],t)=>{if(!seen[t])return;const l=lists.get(s),n=face(l,i*18);for(let v=0;v<3;v++){const k=key(s,l,i*18+v*6);if(!touch.has(k))touch.set(k,[]);touch.get(k).push(n.clone());}});
 // The model has an inside skin on the same points as its outside one. A neighbour must face the same way to stay.
 const out=new Map();flat.forEach(([s,i],t)=>{const l=lists.get(s),b=i*18;if(!seen[t]){const n=face(l,b).clone();if(![0,6,12].some(v=>(touch.get(key(s,l,b+v))||[]).some(q=>q.dot(n)>.3)))return;}if(!out.has(s))out.set(s,[]);const to=out.get(s);for(let k=0;k<18;k++)to.push(l[b+k]);});return out;
}
function weld(list){
 // Corners at one point share a normal unless the surface really folds there; imported seams would block every cut.
 const seen=new Map(),points=[],index=new Uint32Array(list.length/6);
 for(let i=0;i<index.length;i++){
  const [x,y,z,a,b,c]=list.slice(i*6,i*6+6),key=Math.round(x*5e3)+','+Math.round(y*5e3)+','+Math.round(z*5e3);let at=(seen.get(key)||seen.set(key,[]).get(key)).find(v=>{const o=v*6,n=Math.hypot(points[o+3],points[o+4],points[o+5])||1;return (points[o+3]*a+points[o+4]*b+points[o+5]*c)/n>.74;});
  if(at===undefined){at=points.length/6;seen.get(key).push(at);points.push(x,y,z,a,b,c);}else{points[at*6+3]+=a;points[at*6+4]+=b;points[at*6+5]+=c;}index[i]=at;
 }
 for(let i=0;i<points.length;i+=6){const n=Math.hypot(points[i+3],points[i+4],points[i+5])||1;for(let k=3;k<6;k++)points[i+k]/=n;}
 return {points:new Float32Array(points),index};
}
// Paint and glass carry the shape, so they keep more of their triangles than trim does.
function cut(parts,budget,error,wheels=null){
 if(wheels)parts=new Map([...parts].filter(([s])=>s<WHEEL));
 const welded=[...parts].map(([s,list])=>({s,...weld(list),weight:s>=WHEEL?1.5:[.55,1.6,3][palette[s].kind]})),total=welded.reduce((t,p)=>t+p.index.length/3*p.weight,0),position=[],normal=[],tint=[];
 for(const p of welded){
  const want=Math.max(palette[p.s%WHEEL].kind?400:12,Math.min(p.index.length/3,Math.round(budget*p.index.length/3*p.weight/total)))*3;let index=p.index;
  const at=p.points.filter((_,i)=>i%6<3),facing=p.points.filter((_,i)=>i%6>2),trim=flags=>MeshoptSimplifier.simplifyWithAttributes(p.index,at,3,facing,3,[.35,.35,.35],null,want,error,flags)[0];
  // Cutting across shading seams reaches the budget but can tear thin edges, so it is the second choice.
  if(want<index.length){index=trim(['Prune']);if(index.length>want*1.5)index=trim(['Prune','Permissive']);}
  for(const i of index){position.push(...p.points.subarray(i*6,i*6+3));normal.push(...p.points.subarray(i*6+3,i*6+6));tint.push(p.s%WHEEL);}
 }
 // Far away, the shared two-part wheel of the traffic cars reads better than a melted alloy.
 for(const w of wheels||[]){const shape=farWheelGeometry(w.radius,w.side);for(const [g,color,roughness,metalness] of [[shape.tyre,0x161a1d,.94,0],[shape.hub,0xaeb6bb,.34,.55]]){const s=slot(new THREE.MeshStandardMaterial({color,roughness,metalness}));for(let i=0;i<g.attributes.position.count;i++){position.push(g.attributes.position.getX(i)+w.center.x,g.attributes.position.getY(i)+w.center.y-DROP,g.attributes.position.getZ(i)+w.center.z);normal.push(...g.attributes.normal.array.slice(i*3,i*3+3));tint.push(s);}}}
 return {position,normal,tint};
}
const blob=[];let offset=0;const add=b=>{blob.push(b);offset+=b.length;const pad=(4-offset%4)%4;if(pad){blob.push(Buffer.alloc(pad));offset+=pad;}};
function pack({position,normal,tint}){
 const min=[0,1,2].map(k=>{let m=Infinity;for(let i=k;i<position.length;i+=3)m=Math.min(m,position[i]);return m;}),span=[0,1,2].map(k=>{let m=-Infinity;for(let i=k;i<position.length;i+=3)m=Math.max(m,position[i]);return Math.max(1e-6,m-min[k]);}),seen=new Map(),q=[],t=[],index=[];
 for(let i=0;i<tint.length;i++){const a=[0,1,2].map(k=>Math.round((position[i*3+k]-min[k])/span[k]*65535)),b=[0,1,2].map(k=>Math.round(normal[i*3+k]*127)),key=[...a,...b,tint[i]].join();let at=seen.get(key);if(at===undefined){at=t.length/4;seen.set(key,at);q.push(...a);t.push(b[0]&255,b[1]&255,b[2]&255,tint[i]);}index.push(at);}
 const solid=[];for(let i=0;i<index.length;i+=3)if(index[i]!==index[i+1]&&index[i+1]!==index[i+2]&&index[i]!==index[i+2])solid.push(index[i],index[i+1],index[i+2]);
 const wide=t.length/4>65535,entry={points:t.length/4,triangles:solid.length/3,min:min.map(v=>+v.toFixed(5)),span:span.map(v=>+v.toFixed(5)),offset,wide};
 add(Buffer.from(new Uint16Array(q).buffer));add(Buffer.from(t));add(Buffer.from((wide?new Uint32Array(solid):new Uint16Array(solid)).buffer));return entry;
}
// The Mercedes is far more finely divided than the others and tears if it is cut as hard.
const LEVELS={gls:[[52000,.012],[24000,.02],[11000,.03]],mustang:[[42000,.012],[13000,.03],[4200,.05]],senna:[[42000,.012],[14000,.03],[5000,.05]]};
const models={};for(const id of ['gls','mustang','senna']){const {parts:all,wheels}=surfaces(id,0),shell=visible(all),count=m=>[...m.values()].reduce((t,l)=>t+l.length/18,0),[near,mid,far]=LEVELS[id].map(([budget,error],i)=>pack(cut(shell,budget,error,i===2?wheels:null)));models[id]={near,mid,far,car:true};console.log(id,'of',count(all),'seen',count(shell),'->',near.triangles,mid.triangles,far.triangles,near.span);}
let head=Buffer.from(JSON.stringify({version:1,palette,models}));head=Buffer.concat([head,Buffer.alloc((4-head.length%4)%4,32)]);const size=Buffer.alloc(8);size.write('KIT1',0,'latin1');size.writeUInt32LE(head.length,4);
const file=gzipSync(Buffer.concat([size,head,...blob]),{level:9,mtime:0});await writeFile(new URL('../assets/city/parked-cars.bin.gz',import.meta.url),file);console.log('MB',(file.length/1e6).toFixed(2),'colours',palette.length);
