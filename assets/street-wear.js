import * as THREE from 'three';
import {worldDrivable} from './world-rules.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Flat road wear drawn as one mesh: cracks, patches, oil, scuffed paint, gutter
// grime and fallen leaves. Purely visual and just above the painted lines.
const CELL=4,CRACK=[0,1,2],PATCH=3,OIL=[4,5],SCUFF=[6,7],GRIME=8,LEAVES=[9,10];
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function wearAtlas(document){
 const S=256,c=document.createElement('canvas');c.width=c.height=S*CELL;const q=c.getContext('2d'),r=seeded(91);
 const cell=(i,draw)=>{q.save();q.translate(i%CELL*S,Math.floor(i/CELL)*S);q.beginPath();q.rect(2,2,S-4,S-4);q.clip();draw();q.restore();};
 for(const i of CRACK)cell(i,()=>{const line=(x,y,a,w,n)=>{q.lineWidth=w;q.beginPath();q.moveTo(x,y);for(let k=0;k<n;k++){a+=(r()-.5)*1.1;x+=Math.cos(a)*11;y+=Math.sin(a)*11;q.lineTo(x,y);if(w>1.4&&r()<.22)forks.push([x,y,a+(r()<.5?-1:1)*(.6+r()*.6),w*.55,4+r()*7|0]);}q.stroke();},forks=[];q.strokeStyle='rgba(14,14,15,.82)';q.lineCap='round';line(8,S*(.3+r()*.4),0,2.8,24);while(forks.length)line(...forks.pop());});
 cell(PATCH,()=>{const edge=()=>{q.beginPath();q.moveTo(14,20);for(const [x,y,X,Y] of [[14,20,S-14,20],[S-14,20,S-14,S-20],[S-14,S-20,14,S-20],[14,S-20,14,20]])for(let k=1;k<=12;k++)q.lineTo(x+(X-x)*k/12+(r()-.5)*5,y+(Y-y)*k/12+(r()-.5)*5);q.closePath();};q.fillStyle='rgba(30,32,36,.38)';edge();q.fill();q.strokeStyle='rgba(16,16,18,.5)';q.lineWidth=3;edge();q.stroke();for(let k=0;k<900;k++){q.fillStyle=r()<.5?'rgba(70,70,70,.16)':'rgba(0,0,0,.16)';q.fillRect(14+r()*(S-30),20+r()*(S-42),2,2);}});
 for(const i of OIL)cell(i,()=>{for(let k=0;k<70;k++){const near=k<34?.34:.86,x=S/2+(r()+r()-1)*S*.5*near,y=S/2+(r()+r()-1)*S*.5*near,R=(k<34?7:2.5)+r()*(k<34?17:5);q.fillStyle=`rgba(12,12,14,${.07+r()*.11})`;q.beginPath();q.ellipse(x,y,R,R*(.45+r()*.5),r()*6.28,0,7);q.fill();}});
 for(const i of SCUFF)cell(i,()=>{for(let k=0;k<620;k++){const x=S/2+(r()+r()-1)*S*.46,y=S/2+(r()+r()-1)*S*.46,l=r()*r()*7;q.fillStyle=`rgba(38,42,47,${.2+r()*.5})`;q.beginPath();q.ellipse(x,y,.6+l,.6+l*(.3+r()*.6),r()*6.28,0,7);q.fill();}});
 cell(GRIME,()=>{const g=q.createLinearGradient(0,0,0,S);g.addColorStop(0,'rgba(20,17,13,.0)');g.addColorStop(.75,'rgba(20,17,13,.34)');g.addColorStop(1,'rgba(16,13,10,.62)');q.fillStyle=g;q.fillRect(0,0,S,S);for(let k=0;k<420;k++){const y=S*(1-r()*r());q.fillStyle=`rgba(${48+r()*50|0},${40+r()*34|0},24,${.25+r()*.4})`;q.fillRect(r()*S,y,1+r()*3,1+r()*2);}});
 for(const i of LEAVES)cell(i,()=>{for(let k=0;k<46;k++){const l=6+r()*7;q.save();q.translate(S/2+(r()+r()-1)*S*.45,S/2+(r()+r()-1)*S*.45);q.rotate(r()*6.28);q.fillStyle=['#8a6a2e','#a3813a','#6f6a30','#7b4f27'][k%4];q.beginPath();q.moveTo(-l,0);q.quadraticCurveTo(0,-l*.6,l,0);q.quadraticCurveTo(0,l*.6,-l,0);q.fill();q.restore();}});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
export const WEAR_AREA=Object.freeze({minX:-150,maxX:150,minZ:-135,maxZ:135});
// Marks stay on real roads and driving lanes: clear of kerbs, and gutters clear of junctions.
export function planWear({streets,trees=[],area=WEAR_AREA,seed=17}){
 const r=seeded(seed),marks=[],pick=a=>a[Math.floor(r()*a.length)],junction=v=>streets.some(s=>Math.abs(s-v)<10.5);
 const add=(cell,x,z,w,d,turn,y=.0845)=>{if(x>=area.minX&&x<=area.maxX&&z>=area.minZ&&z<=area.maxZ&&(y>.2||worldDrivable(x,z)))marks.push({cell,x,z,w,d,turn,y});};
 for(const s of streets)for(const along of ['x','z']){const [lo,hi]=along==='x'?[area.minX,area.maxX]:[area.minZ,area.maxZ],at=(p,o)=>along==='x'?[p,s+o]:[s+o,p];
  if(along==='x'?(s<area.minZ||s>area.maxZ):(s<area.minX||s>area.maxX))continue;
  for(let p=lo;p<hi;p+=7){const n=r(),o=(r()-.5)*10;if(n<.45)add(pick(CRACK),...at(p+r()*6,o),3+r()*3,2+r()*2,r()*6.28);if(n>.86&&!junction(p-4)&&!junction(p+4))add(PATCH,...at(p,(r()<.5?-1:1)*1.95),1.5+r()*1.3,1.1+r()*.7,along==='x'?0:Math.PI/2);if(r()<.3)add(pick(OIL),...at(p+r()*5,(r()<.5?-1:1)*(2.4+r()*1.6)),1.3+r(),1.3+r(),r()*6.28);
   if(!junction(p))for(const side of [-1,1])add(GRIME,...at(p+3.5,side*6.95),7.05,.95,along==='x'?(side>0?0:Math.PI):(side>0?Math.PI/2:-Math.PI/2));}
  for(const c of streets)for(const side of [-1,1])for(let k=0;k<5;k++)if(r()<.75)add(pick(SCUFF),...at(c+side*8.35+(r()-.5)*2.4,-6+k*3+(r()-.5)*2),1.8+r()*1.8,1.6+r()*1.6,r()*6.28,.0855);
 }
 for(const t of trees)for(const s of streets)for(const [dx,dz] of [[s-9-t.x,0],[0,s-9-t.z]])if(Math.abs(dx+dz)>0&&Math.abs(dx+dz)<3.2)add(pick(LEAVES),t.x+dx,t.z+dz,2.4,2.4,r()*6.28,.2145);
 return marks;
}
export function createStreetWear({scene,streets,trees,area,document=globalThis.document}){
 const marks=planWear({streets,trees,area}),parts=marks.map(m=>{const g=new THREE.PlaneGeometry(m.w,m.d),uv=g.attributes.uv,cx=m.cell%CELL,cy=Math.floor(m.cell/CELL);for(let i=0;i<uv.count;i++)uv.setXY(i,(cx+.012+uv.getX(i)*.976)/CELL,1-(cy+1-.012-uv.getY(i)*.976)/CELL);g.rotateX(-Math.PI/2);g.rotateY(m.turn);g.translate(m.x,m.y,m.z);return g;});
 const mesh=new THREE.Mesh(mergeGeometries(parts,false),new THREE.MeshStandardMaterial({name:'Street wear',map:wearAtlas(document),transparent:true,depthWrite:false,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));parts.forEach(g=>g.dispose());
 mesh.name='New look street wear';mesh.receiveShadow=true;mesh.renderOrder=1;mesh.userData.cameraIgnore=true;mesh.userData.grassIgnore=true;scene.add(mesh);return {mesh,marks};
}
// Wooded slopes with bare rock on the steep faces, in place of per-point colours.
export function hillMaterial(){
 const m=new THREE.MeshStandardMaterial({name:'New look hills',color:0xffffff,roughness:1});m.customProgramCacheKey=()=>'new-look-hills-v1';
 m.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vHill;varying vec3 vHillUp;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvHill=(modelMatrix*vec4(transformed,1.0)).xyz;vHillUp=normalize(mat3(modelMatrix)*objectNormal);');
  shader.fragmentShader=`varying vec3 vHill;varying vec3 vHillUp;
float hillHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hillNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hillHash(i),hillHash(i+vec2(1,0)),f.x),mix(hillHash(i+vec2(0,1)),hillHash(i+vec2(1,1)),f.x),f.y);}
`+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
{vec2 p=vHill.xz+vHill.y*.6;float broad=hillNoise(p*.011),mid=hillNoise(p*.045),trees=hillNoise(p*.21)*.6+hillNoise(p*.47)*.4;
vec3 wood=mix(vec3(.035,.060,.028),vec3(.085,.115,.045),trees*.75+mid*.25);wood=mix(wood,vec3(.135,.135,.062),smoothstep(.62,.85,broad)*.6);
float rock=smoothstep(.80,.62,normalize(vHillUp).y+(mid-.5)*.22)*smoothstep(18.0,48.0,vHill.y+broad*18.0);
diffuseColor.rgb=mix(wood,mix(vec3(.20,.19,.17),vec3(.31,.29,.26),mid),rock*.85);}`);};return m;
}
