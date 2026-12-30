// Evening clothes for the dance. The same townspeople as on the street, with their clothes repainted on a
// copy of their own texture and, for the women who stand, a floor-length skirt fitted to the figure.
// Nobody outside the hall is changed and no new model or picture is loaded.
import * as THREE from 'three';
const BLACK=0x1e1b1c,SHIRT=0xf1ece2;
// Zones are [left, top, right, bottom, colour, options] on the 512-unit clothing sheet of that model.
// `under` is what a long skirt covers: it is cut away, so nothing can poke through the cloth.
// `skin` leaves skin-coloured pixels alone; `only` picks out one garment by its original hue.
export const FORMAL=Object.freeze({
 fp02:{zones:[[150,0,365,482,0x1b2a57]],under:[[0,256,158,512],[355,256,512,512]],skirt:{color:0x1b2a57,sash:0xe0b45c,shimmer:.5}},
 f04:{zones:[[165,30,348,425,0x621529,{skin:true}],[0,132,166,284,0x621529],[346,132,512,284,0x621529],[136,412,374,512,0x621529]],under:[[0,287,136,512],[136,287,166,411],[376,287,512,512],[347,287,376,411]],skirt:{color:0x621529,sash:0xe0b45c,shimmer:.12}},
 f02:{zones:[[160,0,350,402,0xcf9c98],[0,146,172,264,0xcf9c98],[340,146,512,264,0xcf9c98],[155,376,370,446,0xf4e4da]],under:[[0,265,140,512],[140,265,168,425],[372,265,512,512],[347,265,372,425],[140,447,372,512]],skirt:{color:0xcf9c98,sash:0xf1d9a0,shimmer:.25}},
 m03:{strands:false,zones:[[0,15,166,224,BLACK],[354,15,512,224,BLACK],[164,0,347,462,BLACK],[0,218,166,430,BLACK],[348,218,512,430,BLACK],[226,232,288,330,SHIRT,{only:'red'}],[126,200,184,392,SHIRT,{only:'red'}],[20,424,132,446,SHIRT,{only:'red'}],[380,424,490,446,SHIRT,{only:'red'}],[100,350,410,512,0x121115,{skin:true}]],front:{x:257,top:246,shirt:0,lapel:0}},
 m04:{zones:[[0,0,512,428,BLACK],[104,426,404,512,BLACK]],front:{x:257,top:206,shirt:98,width:27,lapel:20,tie:240}},
 m08:{zones:[[0,0,152,234,BLACK],[358,0,512,234,BLACK],[150,0,362,470,BLACK],[0,222,152,378,SHIRT],[356,222,512,378,SHIRT],[186,448,304,512,SHIRT],[236,220,270,274,SHIRT]],front:{x:253,top:262,shirt:84,width:22,lapel:10,tie:289}},
 f15:{zones:[[158,8,358,392,0x54407c,{skin:true}],[0,142,170,256,0x54407c],[344,142,512,256,0x54407c],[160,398,352,512,0x54407c]],under:[[0,257,158,512],[359,257,512,512]],skirt:{color:0x54407c,sash:0xe0b45c,shimmer:.25}},
 fc02:{zones:[[166,0,350,512,0x14553f,{skin:true}],[0,184,168,512,0x14553f],[344,184,512,512,0x14553f]],trim:[[172,4,344,17],[172,494,344,508],[3,188,13,322],[499,188,509,322]]}
});
const hue={red:(r,g,b)=>r>g*1.7&&r>b*1.5};
const isSkin=(r,g,b)=>r>105&&r>g*1.13&&g>b*1.04&&r-b>28;
// Repaints one zone but keeps every fold and seam: the old brightness, relative to the zone's own average, shades the new colour.
export function tintZone(data,size,[x0,y0,x1,y1,color,{skin=false,only}={}]){
 const k=size/512,a=Math.round(x0*k),b=Math.min(size,Math.round(x1*k)),c=Math.round(y0*k),d=Math.min(size,Math.round(y1*k)),tr=color>>16,tg=color>>8&255,tb=color&255,pick=hue[only];
 const use=i=>{const r=data[i],g=data[i+1],b=data[i+2];return pick?pick(r,g,b):r+g+b>9&&!(skin&&isSkin(r,g,b));};let sum=0,n=0;
 for(let y=c;y<d;y+=3)for(let x=a;x<b;x+=3){const i=(y*size+x)*4;if(use(i)){sum+=data[i]*.3+data[i+1]*.59+data[i+2]*.11;n++;}}
 const mean=Math.max(6,sum/Math.max(1,n));
 for(let y=c;y<d;y++)for(let x=a;x<b;x++){const i=(y*size+x)*4;if(!use(i))continue;const l=(data[i]*.3+data[i+1]*.59+data[i+2]*.11)/mean,s=Math.min(1.45,Math.max(.4,.5+.5*l));data[i]=Math.min(255,tr*s);data[i+1]=Math.min(255,tg*s);data[i+2]=Math.min(255,tb*s);}
}
function paint(image,look){
 const size=image.width,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const c=canvas.getContext('2d',{willReadFrequently:true}),k=size/512;c.drawImage(image,0,0,size,size);
 const pixels=c.getImageData(0,0,size,size),source=pixels.data.slice();
 // Hue tests look at the original colours, whatever was painted before.
 for(const zone of look.zones){if(zone[5]?.only){const copy=source.slice();tintZone(copy,size,zone);for(let i=0;i<copy.length;i+=4)if(copy[i]!==source[i]||copy[i+1]!==source[i+1])for(let j=0;j<3;j++)pixels.data[i+j]=copy[i+j];}else tintZone(pixels.data,size,zone);}
 c.putImageData(pixels,0,0);c.save();c.scale(k,k);for(const [x0,y0,x1,y1] of look.under||[])c.clearRect(x0,y0,x1-x0,y1-y0);
 for(const [x0,y0,x1,y1] of look.trim||[]){c.fillStyle='#d9ad56';c.fillRect(x0,y0,x1-x0,y1-y0);c.fillStyle='#8a5f22';const across=x1-x0>y1-y0,n=Math.round((across?x1-x0:y1-y0)/7);for(let i=0;i<n;i++){c.beginPath();c.arc(across?x0+3.5+i*7:(x0+x1)/2,across?(y0+y1)/2:y0+3.5+i*7,1.7,0,7);c.fill();}}
 const f=look.front;if(f){
  if(f.shirt){const w=f.width,end=f.top+f.shirt;if(f.lapel){c.fillStyle='#2b2a33';for(const s of [-1,1]){c.beginPath();c.moveTo(f.x+s*w,f.top);c.lineTo(f.x+s*(w+f.lapel),f.top+f.shirt*.34);c.lineTo(f.x+s*(w*.6+f.lapel),f.top+f.shirt*.52);c.lineTo(f.x,end+7);c.lineTo(f.x,end-6);c.closePath();c.fill();}}
   c.fillStyle='#efe9df';c.beginPath();c.moveTo(f.x-w,f.top);c.lineTo(f.x+w,f.top);c.lineTo(f.x,end);c.closePath();c.fill();c.strokeStyle='#cfc6b8';c.lineWidth=1;for(let i=-3;i<=3;i++){if(!i)continue;c.beginPath();c.moveTo(f.x+i*4,f.top+6);c.lineTo(f.x+i*2.2,f.top+f.shirt*(1-Math.abs(i)*.2));c.stroke();}}
  c.fillStyle='#17161b';for(let i=1;i<4;i++){c.beginPath();c.arc(f.x,(f.tie??f.top+13)+7+i*13,1.5,0,7);c.fill();}
  // Bow tie.
  c.fillStyle='#0d0c10';const y=f.tie??f.top+13;for(const s of [-1,1]){c.beginPath();c.moveTo(f.x,y-2.5);c.lineTo(f.x+s*17,y-8);c.lineTo(f.x+s*17,y+8);c.lineTo(f.x,y+2.5);c.closePath();c.fill();}c.fillStyle='#2e2c36';c.fillRect(f.x-3.5,y-4,7,8);
 }
 c.restore();return canvas;
}
// The measured bands, joined smoothly from one to the next.
function waistline(bands,y){
 const step=bands[0].y-bands[1].y,f=Math.min(bands.length-1,Math.max(0,(bands[0].y-y)/step)),i=Math.min(bands.length-2,Math.floor(f)),u=f-i,a=bands[i],b=bands[i+1],out={};for(const k of ['x','z','w','d'])out[k]=a[k]+(b[k]-a[k])*u;return out;
}
// A long skirt that starts at the waist, follows the hips and falls to the floor in folds.
export function longSkirt(profile,look){
 const rows=22,cols=72,top=profile[0].y,g=new THREE.CylinderGeometry(1,1,1,cols,rows,true),p=g.attributes.position,color=new Float32Array(p.count*3),base=new THREE.Color(look.color);
 for(let i=0;i<p.count;i++){
  const t=.5-p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),y=top*(1-t)+.012*t,near=waistline(profile,y),drop=Math.max(0,(t-.3)/.7),flare=drop*drop*.2+drop*.055,fold=drop*(.022*Math.sin(a*11)+.012*Math.sin(a*19+t*3));
  // Hips are squarer than an ellipse.
  const ca=Math.cos(a),sa=Math.sin(a),square=Math.pow(Math.abs(ca)**2.7+Math.abs(sa)**2.7,-1/2.7)*(1-drop)+drop,ease=.012+.014*Math.min(1,t*5);
  p.setXYZ(i,ca*square*(near.w+ease+flare+fold)+near.x,y,sa*square*(near.d+ease+flare+fold)+near.z);
  const shade=.82+.26*Math.sin(a*11)*drop+.1*(1-t)+(look.shimmer||0)*(((i*7919)%97)/97>.86?1.3:0);color.set([base.r*shade,base.g*shade,base.b*shade],i*3);
 }
 g.setAttribute('color',new THREE.BufferAttribute(color,3));g.computeVertexNormals();return g;
}
// The same skirt sitting down: over the lap, past the knees and on to the floor.
export function lapSkirt(waist,look){
 const line=[[0,waist.y,waist.z,waist.w+.014,waist.d+.014],[0,waist.y-.13,waist.z+.01,waist.w+.05,waist.d+.05],[.55,.6,.1,.205,.125],[1.15,.54,.27,.225,.1],[.75,.49,.44,.235,.115],[.12,.3,.5,.25,.125],[0,.14,.52,.275,.15],[0,.012,.53,.31,.185]];
 const curve=k=>{const f=k*(line.length-1),i=Math.min(line.length-2,Math.floor(f)),u=f-i,e=u*u*(3-2*u);return line[i].map((v,n)=>v+(line[i+1][n]-v)*(n<1?e:u));},rows=34,cols=64;
 const g=new THREE.CylinderGeometry(1,1,1,cols,rows,true),p=g.attributes.position,color=new Float32Array(p.count*3),base=new THREE.Color(look.color);
 for(let i=0;i<p.count;i++){const t=.5-p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),[tilt,y,z,w,d]=curve(t),drop=Math.max(0,(t-.55)/.45),fold=1+drop*(.05*Math.sin(a*11)+.03*Math.sin(a*17)),q=Math.sin(a)*d*fold;
  p.setXYZ(i,Math.cos(a)*w*fold+waist.x,y+q*Math.sin(tilt),z+q*Math.cos(tilt));const shade=.84+.24*Math.sin(a*11)*drop+(look.shimmer||0)*(((i*7919)%97)/97>.86?1.3:0);color.set([base.r*shade,base.g*shade,base.b*shade],i*3);}
 g.setAttribute('color',new THREE.BufferAttribute(color,3));g.computeVertexNormals();return g;
}
// Measures the clothed body from the waist down, leaving out the arms that hang beside it.
function figure(actor,body,from=1.05,low=.6){
 const v=new THREE.Vector3(),bands=Array.from({length:9},(_,i)=>({y:from-i*.05,x0:9,x1:-9,z0:9,z1:-9}));actor.updateMatrixWorld(true);body.skeleton?.update();
 const {skinIndex,skinWeight}=body.geometry.attributes,arm=body.skeleton?.bones.map(b=>/arm|hand|finger|clavicle/i.test(b.name))||[],isArm=i=>{let sum=0;for(let k=0;k<4;k++)if(arm[skinIndex.getComponent(i,k)])sum+=skinWeight.getComponent(i,k);return sum>.4;};
 for(let i=0;i<body.geometry.attributes.position.count;i++){body.getVertexPosition(i,v);actor.worldToLocal(body.localToWorld(v));if(Math.abs(v.x)>.26||v.y<low||v.y>from+.05||isArm(i))continue;const b=bands[Math.round((from-v.y)/.05)];if(b){b.x0=Math.min(b.x0,v.x);b.x1=Math.max(b.x1,v.x);b.z0=Math.min(b.z0,v.z);b.z1=Math.max(b.z1,v.z);}}
 // A skirt hangs from the widest point of the hip, so it never draws in again below it. One idle stance is
 // slightly lopsided; a skirt is not.
 let last={w:.14,d:.11};const first=bands.find(b=>b.x1>b.x0)||{x0:-.14,x1:.14,z0:-.11,z1:.11},x=(first.x0+first.x1)/2,z=(first.z0+first.z1)/2;
 let line=bands.map(b=>{if(b.x1>b.x0)last={w:Math.min(.235,Math.max(last.w,x-b.x0,b.x1-x)),d:Math.min(.2,Math.max(last.d,z-b.z0,b.z1-z))};return {y:b.y,x,z,...last};});line[0]={...line[0],w:(first.x1-first.x0)/2,d:(first.z1-first.z0)/2};
 for(let pass=0;pass<4;pass++)line=line.map((b,i)=>{const a=line[Math.max(0,i-1)],c=line[Math.min(line.length-1,i+1)];return i?{...b,w:(a.w+2*b.w+c.w)/4,d:(a.d+2*b.d+c.d)/4}:b;});return line;
}
// Returns true once the guest is dressed, or if there is nothing to do for them.
export function dressGuest(actor){
 const data=actor.userData.character;if(data.formalDance)return true;if(!data.ready||!data.source)return false;data.formalDance=true;
 const look=FORMAL[data.model];if(!look)return true;let body,pelvis;
 // Loose brown strands that do not match his grey hair.
 if(look.strands===false)data.source.traverse(o=>{if(o.isMesh&&/opacity/i.test([].concat(o.material)[0].name))o.visible=false;});
 data.source.traverse(o=>{if(o.isMesh&&/body/i.test((Array.isArray(o.material)?o.material[0]:o.material).name))body??=o;if(o.isBone&&/[ _]Pelvis$/.test(o.name))pelvis??=o;});if(!body)return true;
 const material=Array.isArray(body.material)?body.material[0]:body.material,old=material.map;
 if(old?.image?.width&&look.zones.length){const map=new THREE.CanvasTexture(paint(old.image,look));for(const key of ['colorSpace','flipY','wrapS','wrapT','anisotropy','channel'])map[key]=old[key];map.offset.copy(old.offset);map.repeat.copy(old.repeat);material.map=map;material.envMapIntensity=.45;if(look.under){material.alphaTest=.5;material.needsUpdate=true;}}
 if(look.skirt&&pelvis){
  const seated=!!data.seated,profile=figure(actor,body),seat={x:0,y:.8,z:-.03,w:profile[0].w+.01,d:profile[0].d+.01},skirt=new THREE.Mesh(seated?lapSkirt(seat,look.skirt):longSkirt(profile,look.skirt),new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.42,sheen:.6,sheenRoughness:.4,sheenColor:new THREE.Color(look.skirt.color).lerp(new THREE.Color(0xffffff),.4),side:THREE.DoubleSide}));skirt.name='Evening skirt';
  const w=seated?seat:profile[0],sash=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.034,48,1,true),new THREE.MeshStandardMaterial({color:look.skirt.sash,roughness:.35,metalness:.45,side:THREE.DoubleSide}));sash.name='Evening sash';sash.scale.set(w.w+.018,1,w.d+.018);sash.position.set(w.x,w.y-.012,w.z);
  for(const piece of [skirt,sash]){piece.castShadow=piece.receiveShadow=true;if(seated){data.detailRoot.add(piece);continue;}piece.position.applyQuaternion(actor.quaternion).add(actor.position);piece.quaternion.copy(actor.quaternion);piece.updateMatrixWorld(true);pelvis.attach(piece);}
 }
 return true;
}
