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
 const silver=0xe0f4ff,gold=0xeab560,pearl=0xffebcb;
 const edge=(t,dye,r)=>cord(u=>top(TAU*(u-.5),t),152,dye,r);
 if(style==='emerald'){
  // Keep the broad planes of green silk uninterrupted between the clasp
  // and the double bound point of the basque.
  edge(.97,0x137859,.004);
  edge(.998,0x5bb294,.0019);
  for(const anchor of [front(.091,.226,.15),top(0,.936,.01)]){
   spray(anchor,gold,.035,12);
   gem(anchor,0x044938,.023);
   gem({p:anchor.p.clone().addScaledVector(anchor.n,.01),n:anchor.n},0x21d09b,.018,0,.62);
  }
  for(const side of [-1,1])for(let i=0;i<7;i++){
   const a=side*(.12+.077*i);
   gem(top(a,.948,.009),0x65d8aa,.0065,side*.81,.44);
  }
 }else if(style==='ruby'){
  edge(.008,0xff5869,.0031);
  for(let i=-36;i<36;i++){
   const a=i*TAU/72;
   gem(top(a,.025),0xe91645,i%3?.005:.008);
  }
  // Twining ruby leaves along the princess seams, continuing over the hips.
  for(let j=0;j<8;j++){
   const a=(j+.5)*TAU/8;
   const branch=t=>t<.5?top(a+.104*sin(14*t),.09+1.78*t):
    skirt(a+.104*sin(14*t),.01+(t-.5)*(.61+.11*cos(a*2)),.008);
   cord(branch,42,0xd22b41,.0019);
   for(let i=1;i<17;i++){
    const t=i/17,side=i%2?1:-1;
    const leaf=branch(t);
    leaf.p.addScaledVector(V(cos(a),0,-sin(a)),side*.011);
    gem(leaf,i%3?0xbc062a:0xfa4559,.015,side*.91,.46);
    if(i%3===1)gem(branch(t),0xff8691,.0056);
   }
  }
  for(const anchor of [top(0,.048,.008),skirt(-.66,.32,.026),skirt(.82,.39,.036)]){
   spray(anchor,0xee2049,.033,11);gem(anchor,0x85091e,.014);
  }
 }else if(style==='ice'){
  edge(.016,silver,.003);
  // Fern sprays alternate in length, then break up into scattered crystals.
  for(let i=0;i<16;i++){
   const a=TAU*i/16,length=.21+.13*(.5+.5*cos(i*4.6));
   const stem=t=>skirt(a+.068*sin(t*4+i),length*t,.018+.034*length*t);
   cord(stem,21,0xa2dfff,.0015);
   for(let k=1;k<10;k++){
    const t=k/10,leaf=stem(t),side=k%2?1:-1;
    leaf.p.addScaledVector(V(cos(a),0,-sin(a)),side*.009);
    gem(leaf,silver,.016-.007*t,-side*.8,.37);
   }
   const crystal=stem(1);
   spray(crystal,silver,.015,6);
   for(let k=0;k<5;k++)gem(skirt(a+.14*sin(i*6+k),length+.039*k,.034),silver,.005);
   spray(top(a,.28+.17*cos(i*3),.008),silver,.014,6);
  }
  spray(front(0,.006,.127),silver,.032,12);
  gem(front(0,.006,.133),0x66bdff,.016);
 }else if(style==='gold'){
  // Recessed fans and graduated rows of baguettes give the belt a
  // distinct edge in the same warm metal as the lamé.
  for(let i=0;i<10;i++){
   const a=TAU*i/10;
   for(let k=-4;k<=4;k++){
    const f=k/4;
    const ray=t=>top(a+f*(.035+.268*t),.958-t*(.3-.135*abs(f)),.012);
    cord(ray,7,k%2?gold:pearl,.0024);
    gem(ray(1),k%2?0xad621e:pearl,.009,f*.62,.51);
   }
   gem(top(a,.92,.015),0xffce72,.017);
  }
  for(let k=0;k<2;k++)edge(.941+.027*k,0xb06c21,.0031);
  for(let i=0;i<34;i++)gem(top(TAU*i/34,.034,.006),pearl,.0077);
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
   gem(front(-.137+.2*t,.245-.186*t+.022*sin(t*PI*5),.146-.029*t*t),0xf0cbff,.0068,t*17);
  }
  edge(.029,0x9958bb,.0032);
 }else if(style==='black'){
  edge(.017,0x958faa,.0025);
  // Black jet fringe hangs from a row of scalloped pavé chains.
  for(let i=0;i<8;i++)for(let k=0;k<3;k++){
   const chain=t=>top((i+t-.5)*TAU/8,.064+(.132+k*.064)*sin(PI*t)+k*.064,.006);
   cord(chain,22,0x837c92,.0016);
   for(let j=0;j<11;j++)gem(chain(j/11),j%3?0x464459:0xc6c0cf,.0049);
   if(k===2)gem(chain(.5),silver,.012,0,.43);
  }
  const knot=front(.105,-.034,.19);
  spray(knot,silver,.038,14);
  gem(knot,0x3e3950,.023,.28,.7);
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 g.setIndex(faces);g.computeVertexNormals();
 return g;
}
