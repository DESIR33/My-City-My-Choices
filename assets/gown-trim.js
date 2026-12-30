import * as THREE from 'three';

const {sin,cos,PI,abs}=Math,TAU=2*PI;
const V=(...args)=>new THREE.Vector3(...args);

// Cut gems, wirework and soutache share one indexed buffer. The pattern
// is sampled on the actual garment, including the back and curved seams.
export function gownTrim(style,bust,sweep){
 const points=[],faces=[],colors=[],palette=new Map();
 function vertex(p,dye,light=1){
  if(!palette.has(dye))palette.set(dye,new THREE.Color(dye));
  const {r,g,b}=palette.get(dye);
  colors.push(r*light,g*light,b*light);
  return points.push(p.x,p.y,p.z)/3-1;
 }
 function mount(a,xyz,lift){
  const n=V(sin(a),0,cos(a)),p=V(...xyz).addScaledVector(n,lift);
  return {p,n};
 }
 const top=(a,t,h=.004)=>mount(a,bust(.5+a/TAU,t),h);
 const skirt=(a,t,h=.005)=>mount(a,sweep(a,t),h);
 const front=(x,y,z)=>mount(0,[x,y,z],0);

 // A faceted navette. Size is the half length, and roll is measured
 // relative to the local grain, so leaves turn around the waist.
 function gem({p,n},dye,size,roll=0,ratio=.74){
  const up=V(0,1,0).applyAxisAngle(n,-roll);
  const across=V().crossVectors(up,n);
  const r=size*ratio,base=vertex(p.clone().addScaledVector(n,-r*.46),dye,.35);
  const crown=vertex(p.clone().addScaledVector(n,r*.87),dye,1.62);
  for(let i=0;i<6;i++){
   const a=i*PI/3;
   vertex(p.clone().addScaledVector(up,size*cos(a)).addScaledVector(across,r*sin(a)),dye,i%2?.84:1.16);
   const here=base+2+i,next=base+2+(i+1)%6;
   faces.push(crown,next,here,base,here,next);
  }
 }
 function cord(path,steps,dye,radius){
  const first=points.length/3;
  let previous=path(0);
  for(let i=0;i<=steps;i++){
   const here=path(i/steps),next=i<steps?path((i+1)/steps):here;
   const axis=V().subVectors(next.p,previous.p).normalize();
   const width=V().crossVectors(here.n,axis).normalize();
   for(let j=0;j<4;j++){
    const a=j*PI/2;
    vertex(here.p.clone().addScaledVector(width,radius*cos(a)).addScaledVector(here.n,radius*sin(a)),dye,j===1?1.35:.7);
    const k=first+i*4+j,l=first+i*4+(j+1)%4;
    if(i)faces.push(k-4,l-4,l,k-4,l,k);
   }
   previous=here;
  }
 }
 function spray(anchor,dye,r,count=8){
  for(let i=0;i<count;i++){
   const a=TAU*i/count;
   const dir=V(0,1,0).applyAxisAngle(anchor.n,-a);
   gem({p:anchor.p.clone().addScaledVector(dir,r*.68),n:anchor.n},dye,r*(i%2?.34:.52),a,.38);
  }
 }
 // The closure sits on the back seam between the two pattern edges.
 if(style==='amethyst'||style==='emerald'){
  const thread=style==='emerald'?0x168b64:0xb471d3;
  cord(t=>top(PI,.07+.88*t,.006),48,thread,.0017);
  for(let i=0;i<11;i++)gem(top(PI,.07+.088*i,.008),thread,.0067,0,.93);
 }
 const silver=0xc3d8ec,gold=0xbd905b,pearl=0xf6dca6;
 const edge=(t,dye,r)=>cord(u=>top(TAU*(u-.5),t),152,dye,r);
 if(style==='emerald'){
  edge(.992,0x033223,.0026);
  for(const sign of [-1,1])cord(t=>top(sign*(.44+.28*t),t,.001),36,0x093627,.0014);
 }else if(style==='ruby'){
  edge(.008,0xad1737,.0031);
  for(let i=-36;i<36;i++){
   const a=i*TAU/72;
   gem(top(a,.025),0x9d122d,i%3?.005:.008);
  }
  // Twining ruby leaves along the princess seams, continuing over the hips.
  for(let j=0;j<8;j++){
   const a=(j+.5)*TAU/8;
   const branch=t=>t<.5?top(a+.183*sin(12*t+j*.46),.09+1.78*t):
    skirt(a+.183*sin(12*t+j*.46),.01+(t-.5)*(.83+.14*cos(a*2)),.008);
   cord(branch,42,0x8f0d29,.0019);
   // Raised tendrils finish in clusters of tiny garnets. Ease the
   // path back toward the centre stem before each turned tip.
   for(let j=0;j<5;j++){
    const sign=j%2?1:-1;
    const curl=t=>{
     const q=branch(.12+.16*j+.105*t);
     const r=sign*(.028*sin(t*2.51)+.009*sin(t*7.2));
     q.p.addScaledVector(V(q.n.z,0,-q.n.x),r);
     q.p.y+=.012*Math.sin(t*4.85);
     return q;
    };
    cord(curl,12,0xad1533,.00135);
    const end=curl(1);
    spray(end,0xb51836,.014,7);
    gem(end,0x740720,.0055);
   }
   for(let i=1;i<17;i++){
    const t=i/17,side=i%2?1:-1;
    const leaf=branch(t);
    leaf.p.addScaledVector(V(cos(a),0,-sin(a)),side*.011);
    gem(leaf,i%3?0x9f1132:0xb71a3e,.015,side*.91,.46);
    if(i%3===1)gem(branch(t),0xb9203c,.0056);
   }
  }
  for(const anchor of [top(0,.048,.008),skirt(-.66,.32,.026),skirt(.82,.39,.036)]){
   spray(anchor,0xa10b33,.033,11);gem(anchor,0x85091e,.014);
  }
 }else if(style==='ice'){
  edge(.016,silver,.003);
  // Fern sprays alternate in length, then break up into scattered crystals.
  for(let i=0;i<16;i++){
   const a=TAU*i/16,length=.24+.26*(.5+.5*cos(i*4.6));
   const stem=t=>skirt(a+.068*sin(t*4+i),length*t,.018+.034*length*t);
   cord(stem,21,0xb1cce2,.0011);
   for(let k=1;k<10;k++){
    const t=k/10,leaf=stem(t),side=k%2?1:-1;
    leaf.p.addScaledVector(V(cos(a),0,-sin(a)),side*.009);
    gem(leaf,silver,.011-.005*t,-side*.8,.37);
   }
   // Taper two pairs of branches away from the central silver thread.
   for(let branch=0;branch<4;branch++){
    const side=branch%2?1:-1,start=.18+.135*branch;
    const sprig=t=>{
     const f=start+.29*t;
     const turn=a+.068*sin(f*4+i)+side*(.113*t+.021*sin(PI*t));
     return skirt(turn,length*f,.019+.036*length*f);
    };
    cord(sprig,8,silver,.00095);
    for(let k=1;k<=5;k++){
     const leaf=sprig(k/5),dir=k%2?1:-1;
     leaf.p.addScaledVector(V(cos(a),0,-sin(a)),dir*.0045);
     gem(leaf,k%2?0xe4f3ff:silver,.0078-.0006*k,.74*dir-.43*side,.34);
    }
   }
   const crystal=stem(1);
   spray(crystal,silver,.009,6);
   for(let k=0;k<5;k++)gem(skirt(a+.14*sin(i*6+k),length+.039*k,.034),silver,.005);
   spray(top(a,.28+.17*cos(i*3),.008),silver,.009,6);
  }
 }else if(style==='gold'){
  // Bound bands converge at a diamond at the natural waist.
  for(let k=0;k<5;k++){
   const band=u=>{const a=TAU*(u-.5);return top(a,.99-.044*k-.172*abs(sin(a)),.005);};
   cord(band,126,k%2?gold:pearl,k%2?.002:.0014);
  }
  for(const radius of [1,.66,.33])cord(t=>{
   const a=TAU*t;
   return top(.35*radius*sin(a),.88-.11*radius*cos(a),.011);
  },4,pearl,.0023);
  // Finish the halter without drawing a cord across the open sides.
  for(const face of [0,PI]){
   cord(u=>top(face+(u-.5)*(PI-.002),.026),76,gold,.0022);
   for(const side of [-1,1])cord(t=>top(face+side*(PI*.5-.025),.018+.45*t),36,pearl,.0017);
  }
 }else if(style==='amethyst'){
  // Buds and trailing bead strands, gathered below the hip corsage.
  for(let k=0;k<4;k++){
   const strand=t=>skirt(-.66+.129*k+.19*sin(5*t+.51*k),.045+t*(.19+.076*k),.03+.035*t);
   cord(strand,36,0xb07cd7,.0017);
   for(let j=1;j<=11;j++){
    gem(strand(j/11),j%3?0xd2a4ff:0xf9c3f3,j===11?.016:.0058,.27,.58);
   }
  }
  for(let i=0;i<20;i++){
   const t=i/19;
   gem(front(-.137+.2*t,.245-.186*t+.022*sin(t*PI*5),.088+.039*sin(t*PI)-.002*t),0xf0cbff,.0068,t*17);
  }
  edge(.029,0x9958bb,.0032);
 }else if(style==='black'){
  edge(.017,0x958faa,.0025);
  for(let i=0;i<72;i++){
   const a=TAU*i/72;
   for(let j=0;j<6;j++)gem(top(a+.02*sin(j*2+i),.08+j*.15,.002),j%2?0x27252e:0x403947,.0039);
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 g.setIndex(faces);g.computeVertexNormals();
 return g;
}
