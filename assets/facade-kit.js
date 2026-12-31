import * as THREE from 'three';
import {plankFloor} from './ground-detail.js';
import {SURFACES,shopSurface} from './shop-surfaces.js';
import {ROOM_LAMPS,roomGlow} from './room-lamps.js';
import {createRoomGlass,roomPane,roomPanesGeometry,buildingGlass} from './room-windows.js';
// Real rooms darken where walls, floor and ceiling meet. Contact shading only reaches about a metre on screen,
// so the broad part is worked out from the room's own box. A surface is not darkened by the plane it lies on.
const ROOM_SHADE=`
uniform float roomGlow;varying vec3 vRoomAt;varying vec3 vRoomFacing;
float roomCorners(vec3 lo,vec3 hi){if(any(lessThan(vRoomAt,lo-.12))||any(greaterThan(vRoomAt,hi+.12)))return 1.;
 vec3 w=1.-abs(vRoomFacing),a=1.-.46*w*exp(-max(vRoomAt-lo,0.)/.42),b=1.-.4*w*exp(-max(hi-vRoomAt,0.)/.42);return a.x*a.y*a.z*b.x*b.y*b.z;}
`;
const glslBox=b=>b.map(p=>'vec3('+p.map(v=>v.toFixed(2)).join(',')+')').join(',');
// Collects flat-coloured pieces straight into arrays; thousands of small meshes would be slow to merge.
export function pile(){
 const position=[],normal=[],uv=[],color=[],shade=new THREE.Color();
 const FACES=[[0,1,1],[0,1,-1],[1,2,1],[1,2,-1],[2,0,1],[2,0,-1]];
 return {position,
  box(x,y,z,w,h,d,colour,low,high){shade.set(colour);const c=[x,y,z],e=[w/2,h/2,d/2];
   for(const [a,b,s] of FACES){const n=3-a-b,put=(i,j)=>{const p=[0,0,0];p[a]=c[a]+i*e[a];p[b]=c[b]+j*e[b];p[n]=c[n]+s*e[n];position.push(...p);normal.push(n===0?s:0,n===1?s:0,n===2?s:0);uv.push((i+1)/2,(j+1)/2);const k=low+(high-low)*(p[1]-y+h/2)/h;color.push(shade.r*k,shade.g*k,shade.b*k);};
    if(s>0){put(-1,-1);put(1,-1);put(1,1);put(-1,-1);put(1,1);put(-1,1);}else{put(-1,-1);put(1,1);put(1,-1);put(-1,-1);put(-1,1);put(1,1);}}},
  add(g){const m=g.index?g.toNonIndexed():g,n=m.attributes.position.count;for(const [k,list] of [['position',position],['normal',normal],['uv',uv],['color',color]])for(let i=0;i<m.attributes[k].array.length;i++)list.push(m.attributes[k].array[i]);return n;},
  geometry(){const g=new THREE.BufferGeometry();for(const [k,list,size] of [['position',position,3],['normal',normal,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(list,size));return g;}};
}

// The spans of [from,to] left over once the openings that cross height `y` are taken out.
export function solidSpans(from,to,openings,y){
 let spans=[[from,to]];
 for(const o of openings){if(y<=o.y||y>=o.y+o.h)continue;const a=o.u-o.w/2,b=o.u+o.w/2;spans=spans.flatMap(([l,r])=>[[l,Math.min(r,a)],[Math.max(l,b),r]].filter(([l,r])=>r-l>.001));}
 return spans;
}
// Drawing tools for buildings with walls along x or z. Pieces that share a material merge by `chunk`.
export function createFacadeKit({visualKit,name='Facade',lite=false}){
 const parts=new Map(),panes=[],extras=[],shade=new THREE.Color();let seed=1,chunk='',glassStyle=buildingGlass(1);
 const plain=(label,roughness,metalness=0)=>new THREE.MeshStandardMaterial({name:label,color:0xffffff,roughness,metalness,vertexColors:true});
 const materials={paint:plain('Painted timber',.5),metal:plain('Metalwork',.5,.5),cloth:plain('Awning canvas',.92),plaster:plain('Plaster',.9),leaf:plain('Window box planting',.85),inside:Object.assign(plain('Lamplit interior',.85),{envMapIntensity:.4}),
  blue:new THREE.MeshStandardMaterial({name:'Police lamps',color:0x4f83d8,emissive:0x2f6fe0,emissiveIntensity:.25,roughness:.25}),
  lamp:new THREE.MeshStandardMaterial({name:'Building lamps',color:0xfff0cc,emissive:0xffc278,emissiveIntensity:.05,roughness:.4})};
 Object.assign(materials,{satin:Object.assign(plain('Lamplit varnish and glaze',.38),{envMapIntensity:.45}),steel:Object.assign(plain('Lamplit polished metal',.28,.85),{envMapIntensity:.9}),glass:new THREE.MeshStandardMaterial({name:'Display glass',color:0xe6f2ee,transparent:true,opacity:.13,roughness:.05,depthWrite:false,side:THREE.DoubleSide,vertexColors:true}),
  crust:Object.assign(plain('Bread crust',.75),{envMapIntensity:.35}),timber:Object.assign(plain('Lamplit timber',.5),{envMapIntensity:.4}),marble:Object.assign(plain('Lamplit marble',.2),{envMapIntensity:.6}),tile:Object.assign(plain('Lamplit wall tile',.2),{envMapIntensity:.5}),fabric:Object.assign(plain('Lamplit upholstery',.94),{envMapIntensity:.3}),rug:Object.assign(plain('Lamplit rug',.97),{envMapIntensity:.25}),brushed:Object.assign(plain('Lamplit painting',.6),{envMapIntensity:.35}),plastered:Object.assign(plain('Lamplit plaster',.88),{envMapIntensity:.4}),
  floor:Object.assign(plain('Lamplit floorboards',.52),{envMapIntensity:.4}),shade:new THREE.MeshStandardMaterial({name:'Lit lampshade',color:0xe6cf9f,emissive:0xffb866,emissiveIntensity:.5,roughness:.9,side:THREE.DoubleSide}),bulb:new THREE.MeshStandardMaterial({name:'Lit bulbs',color:0xfff0d8,emissive:0xffcf8f,emissiveIntensity:2.6,roughness:.4})});
 // Rooms glow a little from their own lamps, tinted by each surface's colour, so they read warm from the street.
 // The captured light only knows the sky and street, so glossy things indoors reflect a dimmer, lamp-coloured version.
 for(const [m,shine] of [[materials.inside,0],[materials.satin,.4],[materials.floor,.35],[materials.crust,.3],[materials.timber,.35],[materials.marble,.5],[materials.tile,.45],[materials.fabric,0],[materials.rug,0],[materials.brushed,.3],[materials.plastered,0],[materials.steel,.8]]){m.onBeforeCompile=shader=>{shader.uniforms.roomGlow=roomGlow;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRoomAt;varying vec3 vRoomFacing;').replace('#include <begin_vertex>','#include <begin_vertex>\n vRoomAt=position;vRoomFacing=normal;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>'+ROOM_SHADE).replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*='+Object.values(ROOM_LAMPS).map(r=>'roomCorners('+glslBox(r.box)+')').join('*')+';');
  if(shine)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>','#include <lights_fragment_maps>\n#if defined(RE_IndirectSpecular)\n radiance=mix(radiance,dot(radiance,vec3(.3333))*vec3(1.16,1.,.78),.85)*'+shine.toFixed(2)+';\n#endif');shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.19,.163,.12)*roomGlow;');};m.customProgramCacheKey=()=>'lamplit-room'+shine;}
 {const lit=materials.floor.onBeforeCompile;materials.floor.onBeforeCompile=shader=>{lit(shader);plankFloor(shader);};materials.floor.customProgramCacheKey=()=>'lamplit-planks';}
 for(const kind of Object.keys(SURFACES)){const m=materials[kind],lit=m.onBeforeCompile;if(lite)m.defines={...m.defines,SHOP_LITE:''};m.onBeforeCompile=shader=>{lit(shader);shopSurface(shader,kind);};m.customProgramCacheKey=()=>'lamplit-'+kind;}
 // Lap siding: every board darkens towards the lip above it, and leans out a little at its foot. The pattern
 // fades to its average before boards get as small as a pixel, so distant walls don't shimmer.
 materials.boards=plain('Lap siding',.62);materials.boards.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vCourse;').replace('#include <begin_vertex>','#include <begin_vertex>\n vCourse=(position.y-3.24)/.18;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCourse;')
   .replace('#include <color_fragment>','#include <color_fragment>\n float lapFade=1.-smoothstep(.12,.4,fwidth(vCourse)),lapUp=fract(vCourse);\n diffuseColor.rgb*=mix(.87,(1.-.2*lapUp)*mix(.62,1.,1.-smoothstep(.9,.97,lapUp)),lapFade);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n normal=normalize(normal-(viewMatrix*vec4(0.,.09*lapFade,0.,0.)).xyz);');};
 materials.boards.customProgramCacheKey=()=>'lap-siding';
 // Board and batten: upright strips every .42 m, faded the same way.
 materials.battens=plain('Board and batten',.6);materials.battens.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vStrip;').replace('#include <begin_vertex>','#include <begin_vertex>\n vStrip=(abs(normal.x)>.5?position.z:position.x)/.42;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vStrip;')
   .replace('#include <color_fragment>','#include <color_fragment>\n float stripWide=fwidth(vStrip),stripFade=1.-smoothstep(.04,.14,stripWide),stripEdge=abs(abs(fract(vStrip)-.5)-.09);\n diffuseColor.rgb*=mix(.96,(abs(fract(vStrip)-.5)<.09?1.04:.96)*(1.-.4*(1.-smoothstep(.0,.022+stripWide,stripEdge))),stripFade);');};
 materials.battens.customProgramCacheKey=()=>'board-and-batten';
 materials.cloth.side=THREE.DoubleSide;visualKit.atmosphere.registerGlow(materials.lamp,{day:.05,night:5,color:0xffc278});visualKit.atmosphere.registerGlow(materials.blue,{day:.25,night:3.5,color:0x3f7ff0});
 for(const kind of ['brick','stucco','stone','roof','concrete'])Object.defineProperty(materials,kind,{enumerable:true,get:()=>visualKit.pbr.surface(kind,0xffffff,{weathered:true})});
 // Brushed paint: the relief and uneven sheen of the scanned painted wall, at a finer scale.
 for(const name of ['paint','boards','battens'])visualKit.pbr.adopt?.(materials[name],'stucco',{tile:.9,relief:1.4,roughness:.85});
 const pieces=(material,shadow=true)=>{const m=materials[material],key=chunk+':'+m.uuid+':'+shadow;if(!parts.has(key))parts.set(key,{material:m,shadow,pile:pile()});return parts.get(key).pile;};
 // y is the foot of the box; colour runs from `low` at the foot to `high` at the top.
 function box(material,colour,x,y,z,w,h,d,low=1,high=1,shadow=true){if(w>.001&&h>.001&&d>.001)pieces(material,shadow).box(x,y+h/2,z,w,h,d,colour,low,high);}
 function shape(material,colour,geometry,low=1,shadow=true){const p=geometry.attributes.position,c=new Float32Array(p.count*3);geometry.computeBoundingBox();const {min,max}=geometry.boundingBox;shade.set(colour);for(let i=0;i<p.count;i++){const k=low+(1-low)*(max.y>min.y?(p.getY(i)-min.y)/(max.y-min.y):1);c.set([shade.r*k,shade.g*k,shade.b*k],i*3);}geometry.setAttribute('color',new THREE.BufferAttribute(c,3));pieces(material,shadow).add(geometry);geometry.dispose();}
 // A wall seen from outside: u runs left to right, `out` points away from the building.
 function face(cx,cz,[nx,nz]){
  const tx=nz,tz=-nx,at=(u,out)=>[cx+tx*u+nx*out,cz+tz*u+nz*out];
  const f={n:[nx,nz],at,
   box(material,colour,u,y,out,w,h,d,low=1,high=1,shadow=true){const [x,z]=at(u,out);box(material,colour,x,y,z,nz?w:d,h,nz?d:w,low,high,shadow);},
   pane(u,y,out,w,h,o){const [x,z]=at(u,out);panes.push(roomPane({centre:[x,y,z],normal:[nx,nz],width:w,height:h,seed:seed++,x:u,glass:glassStyle,...o}));},
   mesh(geometry,material,u,y,out,label){const [x,z]=at(u,out),m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.y=Math.atan2(nx,nz);m.name=label;m.receiveShadow=true;extras.push(m);return m;},
   // Masonry between two heights with real openings; `foot` darkens the base. Cladding on a wall that
   // already casts a shadow can pass shadow:false and skip being drawn into the shadow maps.
   wall(material,colour,from,to,y0,y1,openings=[],{out=-.13,thick=.26,foot=1,shadow=true}={}){const cuts=[...new Set([y0,y1,...openings.flatMap(o=>[o.y,o.y+o.h])])].filter(y=>y>=y0&&y<=y1).sort((a,b)=>a-b);
    for(let i=0;i<cuts.length-1;i++)for(const [l,r] of solidSpans(from,to,openings,(cuts[i]+cuts[i+1])/2))f.box(material,colour,(l+r)/2,cuts[i],out,r-l,cuts[i+1]-cuts[i],thick,i?1:foot,1,shadow);},
   // Sash, sill and lintel for one opening, with a room behind the glass.
   window({u,y,w,h},{trim,frame=trim,deep=.17,bars=2,rail=true,stone='stone',...room}){f.pane(u,y,-deep-.03,w,h,room);
    for(const e of [-1,1])f.box('paint',frame,u+e*(w/2-.04),y,-deep,.08,h,.08,1,1,false);for(const k of [0,1])f.box('paint',frame,u,y+k*(h-.08),-deep,w,.08,.08,1,1,false);
    for(let k=1;k<bars;k++)f.box('paint',frame,u-w/2+k*w/bars,y,-deep,.05,h,.07,1,1,false);if(rail)f.box('paint',frame,u,y+h*.5-.03,-deep+.005,w,.06,.09,1,1,false);
    f.box(stone,trim,u,y-.14,.03,w+.32,.14,.24,.82,1);f.box(stone,trim,u,y+h,.0,w+.3,.26,.16,.95,1);},
   awning(from,to,top,bottom,reach,[a,b]){const n=Math.max(2,Math.round((to-from)/.42)),s=(to-from)/n;for(let k=0;k<n;k++){const l=from+k*s,r=l+s,P=(u,y,o)=>{const [x,z]=at(u,o);return [x,y,z];},A=P(l,top,.04),B=P(r,top,.04),C=P(r,bottom,reach),D=P(l,bottom,reach),E=P(r,bottom-.2,reach),F=P(l,bottom-.2,reach),g=new THREE.BufferGeometry();
     g.setAttribute('position',new THREE.Float32BufferAttribute([D,C,B,D,B,A,F,E,C,F,C,D].flat(),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(24),2));g.computeVertexNormals();shape('cloth',k%2?b:a,g,.9);}},
   lantern(u,y){f.box('metal',0x25302f,u,y+.44,.12,.1,.05,.26,1,1,false);f.box('metal',0x25302f,u,y+.36,.2,.26,.08,.26,1,1,false);f.box('lamp',0xffffff,u,y+.03,.2,.17,.33,.17,1,1,false);f.box('metal',0x25302f,u,y-.03,.2,.22,.06,.22,1,1,false);},
   gooseneck(u,y){f.box('metal',0x25302f,u,y,.2,.04,.04,.5,1,1,false);f.box('metal',0x25302f,u,y-.13,.45,.3,.14,.3,1,1,false);f.box('lamp',0xffffff,u,y-.15,.45,.18,.03,.18,1,1,false);},
   cornice(from,to,y,trim,dentil=.55){const w=to-from,u=(from+to)/2;f.box('stone',trim,u,y,.08,w+.16,.14,.32,.85,1);f.box('stone',trim,u,y+.14,-.06,w,.14,.16,.8,.8);const n=Math.floor(w/dentil);for(let k=0;k<n;k++)f.box('stone',trim,from+(k+.5)*w/n,y+.14,.1,.2,.14,.24,.8,.95,false);f.box('stone',trim,u,y+.28,.13,w+.26,.18,.46,.9,1);},
   planter(u,y,w){f.box('paint',0x3c3228,u,y,.17,w,.24,.26,.8,1);let n=seed*13;const r=()=>{n=(n*16807+11)%2147483647;return n/2147483647;};for(let k=0;k<w*15;k++){const [x,z]=at(u+(r()-.5)*(w-.16),.17+(r()-.5)*.16),bloom=k%2===0,g=new THREE.IcosahedronGeometry(bloom?.034+r()*.012:.05+r()*.035,1);g.setAttribute('normal',g.attributes.position.clone());{const m=g.attributes.normal;for(let i=0;i<m.count;i++){const v=new THREE.Vector3().fromBufferAttribute(m,i).normalize();m.setXYZ(i,v.x,v.y,v.z);}}g.translate(x,y+.24+r()*.09+(bloom?.08:0),z);shape('leaf',bloom?[0xc4506a,0xe3b64a,0xe6dfd2][Math.floor(r()*3)]:[0x56823f,0x65934a,0x466f36][k%3],g,.6,false);}},
  };return f;
 }
 // Mounted lettering: one row of a shared sheet per line, drawn without a backing board.
 function lettering(document,rows){
  const W=2048,R=160,c=document.createElement('canvas');c.width=W;c.height=R*rows.length;const q=c.getContext('2d');q.textAlign='center';q.textBaseline='middle';
  rows.forEach(({text,colour,weight=700},i)=>{q.font=`${weight} 118px Georgia, serif`;const y=i*R+R/2+4;q.fillStyle='rgba(0,0,0,.45)';q.fillText(text,W/2+4,y+6,W-40);q.fillStyle=colour;q.fillText(text,W/2,y,W-40);});
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;const material=new THREE.MeshStandardMaterial({name:'Mounted letters',map,transparent:true,depthWrite:false,roughness:.45,metalness:.25});
  // `height` is the full row; capitals fill a little over half of it.
  return (f,row,u,y,out,height)=>{const width=height*W/R,g=new THREE.PlaneGeometry(width,height),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-(row+1-uv.getY(i))/rows.length);return f.mesh(g,material,u,y,out,'Name: '+rows[row].text);};
 }
 function finish(){
  const group=new THREE.Group();group.name=name;group.userData.cameraIgnore=true;
  for(const {material,shadow,pile:p} of parts.values()){const m=new THREE.Mesh(p.geometry(),material);m.castShadow=shadow;m.receiveShadow=true;m.name=name+': '+material.name;group.add(m);}
  const glass=createRoomGlass();glass.material.shadowSide=THREE.DoubleSide;if(panes.length){const m=new THREE.Mesh(roomPanesGeometry(panes),glass.material);m.name=name+': windows';m.castShadow=m.receiveShadow=true;group.add(m);}
  if(extras.length)group.add(...extras);return {group,panes,setNight:glass.setNight};
 }
 return {box,shape,face,lettering,finish,materials,// `id` names the building when a chunk holds several; it picks that building's glass.
  start(key,id=key){chunk=key;let n=0;for(const c of String(id))n=(n*31+c.charCodeAt(0))%9973;glassStyle=buildingGlass(n);}};
}

// Several finished sets treated as one, so they switch and light up together.
export function joinExteriors(...sets){const group=new THREE.Group();group.name='New look places';group.userData.cameraIgnore=true;group.add(...sets.map(s=>s.group));return {group,sets,panes:sets.flatMap(s=>s.panes),setNight:v=>sets.forEach(s=>s.setNight(v))};}
