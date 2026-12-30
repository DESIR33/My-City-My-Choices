import * as THREE from 'three';
import {display} from './boutique.js';

// Longitudinal sections of a shoe last. The heel rises independently of
// the toe box and leaves an open arch between the sole and the heel block.
export function shoeLast(item,shelf=false){
 const parts=display(item.name),boot=item.heel==='boot',lift=boot?.043:item.heel==='pump'?.052:.038;
 const rows=[[-.056,0,lift,.055],[-.047,.031,lift,.062],[-.028,.042,lift,.066],
  [.006,.045,lift,.061],[.04,.043,lift*.65,.052],[.072,.048,.004,.052],
  [.098,.051,0,.054],[.125,.047,0,.047],[.144,.032,.004,.037],[.153,0,.012,.022]];
 function shell(sole){
  const pos=[],ix=[],n=shelf?8:20;
  for(const [j,[z,w,y,h]] of rows.entries())for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,u=(1-Math.cos(a))*.5;
   pos.push(Math.sin(a)*w*(sole?1.04:1),y+(sole?.012*u:.008+h*Math.pow(u,1.46)),z);
   const k=j*n+i,l=j*n+(i+1)%n;
   if(j)ix.push(k-n,l-n,k,k,l-n,l);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g;
 }
 const sole=boot?0x20191b:0x67392d;
 parts.add(shell(true),sole,0,0,0);parts.add(shell(false),item.color,0,0,0);
 const width=boot?.032:.017;
 parts.add(new THREE.CylinderGeometry(.035,width,lift,shelf?7:12).scale(1,1,.85),item.color,0,lift/2,-.025);
 parts.add(new THREE.CylinderGeometry(width,width,.006,shelf?7:12).scale(1,1,.85),sole,0,.003,-.025);
 // The ankle overlaps the cut edge of the skinned leg in every pose.
 const ankle=new THREE.LatheGeometry((boot?
  [[.038,.062],[.047,.088],[.049,.124],[.06,.151],[.061,.176],[.051,.176],[.044,.153]]:
  [[.035,.061],[.044,.092],[.046,.104],[.044,.119],[.032,.143],[.021,.156]])
  .map(v=>new THREE.Vector2(...v)),shelf?10:28).scale(1,1,1.08);
 if(boot||!shelf)parts.add(ankle,boot?item.color:0x363041,0,0,0);
 if(boot){
  parts.rod(0x57454a,0,.149,0,.063,.013);
  parts.box(0xd5ab65,0,.149,.063,.034,.016,.005);
 }else if(item.heel==='strap'){
  parts.add(new THREE.CylinderGeometry(.048,.049,.014,shelf?10:28).scale(1,1,1.08),item.color,0,.103,0);
  parts.box(0xe6bc73,0,.104,.053,.027,.014,.006);
 }else{
  for(const s of [-1,1])parts.add(new THREE.SphereGeometry(.014,shelf?6:10,shelf?4:6).scale(1.5,.5,1),0xd7b57e,.014*s,.063,.098);
  parts.rod(0xfff7e1,0,.068,.098,.008,.01);
 }
 const mesh=parts.finish();mesh.material.roughness=boot?.48:.36;
 return mesh;
}

// Reuse skinning and UVs for the rest of the body. Cutting the original
// sneaker triangles also removes their silhouette in depth and shadow passes.
function withoutSneakers(geometry){
 const result=new THREE.BufferGeometry(),ix=geometry.index.array,kept=[];
 for(const [name,a] of Object.entries(geometry.attributes))result.setAttribute(name,a);
 for(let i=0;i<ix.length;i+=3){
  const p=geometry.attributes.position;
  if(Math.min(p.getZ(ix[i]),p.getZ(ix[i+1]),p.getZ(ix[i+2]))>-.87)kept.push(ix[i],ix[i+1],ix[i+2]);
 }
 result.setIndex(kept);return result;
}

// Pattern coordinates follow the cut panels as they move. A repeat spans
// an integral number of motifs around the seam at the back of the garment.
const fabric=/* glsl */`
 vec2 panel=vDress;
 float vertical=panel.y;
 vec2 cell=panel*vec2(20.,6.);
 cell.x+=.5*mod(floor(cell.y),2.);
 vec2 point=fract(cell)-.5;
 float petal=atan(point.y,point.x);
 float radius=length(point);
 float edge=max(.008,fwidth(radius));
 float detail=1.-smoothstep(.14,.46,edge);
 float ink=0.;
 if(cut==1||cut==2){
  float size=cut==1?.195+.085*cos(5.*petal):.073/cos(1.32-abs(mod(petal+.62832,1.25664)-.62832));
  ink=(1.-smoothstep(size-edge,size+edge,radius))*detail*step(.126,vertical)*step(vertical,.913);
 }else if(cut==3){
  vec2 plaid=abs(fract(panel*vec2(14.,5.))-.5);
  diffuseColor.rgb*=1.-.35*step(.29,plaid.x)-.28*step(.29,plaid.y);
  ink=.82*(1.-smoothstep(.012,.045,min(plaid.x,plaid.y)));
 }else if(cut==4){
  ink=.77*(1.-smoothstep(.008,.018,abs(fract(vertical*3.)-.81)));
 }
 float piping=min(abs(vertical-.931),abs(vertical-.967));
 ink=max(ink,1.-smoothstep(.004,.009,piping));
 if(vertical<.098)ink=vertical<.012||vertical>.086?1.:.25;
 diffuseColor.rgb=mix(diffuseColor.rgb,edging,ink);
 if(cut==1&&radius<.062&&ink>.5)diffuseColor.rgb=vec3(.94,.52,.084);
 float thread=panel.x*274.+panel.y*99.;
 diffuseColor.rgb*=1.+.064*cos(6.283185*thread)*(1.-smoothstep(.2,.55,fwidth(thread)));
`;

const N=96,rows=28;
const V=()=>new THREE.Vector3();
export function drapedSkirt(){
 const g=new THREE.PlaneGeometry(1,1,N,rows),position=g.attributes.position;
 const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.77});
 const cut={value:0},edging={value:new THREE.Color()};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{cut,edging});
  shader.vertexShader='varying vec2 vDress;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDress=vec2(uv.x,1.-uv.y);');
  shader.fragmentShader='varying vec2 vDress; uniform vec3 edging; uniform int cut;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+fabric);
 };
 material.customProgramCacheKey=()=>'woven-skirt';
 const mesh=new THREE.Mesh(g,material);
 mesh.name='Fitted skirt';mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
 position.setUsage(THREE.DynamicDrawUsage);
 const centre=V(),up=V(),right=V(),front=V(),stride=V(),axis=V(),p=V();
 let item;
 function select(next){
  mesh.visible=!!next;item=next;
  if(!next)return;
  material.color.setHex(next.color);edging.value.setHex(next.trim);
  material.roughness=next.cut==='satin'?.36:.78;
  cut.value=({flower:1,star:2,check:3,tier:4})[next.cut]??0;
 }
 // The waist follows the spine. Below the hips the panel follows the
 // average thigh direction, expanding along the stride as the knees part.
 function pose(hip,spine,left,rightKnee,phase=0,speed=0){
  if(!item)return;
  up.subVectors(spine,hip).normalize();
  axis.addVectors(left,rightKnee).multiplyScalar(.5).sub(hip).normalize();
  stride.subVectors(left,rightKnee);
  const spread=Math.abs(stride.z),pleated=item.cut==='pleat'||item.cut==='check';
  for(let j=0;j<=rows;j++){
   const t=j/rows,fall=t*item.length-.102,below=Math.max(0,fall);
   centre.copy(hip).addScaledVector(up,Math.max(-fall,0)).addScaledVector(axis,below);
   const blend=THREE.MathUtils.smoothstep(t,.11,.73);
   const normal=p.copy(up).lerp(front.copy(axis).negate(),blend*.78).normalize();
   right.set(1,0,0).addScaledVector(normal,-normal.x).normalize();
   front.crossVectors(right,normal).normalize();
   const width=.134+.081*t+.03*t*t+Math.max(0,Math.abs(stride.x)-.143)*.5*blend;
   const depth=.099+.084*t+spread*.56*blend;
   const tier=item.cut==='tier'?.019*Math.pow(1-((t*3+.17)%1),3):0;
   for(let i=0;i<=N;i++){
    const a=2*Math.PI*(i/N-.5),s=Math.sin(a),c=Math.cos(a);
    const wave=Math.sin((pleated?16:11)*a+t*(.26+.49*speed*Math.sin(phase)));
    const gathers=(.004+t*(pleated?.021:.014))*(pleated?Math.asin(wave):wave);
    const seam=j===0?-.018:j===1||j===2?.002:0;
    const extra=seam+tier+gathers*THREE.MathUtils.smoothstep(t,.07,.19);
    const sway=t*t*(.005+speed*.027)*Math.sin(phase*.5+.7*t);
    const lift=t*t*(.005*wave+.015*speed*Math.cos(a+phase));
    p.copy(centre).addScaledVector(right,s*(width+extra)+sway).addScaledVector(front,c*(depth+extra)).addScaledVector(up,lift);
    position.setXYZ(j*(N+1)+i,p.x,p.y,p.z);
   }
  }
  position.needsUpdate=true;g.computeVertexNormals();
 }
 return {mesh,select,pose};
}

export function makeDressLayers(actor,data,body,rememberAnchor){
 const skirt=drapedSkirt(),full=body.geometry,feet=[],cache=new Map();
 const bone=name=>data.source.getObjectByName('Bip02_'+name);
 const joints=['Pelvis','Spine','L_Calf','R_Calf'].map(bone),points=joints.map(V);
 const inverse=new THREE.Matrix4();
 let cropped;
 data.detailRoot.add(skirt.mesh);
 for(const {bone,soleDepth} of data.contacts){
  const foot=new THREE.Group();data.detailRoot.add(foot);
  data.anchors.push(rememberAnchor(actor,bone,foot));feet.push({foot,soleDepth});
 }
 function update(){
  if(!skirt.mesh.visible)return;
  inverse.copy(actor.matrixWorld).invert();
  for(let i=0;i<joints.length;i++)points[i].setFromMatrixPosition(joints[i].matrixWorld).applyMatrix4(inverse);
  const motion=data.uniforms.clothMotion.value;
  skirt.pose(...points,motion.x,motion.y);
 }
 function dress(look){
  skirt.select(look.garment?.gown?null:look.garment);
  body.geometry=look.heel?(cropped??=withoutSneakers(full)):full;
  for(const {foot} of feet)foot.clear();
  if(look.heel){
   if(!cache.has(look.heel)){
    const shoe=shoeLast({name:look.heel,heel:look.heel,color:look.shoes});
    cache.set(look.heel,[shoe,shoe.clone()]);
   }
   const pair=cache.get(look.heel);
   feet.forEach(({foot,soleDepth},i)=>{pair[i].position.y=-soleDepth;foot.add(pair[i]);});
  }
  update();
 }
 return {dress,update};
}
