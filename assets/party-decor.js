// The look of Maple Hall: a ballroom in ivory, champagne gold and plum velvet. Everything is drawn from code.
// Pieces with the same finish are merged, and the lamplight is worked out once per vertex, so the room looks
// the same warm way on a phone as on a computer without adding a single light to the city.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const IVORY=0xc7ab8b,CREAM=0xb39674,GOLD=0xe9b456,PLUM=0x47132f,WINE=0x5b1739,WHITE=0xe3d4bd,EBONY=0x17131a,LEAF=0x4c6b45,ROSES=[0xf3c7c4,0xfaf0e4,0xe39aa4,0xf6ded2,0xc96f86];
const mod=(i,n)=>((i%n)+n)%n;

function kit(){
 const parts={matte:[],satin:[],gold:[],crystal:[],glow:[]},m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();
 function put(kind,geometry,color,x,y,z,ry=0,rx=0,rz=0,scale=1){
  const g=geometry.index?geometry.toNonIndexed():geometry.clone(),s=Array.isArray(scale)?new THREE.Vector3(...scale):new THREE.Vector3(scale,scale,scale);
  g.deleteAttribute('uv');g.applyMatrix4(m.compose(new THREE.Vector3(x,y,z),q.setFromEuler(e.set(rx,ry,rz,'YXZ')),s));if(kind==='crystal')g.computeVertexNormals();
  const p=g.attributes.position,data=new Float32Array(p.count*3);const shaded=typeof color==='function';if(!shaded)c.set(color);for(let i=0;i<p.count;i++){if(shaded)color(c,p.getY(i),i);data[i*3]=c.r;data[i*3+1]=c.g;data[i*3+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(data,3));parts[kind].push(g);
 }
 const box=(color,x,y,z,w,h,d,kind='matte')=>put(kind,new THREE.BoxGeometry(w,h,d),color,x,y+h/2,z);
 return {parts,put,box};
}
// What polished things in the room reflect: warm lamps above, plum and gold around, dark floor below.
let shine;
function reflections(){
 if(shine)return shine;const w=64,h=32,data=new Float32Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const up=y/(h-1),lamp=up>.66&&up<.86&&mod(x,11)<3?7:0,window=up>.42&&up<.68&&mod(x+4,16)<3?1.5:0,wall=.16+.5*up,i=(y*w+x)*4;
  data.set([wall+lamp+window*.45,wall*.8+lamp*.8+window*.6,wall*.6+lamp*.5+window,1],i);
 }
 shine=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.FloatType);shine.mapping=THREE.EquirectangularReflectionMapping;shine.magFilter=shine.minFilter=THREE.LinearFilter;shine.needsUpdate=true;return shine;
}
const FINISH={matte:{roughness:.78,side:THREE.DoubleSide},satin:{roughness:.3,envMapIntensity:.45},gold:{roughness:.24,metalness:1,envMapIntensity:1.15},crystal:{roughness:.04,metalness:1,envMapIntensity:1.25}};
function lampGlow(material,strength){
 material.onBeforeCompile=shader=>{
  shader.uniforms.lampStrength={value:strength};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float lamp;varying float vLamp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLamp=lamp;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vLamp;uniform float lampStrength;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*vLamp*lampStrength;');
 };
 material.customProgramCacheKey=()=>'party-lamp';return material;
}
function shadeByLamps(g,lamps){
 const p=g.attributes.position.array,n=g.attributes.normal.array,count=p.length/3,out=new Float32Array(count);
 for(let i=0,k=0;i<count;i++,k+=3){let sum=0;for(const l of lamps){const dx=l.x-p[k],dy=l.y-p[k+1],dz=l.z-p[k+2],dd=dx*dx+dy*dy+dz*dz+1e-4,facing=(dx*n[k]+dy*n[k+1]+dz*n[k+2])/Math.sqrt(dd);sum+=l.power*(facing>0?.22+.78*facing:.22)/(1+dd*.55);}out[i]=sum<1.6?sum:1.6;}
 g.setAttribute('lamp',new THREE.BufferAttribute(out,1));return g;
}
function* assemble(parts,lamps=[],strength=.95){
 const meshes=[];for(const [kind,list] of Object.entries(parts)){if(!list.length)continue;
  const g=mergeGeometries(list),solid=kind!=='glow',material=solid?new THREE.MeshStandardMaterial({vertexColors:true,...FINISH[kind],...(kind==='matte'?{}:{envMap:reflections()})}):new THREE.MeshBasicMaterial({vertexColors:true});
  yield;if(solid&&lamps.length){shadeByLamps(g,lamps);lampGlow(material,strength*({gold:.45,crystal:.12}[kind]??1));}
  const mesh=new THREE.Mesh(g,material);mesh.name='Maple Hall '+kind;mesh.castShadow=kind==='matte'||kind==='satin';mesh.receiveShadow=solid;mesh.userData.cameraIgnore=true;meshes.push(mesh);yield;
 }
 return meshes;
}
function plaque(text,width,height){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*height/width);const c=canvas.getContext('2d'),h=canvas.height;
 c.fillStyle='#4a1634';c.fillRect(0,0,1024,h);c.strokeStyle='#e6bd6c';c.lineWidth=9;c.strokeRect(10,10,1004,h-20);c.lineWidth=2;c.strokeRect(26,26,972,h-52);c.fillStyle='#f6dfa8';c.font='600 '+Math.round(h*.46)+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,512,h*.52,900);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshStandardMaterial({map,roughness:.5,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.4}));mesh.userData.cameraIgnore=true;return mesh;
}
// Polished marble with a dark border, brass inlay and a star in the middle.
function marble(w,d,mobile){
 const k=mobile?72:112,canvas=document.createElement('canvas'),W=canvas.width=Math.round(w*k),D=canvas.height=Math.round(d*k),c=canvas.getContext('2d');let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 c.fillStyle='#2b2230';c.fillRect(0,0,W,D);
 const vein=(x,y,len,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);let a=rnd()*6.3;for(let i=0;i<len;i++){a+=(rnd()-.5)*.9;x+=Math.cos(a)*k*.12;y+=Math.sin(a)*k*.12;c.lineTo(x,y);}c.stroke();};
 for(let i=0;i<70;i++)vein(rnd()*W,rnd()*D,9,'rgba(214,186,190,.13)',1+rnd());
 const edge=.95*k,tile=1.0*k;
 for(let x=edge,i=0;x<W-edge-1;x+=tile,i++)for(let y=edge,j=0;y<D-edge-1;y+=tile,j++){
  const tw=Math.min(tile,W-edge-x),th=Math.min(tile,D-edge-y);c.save();c.beginPath();c.rect(x,y,tw,th);c.clip();c.fillStyle=['#dccbb5','#d3c0a8','#e2d3bf'][(i*5+j*3)%3];c.fillRect(x,y,tw,th);
  for(let v=0;v<5;v++)vein(x+rnd()*tw,y+rnd()*th,10,'rgba(150,122,112,'+(.08+rnd()*.13)+')',.6+rnd()*1.8);c.restore();c.strokeStyle='rgba(120,92,70,.28)';c.lineWidth=1.2;c.strokeRect(x,y,tw,th);
 }
 c.fillStyle='#4a1c36';for(let x=edge+tile;x<W-edge-1;x+=tile)for(let y=edge+tile;y<D-edge-1;y+=tile){const r=.12*k;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.fill();}
 c.strokeStyle='#cf9f4c';for(const [inset,line] of [[.95,.05],[.78,.018],[.2,.03]]){c.lineWidth=line*k;c.strokeRect(inset*k,inset*k,W-2*inset*k,D-2*inset*k);}
 c.save();c.translate(W/2,D/2);const disc=(r,color)=>{c.fillStyle=color;c.beginPath();c.arc(0,0,r*k,0,7);c.fill();};disc(1.95,'#cf9f4c');disc(1.9,'#2b2230');disc(1.62,'#cf9f4c');disc(1.58,'#f0e6d8');
 for(const [n,r,inner,color] of [[16,1.5,.34,'#c99a94'],[8,1.55,.42,'#4a1c36'],[8,1.0,.3,'#cf9f4c']]){c.fillStyle=color;for(let i=0;i<n;i++){const a=i/n*Math.PI*2+(n===8&&r<1.2?Math.PI/8:0),b=Math.PI/n*.8;c.beginPath();c.moveTo(Math.cos(a)*r*k,Math.sin(a)*r*k);c.lineTo(Math.cos(a+b)*inner*k,Math.sin(a+b)*inner*k);c.lineTo(Math.cos(a-b)*inner*k,Math.sin(a-b)*inner*k);c.fill();}}disc(.26,'#2b2230');disc(.2,'#cf9f4c');c.restore();
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}

// Yields between pieces, so the hall can be built a little per frame while she walks up to the door.
export function* decorateHall({w:W,d:D,h:H,floor:F,tables,piano:P,chairs,photoZ,mobile=false}){
 const {parts,put,box}=kit(),lamps=[],glowBall=new THREE.IcosahedronGeometry(1,1),N=-D/2,R=mobile?.6:1;
 const flame=(x,y,z,r=.032)=>put('glow',glowBall,c=>c.setRGB(3.2,2.05,.95),x,y,z,0,0,0,[r,r*1.7,r]);
 // Position on a wall: u along it, `out` from its face into the room.
 const walls={n:[0,-D/2,0,W],s:[0,D/2,Math.PI,W],w:[-W/2,0,Math.PI/2,D],e:[W/2,0,-Math.PI/2,D]};
 const on=(id,kind,g,color,u,y,out,rx=0,rz=0,scale=1)=>{const [x,z,r]=walls[id];put(kind,g,color,x+u*Math.cos(r)+out*Math.sin(r),y,z-u*Math.sin(r)+out*Math.cos(r),r,rx,rz,scale);};
 const slab=(id,color,u,y,out,w,h,d,kind='matte')=>on(id,kind,new THREE.BoxGeometry(w,h,d),color,u,y+h/2,out);
 const frame=(id,u,y,w,h,out=.05,t=.035)=>{for(const s of [-1,1]){slab(id,GOLD,u+s*(w-t)/2,y,out,t,h,.04,'gold');slab(id,GOLD,u,s<0?y:y+h-t,out,w,t,.04,'gold');}};
 const fluted=(r,h,n=14)=>{const g=new THREE.CylinderGeometry(r*.9,r,h,n*4,1,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1-.07*(.5+.5*Math.cos(a*n));p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);}g.computeVertexNormals();return g;};
 // Cupped petals around a bud. The inner rings are a little deeper in colour, as on a real rose.
 const ring=(n,r,open,y)=>{const g=mergeGeometries(Array.from({length:n},(_,i)=>new THREE.SphereGeometry(r,mobile?2:4,mobile?2:3,0,6.283/n*1.32,open,1.5-open*.35).rotateY(i/n*6.283+y).translate(0,-y*.13,0))).toNonIndexed();g.userData.rim=Array.from({length:g.attributes.position.count},(_,i)=>g.attributes.position.getY(i)/r);return g;};
 const outer=ring(6,1,.62,.9),middle=ring(5,.72,.42,.2),bud=ring(3,.42,.1,-.6),leaf=new THREE.OctahedronGeometry(1,0);
 const petals=(g,color,k)=>(c,_,i)=>c.set(color).multiplyScalar(k*(.5+.55*Math.max(0,g.userData.rim[i])));
 const rose=(x,y,z,r,i,tilt=.95)=>{const base=ROSES[mod(i*3,5)],lean=tilt+Math.sin(i*1.7)*.4,turn=Math.sin(i*2.9)*.7;for(const [g,k] of [[outer,1.1],[middle,.98],[bud,.72]])put('matte',g,petals(g,base,k),x,y,z,turn,lean,0,r);if(i%3!==1)put('matte',leaf,i%4?LEAF:0x67825a,x+Math.cos(i*2.3)*r*1.2,y+Math.sin(i*2.3)*r*1.1,z-r*.1,i,i*.6,i*1.3,[r*.85,r*.1,r*.36]);};
 const bouquet=(x,y,z,r,n)=>{for(let i=0;i<n;i++){const t=(i+.5)/n,a=i*2.399,phi=Math.acos(1-1.55*t);rose(x+Math.sin(phi)*Math.cos(a)*r,y+Math.cos(phi)*r*.82,z+Math.sin(phi)*Math.sin(a)*r,r*.36,i,phi*.8);}};

 // Walls: panelled dado, tall framed panels, a deep cornice with a line of light behind it.
 for(const [id,[,,,len]] of Object.entries(walls)){
  on(id,'matte',new THREE.PlaneGeometry(len,H,Math.round(len*2.5*R),Math.round(H*3*R)),IVORY,0,H/2,0);
  slab(id,CREAM,0,0,.03,len,1.02,.06);slab(id,WHITE,0,F,.06,len,.17,.1);slab(id,GOLD,0,1.02,.05,len,.05,.12,'gold');
  slab(id,WHITE,0,H-.62,.07,len,.16,.14);slab(id,WHITE,0,H-.3,.17,len,.3,.34);slab(id,GOLD,0,H-.66,.09,len,.035,.17,'gold');slab(id,GOLD,0,H-.34,.18,len,.035,.38,'gold');
  for(let u=-len/2+.12;u<len/2;u+=.24)slab(id,WHITE,u,H-.45,.12,.11,.13,.2);
  const n=Math.floor(len/1.3);for(let i=0;i<n;i++){const u=(i-(n-1)/2)*len/n;if(id==='s'&&Math.abs(u)<1.6||id==='n'&&Math.abs(u)<2.4)continue;frame(id,u,.33,len/n-.26,.54,.066,.022);}
 }
 yield;
 // Fluted columns with gilded capitals.
 const column=(id,u,out=.22)=>{slab(id,WHITE,u,F,out,.62,.3,.5);on(id,'gold',new THREE.TorusGeometry(.23,.035,8,24),GOLD,u,F+.34,out,Math.PI/2);on(id,'matte',fluted(.22,H-1.5),WHITE,u,F+.32+(H-1.5)/2,out);
  const top=H-.86;on(id,'gold',new THREE.CylinderGeometry(.3,.2,.3,18),GOLD,u,top,out);for(let i=0;i<8;i++){const a=i/8*6.283;on(id,'gold',new THREE.SphereGeometry(.07,8,6),GOLD,u+Math.cos(a)*.27,top+.08,out+Math.sin(a)*.27);}slab(id,WHITE,u,top+.15,out,.66,.09,.56);};
 for(const u of [-7.35,-3.25,3.25,7.35])column('n',u);for(const u of [-7.35,-2,2,7.35])column('s',u);for(const id of ['w','e'])for(const u of [-.25*(id==='w'?-1:1)])column(id,u);
 const sconce=(id,u,y=2.35)=>{on(id,'gold',new THREE.SphereGeometry(.11,12,8),GOLD,u,y,.07,0,0,[1,1.5,.5]);for(const s of [-1,1]){on(id,'gold',new THREE.TorusGeometry(.1,.013,6,14,Math.PI),GOLD,u+s*.1,y,.15,0,Math.PI);on(id,'matte',new THREE.CylinderGeometry(.018,.018,.13,8),WHITE,u+s*.2,y+.08,.15);const [x,z,r]=walls[id],uu=u+s*.2;flame(x+uu*Math.cos(r)+.15*Math.sin(r),y+.19,z-uu*Math.sin(r)+.15*Math.cos(r));}
  const [x,z,r]=walls[id];lamps.push({x:x+u*Math.cos(r)+.42*Math.sin(r),y:y+.28,z:z-u*Math.sin(r)+.42*Math.cos(r),power:.5});};
 for(const id of ['n','s'])for(const s of [-1,1]){const u=s*(id==='n'?5.3:4.7),w=id==='n'?3.1:4.2;frame(id,u,1.32,w,H-2.35);frame(id,u,1.47,w-.3,H-2.65,.04,.016);sconce(id,u,2.6);}
 yield;
 for(const id of ['w','e'])for(const [z,w] of [[-5.3,1.75],[5.5,1.5]]){const u=id==='w'?-z:z;frame(id,u,1.32,w,H-2.35);frame(id,u,1.47,w-.3,H-2.65,.04,.016);sconce(id,u,2.6);}
 // Tall arched windows on an evening sky, with velvet curtains.
 const dusk=(c,y)=>{const t=Math.min(1,Math.max(0,(y-1.1)/3.1));c.setRGB(.34-.31*t,.17-.12*t,.3-.13*t);};
 for(const id of ['w','e'])for(const u0 of [-2.45,2.85]){const u=id==='w'?-u0:u0,b=1.12,ww=1.9,ah=1.95;
  on(id,'glow',new THREE.PlaneGeometry(ww,ah,1,10),dusk,u,b+ah/2,.035);on(id,'glow',new THREE.CircleGeometry(ww/2,28,0,Math.PI),dusk,u,b+ah,.035);
  for(let i=0;i<11;i++){const h=.28+((i*7)%5)*.13;slab(id,c=>c.setRGB(.035,.022,.06),u-.86+i*.172,b,.045,.165,h,.01,'glow');for(let k=0;k<4;k++)if((i*3+k*5)%4)slab(id,c=>c.setRGB(1.5,.95,.42),u-.86+i*.172+((k%2)-.5)*.07,b+.06+Math.floor(k/2)*.13+((i*3)%4)*.02,.052,.028,.04,.006,'glow');}
  if(id==='e'&&u0<0)on(id,'glow',new THREE.CircleGeometry(.17,28),c=>c.setRGB(1.9,1.75,1.45),u+.42,b+2.2,.048);for(let i=0;i<16;i++)on(id,'glow',new THREE.CircleGeometry(.008+.006*(i%3),6),c=>c.setRGB(1.6,1.6,1.9),u-.8+((i*61)%160)/100,b+1.35+((i*37)%130)/100,.05);
  for(const s of [-1,1])slab(id,GOLD,u+s*(ww/2+.03),b,.07,.07,ah,.1,'gold');slab(id,GOLD,u,b-.05,.09,ww+.2,.07,.18,'gold');on(id,'gold',new THREE.TorusGeometry(ww/2+.03,.045,8,32,Math.PI),GOLD,u,b+ah,.07);
  for(const s of [-1,0,1])slab(id,WHITE,u+s*.48,b,.065,.035,ah+(s?.78:.94),.03);for(const y of [.65,1.3,1.95])slab(id,WHITE,u,b+y,.065,ww,.035,.03);
  // Each curtain is gathered into a gold tie and falls to the floor.
  const rows=16,cols=18;for(const s of [-1,1]){const g=new THREE.PlaneGeometry(1,1,cols,rows),p=g.attributes.position,top=H-1.02,low=F+.002;for(let i=0;i<p.count;i++){const a=p.getX(i)+.5,t=p.getY(i)+.5,y=low+t*(top-low),pinch=1-.52*Math.exp(-(((y-1.55)/.62)**2)),wide=.86*pinch;p.setXYZ(i,s*(1.44-a*wide),y,.27+.055*Math.sin(a*cols*1.15)*pinch);}g.computeVertexNormals();on(id,'matte',g,s>0?PLUM:0x5f1d42,u,0,0);on(id,'gold',new THREE.TorusGeometry(.2,.028,6,18),GOLD,u+s*1.23,1.55,.27,Math.PI/2,0,[1,.42,1]);}
  const val=new THREE.PlaneGeometry(3.1,1,40,6),p=val.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),t=.5-p.getY(i),fall=.34+.34*Math.abs(Math.cos(a/3.1*Math.PI*3));p.setXYZ(i,a,H-.98-t*fall,.34+.04*Math.sin(t*14)*Math.min(1,t*3));}val.computeVertexNormals();on(id,'matte',val,WINE,u,0,0);slab(id,GOLD,u,H-1.02,.34,3.2,.07,.1,'gold');
 }
 yield;
 // Coffered ceiling.
 put('matte',new THREE.PlaneGeometry(W,D,Math.round(20*R),Math.round(16*R)),CREAM,0,H,0,0,Math.PI/2);
 const xs=[-8,-4.8,-1.6,1.6,4.8,8],zs=[-6.5,-2.17,2.17,6.5];for(const x of xs.slice(1,-1)){box(WHITE,x,H-.2,0,.34,.2,D);for(const s of [-1,1])box(GOLD,x+s*.165,H-.215,0,.03,.03,D,'gold');}for(const z of zs.slice(1,-1)){box(WHITE,0,H-.2,z,W,.2,.34);for(const s of [-1,1])box(GOLD,0,H-.217,z+s*.165,W,.03,.03,'gold');}
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;put('gold',new THREE.TorusGeometry(.62,.03,6,36),GOLD,x,H-.03,z,0,Math.PI/2);for(let k=0;k<12;k++){const a=k/12*6.283;put('gold',leaf,GOLD,x+Math.cos(a)*.33,H-.03,z+Math.sin(a)*.33,-a,0,0,[.2,.02,.055]);}}
 // Crystal chandeliers.
 const drop=new THREE.OctahedronGeometry(1,0);
 function chandelier(x,z,low,size){
  const y=low+.55*size;put('gold',new THREE.CylinderGeometry(.018,.018,H-y,8),GOLD,x,(H+y)/2,z);put('gold',new THREE.CylinderGeometry(.16,.05,.12,16),GOLD,x,H-.07,z);put('gold',new THREE.SphereGeometry(.1*size,14,10),GOLD,x,y+.12*size,z);
  for(const [r,dy,n] of [[.78,0,16],[.5,.34,10],[.26,.62,6]]){
   put('gold',new THREE.TorusGeometry(r*size,.017*size,6,40),GOLD,x,y+dy*size,z,0,Math.PI/2);
   for(let i=0;i<n;i++){const a=i/n*6.283,cx=x+Math.cos(a)*r*size,cz=z+Math.sin(a)*r*size;put('gold',new THREE.CylinderGeometry(.011*size,.011*size,r*size,5),GOLD,x+Math.cos(a)*r*size/2,y+dy*size,z+Math.sin(a)*r*size/2,-a,0,Math.PI/2);put('matte',new THREE.CylinderGeometry(.017*size,.017*size,.1*size,7),WHITE,cx,y+(dy+.06)*size,cz);flame(cx,y+(dy+.15)*size,cz,.027*size);}
   const m=Math.round(n*2*(mobile?.7:1));for(let i=0;i<m;i++){const a=(i+.5)/m*6.283;for(let k=0;k<3;k++)put('crystal',drop,0xd9d4d6,x+Math.cos(a)*r*size,y+(dy-.06-k*.075)*size,z+Math.sin(a)*r*size,a+k,0,0,[.02*size,(k===2?.05:.032)*size,.02*size]);}
  }
  for(let ring=0;ring<4;ring++)for(let i=0,n=18-ring*4;i<n;i++){const a=i/n*6.283,r=(.52-ring*.13)*size;put('crystal',drop,0xd9d4d6,x+Math.cos(a)*r,y-(.17+ring*.13)*size,z+Math.sin(a)*r,a,0,0,[.024*size,.062*size,.024*size]);}
  put('crystal',new THREE.IcosahedronGeometry(1,1),0xd9d4d6,x,y-.72*size,z,0,0,0,.075*size);lamps.push({x,y:y+.1,z,power:2.6*size});
 }
 for(const x of [-3.2,3.2])chandelier(x,-1.1,2.75,1.1);chandelier(0,3.4,3.5,.95);
 yield;
 // Doors.
 slab('s',WHITE,0,F,.05,2.5,3.1,.1);frame('s',0,F,2.5,3.1,.11,.06);for(const s of [-1,1]){slab('s',0x5a2f25,s*.56,F,.09,1.08,2.75,.1,'satin');for(const [y,h] of [[.25,.85],[1.25,1.3]])frame('s',s*.56,F+y,.78,h,.15,.025);on('s','gold',new THREE.CylinderGeometry(.018,.018,.42,8),GOLD,s*.12,F+1.2,.2);}
 // A runner from the doors to the flowers.
 const carpet=(z1,z2,w)=>{box(WINE,0,F,(z1+z2)/2,w,.012,z2-z1);for(const s of [-1,1])box(0xd3a455,s*(w/2-.09),F+.001,(z1+z2)/2,.05,.013,z2-z1);};carpet(photoZ-1.55,-1.97,1.7);carpet(1.97,D/2-.15,1.7);
 yield;
 // Photo corner: velvet, a gold rail and an arch of roses.
 {const g=new THREE.PlaneGeometry(4.5,3.6,90,6),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.07*Math.sin(p.getX(i)*9.4)+.02*Math.sin(p.getX(i)*23));g.computeVertexNormals();put('matte',g,WINE,0,F+1.8,N+.42);}
 put('gold',new THREE.CylinderGeometry(.035,.035,4.8,10),GOLD,0,F+3.6,N+.42,0,0,Math.PI/2);for(const s of [-1,1])put('gold',new THREE.SphereGeometry(.08,12,9),GOLD,s*2.42,F+3.6,N+.42);
 const blooms=mobile?110:230;for(let i=0;i<blooms;i++){const t=i/(blooms-1),a=Math.PI*(t*1.36-.18),spread=((i*37)%11)/11-.5,r=1.86+spread*.34,y=a<0||a>Math.PI?1.45-Math.min(1.35,Math.abs(a<0?a:a-Math.PI)*2.4):1.45+Math.sin(a)*(r-.02);rose(a<0?r:a>Math.PI?-r:Math.cos(a)*r,F+y,N+.72+((i*23)%9)/9*.24,.088+((i*13)%5)*.015,i);}
 for(let i=0;i<26;i++){const a=Math.PI*i/25;flame(Math.cos(a)*1.62,F+1.45+Math.sin(a)*1.62,N+.86,.016);}
 lamps.push({x:0,y:2.7,z:N+1.9,power:1.5});
 const pedestal=(x,z)=>{box(WHITE,x,F,z,.46,.1,.46);put('matte',fluted(.15,.86,10),WHITE,x,F+.53,z);box(GOLD,x,F+.96,z,.4,.05,.4,'gold');put('gold',new THREE.CylinderGeometry(.17,.09,.3,18),GOLD,x,F+1.16,z);bouquet(x,F+1.5,z,.36,mobile?14:26);};
 for(const s of [-1,1])pedestal(s*2.75,N+1.15);
 yield;
 // Banquet: a satin cloth to the floor, a tiered cake, sweets, a crystal punch bowl and candles.
 {const t=tables[0],top=F+.8,g=new THREE.CylinderGeometry(1,1,.8,mobile?200:320,3,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),c=Math.cos(a),s=Math.sin(a),k=1/Math.pow(Math.abs(c)**6+Math.abs(s)**6,1/6),down=.5-p.getY(i)/.8,f=1.005+down*(.035+.05*Math.sin(a*34)+.018*Math.sin(a*13));p.setX(i,c*k*f*t.w/2);p.setZ(i,s*k*f*t.d/2);}g.computeVertexNormals();put('satin',g,WHITE,t.x,F+.4,t.z);
  box(WHITE,t.x,top-.012,t.z,t.w*1.005,.032,t.d*1.002,'satin');{const n=9,long=t.d*.97,g=new THREE.PlaneGeometry(long,1,n*10,4),q=g.attributes.position;for(let i=0;i<q.count;i++){const u=q.getX(i),d=.5-q.getY(i),fall=.09+.17*Math.abs(Math.sin((u/long+.5)*Math.PI*n));q.setXYZ(i,u,-d*fall,.035+.03*Math.sin(d*Math.PI));}g.computeVertexNormals();for(const s of [-1,1]){put('satin',g,0xe8c98f,t.x+s*t.w/2,top+.014,t.z,s*Math.PI/2);for(let i=0;i<=n;i++){const x=t.x+s*(t.w/2+.045),z=t.z+(i/n-.5)*long;put('gold',new THREE.SphereGeometry(.024,10,8),GOLD,x,top-.035,z);put('gold',new THREE.CylinderGeometry(.009,.026,.1,10),GOLD,x,top-.1,z);}}}box(WINE,t.x,top+.021,t.z,.42,.006,t.d*.985);for(const s of [-1,1])box(GOLD,t.x+s*.21,top+.022,t.z,.02,.007,t.d*.985,'gold');
  const y=top+.028,cake=t.z;put('gold',new THREE.CylinderGeometry(.27,.2,.09,28),GOLD,t.x,y+.045,cake);for(const [r,h,at,color] of [[.23,.2,.09,WHITE],[.165,.18,.29,0xf6dcd8],[.1,.16,.47,WHITE]]){put('satin',new THREE.CylinderGeometry(r,r,h,30),color,t.x,y+at+h/2,cake);put('gold',new THREE.TorusGeometry(r+.002,.009,6,30),GOLD,t.x,y+at+.012,cake,0,Math.PI/2);for(let i=0;i<5;i++)rose(t.x+Math.cos(i*.5+at*9)*(r+.012),y+at+h*.55+Math.sin(i*2)*.03,cake+Math.sin(i*.5+at*9)*(r+.012),.026,i);}bouquet(t.x,y+.66,cake,.075,9);
  for(const s of [-1,1]){const z=cake+s*.62;for(const [r,h] of [[.2,.06],[.145,.23],[.09,.4]]){put('gold',new THREE.CylinderGeometry(r,r*.94,.012,26),GOLD,t.x,y+h,z);const n=Math.round(r*52);for(let i=0;i<n;i++){const a=i/n*6.283;put('satin',new THREE.SphereGeometry(.027,8,6),[0xf0b7b9,0xf7ead2,0xc7a6d6,0xb9d3b6][i%4],t.x+Math.cos(a)*r*.78,y+h+.025,z+Math.sin(a)*r*.78,0,0,0,[1,.72,1]);}}put('gold',new THREE.CylinderGeometry(.009,.009,.46,8),GOLD,t.x,y+.23,z);}
  const bowl=cake+1.22;put('crystal',new THREE.SphereGeometry(.2,20,8,0,6.284,Math.PI/2,Math.PI/2),0xccd3da,t.x,y+.26,bowl);put('crystal',new THREE.CylinderGeometry(.05,.11,.07,14),0xccd3da,t.x,y+.035,bowl);put('satin',new THREE.CylinderGeometry(.183,.183,.012,24),0xd9506c,t.x,y+.235,bowl);for(let i=0;i<9;i++)put('crystal',new THREE.CylinderGeometry(.033,.024,.085,9),0xccd3da,t.x+((i%3)-1)*.1,y+.043,cake-1.13-Math.floor(i/3)*.1);
  for(const dz of [-.95,-.33,.33,.95]){for(const s of [-1,1])for(const [dx,h] of [[.33,.24]]){put('gold',new THREE.CylinderGeometry(.012,.04,h,10),GOLD,t.x+s*dx,y+h/2,cake+dz);put('matte',new THREE.CylinderGeometry(.014,.014,.16,8),WHITE,t.x+s*dx,y+h+.08,cake+dz);flame(t.x+s*dx,y+h+.19,cake+dz,.015);}}lamps.push({x:t.x+.2,y:y+.7,z:t.z,power:.35});}
 yield;
 // A grand piano, lid up, keys towards the dance floor's far end.
 {const s=new THREE.Shape();s.moveTo(-.74,.98);s.lineTo(.74,.98);s.lineTo(.74,.1);s.bezierCurveTo(.74,-.35,.2,-.3,.1,-.72);s.bezierCurveTo(.02,-1.06,-.72,-1.1,-.74,-.6);s.closePath();const solid=depth=>new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:14}).rotateX(Math.PI/2),y=F+.98;
  put('satin',solid(.3),EBONY,P.x,y,P.z);put('gold',new THREE.ShapeGeometry(s,14).rotateX(-Math.PI/2).scale(.92,1,-.9),0xc9953f,P.x,y+.016,P.z);put('satin',solid(.025).translate(.74,0,0),EBONY,P.x-.74,y+.05,P.z,0,0,.72);put('gold',new THREE.CylinderGeometry(.012,.012,.62,6),GOLD,P.x+.45,y+.3,P.z+.2,0,0,-.18);
  box(EBONY,P.x,y-.2,P.z+1.08,1.5,.08,.26,'satin');box(0xf8f4ea,P.x,y-.12,P.z+1.09,1.24,.025,.17,'satin');for(let i=0;i<34;i++)if(![2,6].includes(i%7))box(EBONY,P.x-.6+i*.036,y-.095,P.z+1.05,.018,.02,.1,'satin');
  box(EBONY,P.x,y+.02,P.z+.72,.8,.26,.02,'satin');for(const x of [-.19,.04])box(0xfaf5e8,P.x+x,y+.05,P.z+.735,.2,.2,.008);for(const [x,z] of [[-.62,.78],[.62,.78],[-.35,-.72]]){put('satin',new THREE.CylinderGeometry(.065,.04,.66,12),EBONY,P.x+x,F+.35,P.z+z);put('gold',new THREE.SphereGeometry(.04,10,8),GOLD,P.x+x,F+.04,P.z+z);}
  box(WINE,P.x,F+.43,P.z+1.62,.82,.09,.34);for(const x of [-.34,.34])for(const z of [-.12,.12])box(EBONY,P.x+x,F,P.z+1.62+z,.045,.43,.045,'satin');bouquet(P.x-.45,y+.12,P.z-.62,.13,mobile?6:12);}
 yield;
 // Gilt chairs around small marble tables.
 for(const [x,z] of chairs){const k=Math.sign(x);box(WINE,x,F+.4,z,.41,.065,.41);box(GOLD,x,F+.375,z,.45,.03,.45,'gold');for(const s of [-1,1]){box(GOLD,x+k*.205,F+.4,z+s*.185,.032,.56,.032,'gold');for(const a of [-1,1])put('gold',new THREE.CylinderGeometry(.018,.012,.38,8),GOLD,x+a*.19,F+.19,z+s*.19);}for(let i=-1;i<=1;i++)box(GOLD,x+k*.205,F+.46,z+i*.09,.018,.4,.018,'gold');box(GOLD,x+k*.205,F+.94,z,.036,.05,.44,'gold');box(GOLD,x+k*.205,F+.6,z,.022,.025,.37,'gold');}
 for(const t of tables.slice(1)){put('satin',new THREE.CylinderGeometry(t.w/2,t.w/2,.035,32),WHITE,t.x,F+.72,t.z);put('gold',new THREE.TorusGeometry(t.w/2,.016,6,32),GOLD,t.x,F+.72,t.z,0,Math.PI/2);put('gold',new THREE.CylinderGeometry(.03,.045,.66,12),GOLD,t.x,F+.36,t.z);put('gold',new THREE.CylinderGeometry(.06,.21,.05,20),GOLD,t.x,F+.03,t.z);put('crystal',new THREE.CylinderGeometry(.045,.03,.13,10),0xccd3da,t.x,F+.8,t.z);bouquet(t.x,F+.93,t.z,.11,mobile?8:13);}

 yield;const group=new THREE.Group(),solid=yield* assemble(parts,lamps);group.add(...solid);
 // The same room upside down below a clear polish makes the marble shine.
 {const below=new THREE.Group();below.name='Marble reflection';below.scale.y=-1;below.position.y=2*F;for(const m of solid){const r=new THREE.Mesh(m.geometry,m.material);r.userData.cameraIgnore=true;below.add(r);}group.add(below);}
 const g=new THREE.PlaneGeometry(W,D,Math.round(30*R),Math.round(24*R)).rotateX(-Math.PI/2).translate(0,F,0);shadeByLamps(g,lamps);
 const floor=new THREE.Mesh(g,lampGlow(new THREE.MeshStandardMaterial({map:marble(W,D,mobile),roughness:mobile?.38:.2,envMap:reflections(),envMapIntensity:.25,transparent:true,opacity:mobile?.88:.86}),mobile?.26:.5));floor.name='Marble floor';floor.receiveShadow=true;floor.renderOrder=-5;floor.userData.cameraIgnore=true;group.add(floor);
 const sign=plaque('MAPLE SCHOOL DANCE',3.5,.5);sign.position.set(0,F+4.02,N+.2);group.add(sign);group.add(sparkle(H,F,N,photoZ,mobile));return group;
}
// Rose petals drifting down by the arch, gold dust in the lamplight and glints on the crystal: one draw, moved on the GPU.
function sparkle(H,F,N,photoZ,mobile){
 const n=mobile?110:190,at=new Float32Array(n*3),kind=new Float32Array(n),seed=new Float32Array(n);let k=11;const rnd=()=>{k=(k*16807)%2147483647;return k/2147483647;};
 for(let i=0;i<n;i++){const t=i%5;kind[i]=t===0?2:t<3?1:0;seed[i]=rnd();if(t===0)at.set([(rnd()-.5)*4.4,F,photoZ-.9+rnd()*1.6],i*3);else if(t<3){const c=[[-3.2,2.75,-1.1,1.1],[3.2,2.75,-1.1,1.1],[0,3.5,3.4,.95]][i%3],a=rnd()*6.283,q=(.35+rnd()*.5)*c[3];at.set([c[0]+Math.cos(a)*q,c[1]+(-.05+rnd()*.75)*c[3],c[2]+Math.sin(a)*q],i*3);}else at.set([(rnd()-.5)*14,F+.6+rnd()*3.6,(rnd()-.5)*11],i*3);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('kind',new THREE.BufferAttribute(kind,1));g.setAttribute('seed',new THREE.BufferAttribute(seed,1));
 const still=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,uniforms={time:{value:3},size:{value:400}};
 const points=new THREE.Points(g,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`attribute float kind,seed;uniform float time,size;varying float vKind,vLight,vTurn;
void main(){vec3 p=position;vKind=kind;vTurn=seed*6.28;float t=time*(.7+seed*.6)+seed*40.;vLight=1.;float s=.02;
 if(kind>1.5){float f=fract(time*(.045+seed*.03)+seed);p.y+=(1.-f)*3.;p.x+=sin(t*1.1)*.16;p.z+=cos(t*.8)*.12;vTurn+=t*1.3;vLight=smoothstep(0.,.08,f)*(1.-smoothstep(.93,1.,f));s=.05;}
 else if(kind>.5){vLight=pow(max(0.,sin(t*1.9)),14.);s=.15;}
 else{p+=vec3(sin(t*.31),sin(t*.23)*.7,cos(t*.27))*.3;vLight=.25+.3*sin(t);s=.018;}
 vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(48.,s*size/max(.5,-m.z));}`,
  fragmentShader:`varying float vKind,vLight,vTurn;
void main(){vec2 q=gl_PointCoord-.5;float a;vec3 c;
 if(vKind>1.5){float k=cos(vTurn),l=sin(vTurn);q=mat2(k,-l,l,k)*q;q.x*=1.7;a=1.-smoothstep(.36,.42,length(q));c=vec3(.93,.55,.62)*(.8+q.y);}
 else if(vKind>.5){float d=length(q);a=max(0.,1.-d*5.)+.55*max(0.,1.-abs(q.x)*26.)*max(0.,1.-abs(q.y)*2.3)+.55*max(0.,1.-abs(q.y)*26.)*max(0.,1.-abs(q.x)*2.3);c=vec3(1.5,1.35,1.05);}
 else{a=max(0.,1.-length(q)*2.4);c=vec3(1.3,1.,.55);}
 a*=vLight;if(a<.01)discard;gl_FragColor=vec4(c,min(a,1.));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`}));
 const view=new THREE.Vector2();points.name='Petals and sparkles';points.frustumCulled=false;points.userData.cameraIgnore=true;
 points.onBeforeRender=(renderer,scene,camera)=>{if(!still)uniforms.time.value=performance.now()/1000%3600;uniforms.size.value=renderer.getDrawingBufferSize(view).y*.5*camera.projectionMatrix.elements[5];};return points;
}
// Out on the lawn while an invitation is open, so the right door is easy to spot.
export function decorateDoor(){
 const {parts,put,box}=kit(),g=new THREE.Group();g.name='Maple Hall door';const ball=new THREE.IcosahedronGeometry(1,2);
 box(WINE,0,.05,.1,1.5,.02,2.9);for(const s of [-1,1]){box(0xd3a455,s*.68,.052,.1,.05,.02,2.9);
  box(0x2c2330,s*1.35,0,-.85,.5,.46,.5,'satin');box(GOLD,s*1.35,.43,-.85,.54,.05,.54,'gold');put('matte',new THREE.CylinderGeometry(.035,.035,1.5,8),0x6a4a34,s*1.35,1.2,-.85);for(const [y,r] of [[.88,.34],[1.52,.27],[2.03,.19]]){put('matte',ball,LEAF,s*1.35,y,-.85,0,0,0,r);for(let i=0;i<9;i++){const a=i*2.4,v=1-2*(i+.5)/9,h=Math.sqrt(1-v*v);put(i%3?'matte':'glow',ball,i%3?ROSES[i%5]:c=>c.setRGB(2.6,1.8,.9),s*1.35+Math.cos(a)*h*r,y+v*r,-.85+Math.sin(a)*h*r,0,0,0,i%3?.055:.022);}}}
 for(const s of [-1,1])for(const z of [.35,1.5]){put('gold',new THREE.CylinderGeometry(.022,.022,.9,10),GOLD,s*.98,.45,z);put('gold',new THREE.CylinderGeometry(.13,.15,.04,18),GOLD,s*.98,.02,z);put('gold',new THREE.SphereGeometry(.045,12,8),GOLD,s*.98,.93,z);}
 for(const s of [-1,1])put('matte',new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,.84,.35),new THREE.Vector3(0,.5,.92),new THREE.Vector3(0,.84,1.5)),14,.024,7),WINE,s*.98,0,0);
 const work=assemble(parts);let step=work.next();while(!step.done)step=work.next();g.add(...step.value);const board=plaque('DANCE TODAY',1.7,.5);board.position.set(2.75,.95,-.4);g.add(board);const post=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.75,8),new THREE.MeshStandardMaterial({color:GOLD,metalness:.9,roughness:.3}));post.position.set(2.75,.36,-.42);g.add(post);return g;
}
