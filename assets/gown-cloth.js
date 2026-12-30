import {selfContact} from './gown-contact.js';

// Position-based dynamics on the cut pattern. We simulate a coarse lining
// and transfer its displacement to the pleats, lace and embroidery. Each
// half of a cape has open edges and its own shoulder attachment.
const {min,max,sqrt,atan2,PI}=Math;
const fabrics={
 //                    recovery   damping  shear  bend
 emerald:[18,12,.36,.31], black:[17,12,.34,.29],
 ruby:[21,15,.28,.19], gold:[23,14,.24,.14],
 ice:[15,10,.19,.09], amethyst:[16,11,.22,.13],
 flounce:[14,10,.24,.13], cape:[12,9,.14,.06], veil:[13,10,.13,.05], drape:[16,11,.24,.16]
};

export function clothSheet(style,cut,columns,rows,closed){
 const [spring,drag,shear,bend]=fabrics[style];
 const friction={emerald:.48,black:.49,ruby:.54,gold:.28,ice:.33,amethyst:.4,flounce:.4,cape:.26,veil:.31,drape:.37}[style];
 const stride=closed?columns:columns+1;
 const count=stride*(rows+1),n=count*3;
 const rest=new Float32Array(n),weight=new Float32Array(count);
 const links=[];
 const at=(x,y)=>y*stride+x%stride;
 function join(i,j,k){
  const a=i*3,b=j*3;
  const length=Math.hypot(rest[a]-rest[b],rest[a+1]-rest[b+1],rest[a+2]-rest[b+2]);
  links.push(a,b,length,k*weight[i]/(weight[i]+weight[j]),k*weight[j]/(weight[i]+weight[j]));
 }
 for(let y=0;y<=rows;y++)for(let x=0;x<stride;x++){
  const i=at(x,y);
  rest.set(cut(x,y),i*3);
  weight[i]=min(1,y*.35);
 }
 for(let y=1;y<=rows;y++)for(let x=0;x<stride;x++){
  const i=at(x,y);
  join(i,at(x,y-1),.84);
  if(y>=2)join(i,at(x,y-2),bend);
  if(closed||x<columns){
   join(i,at(x+1,y),.64);
   join(i,at(x+1,y-1),shear);
   join(at(x+1,y),at(x,y-1),shear);
  }
  if(closed||x+1<columns)join(i,at(x+2,y),bend);
 }
 const edges=new Float32Array(links);
 const separate=selfContact(columns,rows,closed,weight,closed?.008:.005);
 const position=new Float32Array(n),previous=new Float32Array(n);
 const goal=new Float32Array(n),before=new Float32Array(n),offset=new Float32Array(n);
 let ready=false,lastStep=0;

 function constrain(){
  for(let k=0;k<edges.length;k+=5){
   const a=edges[k],b=edges[k+1];
   const x=position[a]-position[b],y=position[a+1]-position[b+1],z=position[a+2]-position[b+2];
   const strain=1-edges[k+2]/max(.00001,sqrt(x*x+y*y+z*z));
   const u=edges[k+3]*strain,v=edges[k+4]*strain;
   position[a]-=u*x;position[a+1]-=u*y;position[a+2]-=u*z;
   position[b]+=v*x;position[b+1]+=v*y;position[b+2]+=v*z;
  }
 }

 function advance(dt,floor,sample,reset=false,motion){
  if(ready&&!reset&&dt<=0)return;
  for(let i=0;i<n;i+=3)sample(rest[i],rest[i+1],rest[i+2],goal,i,style==='cape');
  if(!ready||reset||dt>.2){
   position.set(goal);previous.set(goal);before.set(goal);offset.fill(0);
   ready=true;lastStep=0;
   return;
  }
  // Verlet prediction, with rate-corrected velocity for variable render
  // intervals. The guide represents the cut supported by the petticoat.
  const steps=Math.ceil(dt*90),h=dt/steps,stiffness=(h*spring)**2;
  // In garment coordinates the ground moves opposite to the wearer's
  // step and rotation. Resolve tangential slip relative to that ground.
  const angle=(motion?.turn??0)/steps;
  const c=Math.cos(angle),s=Math.sin(angle);
  const dx=(motion?.dx??0)/steps,dz=(motion?.dz??0)/steps;
  for(let step=1;step<=steps;step++){
   const alpha=step/steps,decay=Math.exp(-drag*h)*h/(lastStep||h);
   lastStep=h;
   for(let i=0;i<n;i++){
    const x=position[i],target=before[i]+(goal[i]-before[i])*alpha;
    if(i<stride*3)position[i]=target;
    else position[i]=x+(x-previous[i])*decay+(target-x)*stiffness;
    previous[i]=x;
   }
   for(let i=stride*3+1;i<n;i+=3)position[i]-=9.81*h*h;
   for(let pass=0;pass<3;pass++){
    constrain();
    if(pass===2)separate(position,previous);
    for(let i=stride*3;i<n;i+=3){
     if(position[i+1]>floor)continue;
     const pressure=floor-position[i+1];
     position[i+1]=floor;
     if(pass<2)continue;
     const x=previous[i],z=previous[i+2];
     const slipX=position[i]-(c*x-s*z-dx),slipZ=position[i+2]-(s*x+c*z-dz);
     // A resting fold sticks until tension exceeds friction. A sliding
     // train sheds momentum in proportion to its normal correction.
     const slip=sqrt(slipX*slipX+slipZ*slipZ);
     const grip=min(1,friction*min(pressure,.003)/max(1e-8,slip));
     position[i]-=grip*slipX;position[i+2]-=grip*slipZ;
    }
   }
  }
  before.set(goal);
  // Limit excursions from the lining on sudden changes of heading. Use
  // a smooth radial bound so individual folds don't snap at the limit.
  for(let i=0;i<n;i+=3){
   const x=position[i]-goal[i],y=position[i+1]-goal[i+1],z=position[i+2]-goal[i+2];
   const limit=(closed?.079:.145)*weight[i/3];
   const scale=limit/sqrt(limit*limit+x*x+y*y+z*z+1e-9);
   offset[i]=x*scale;offset[i+1]=y*scale;offset[i+2]=z*scale;
  }
 }
 return {offset,advance,at,columns,rows};
}

// Precompute four neighbours per vertex. Layer edges follow the same
// material coordinates as their lining, including across the back seam.
export function drapeCloth({panels,style}){
 const sheets=[],bindings=[];
 function sheet(panel,pattern,start){
  const {widthSegments:w,heightSegments:h}=pattern;
  const openSkirt=panel.sheet==='drape';
  const closed=!openSkirt&&panel.sheet!=='cape';
  const flounce=panel.sheet==='flounce';
  const cols=Math.round(w/(openSkirt||flounce?6:closed?4:2));
  const rows=Math.round(h/(openSkirt||flounce||panel.sheet==='lining'?3:2));
  const sample=(x,y)=>{
   const i=(start+Math.round(y*h/rows)*(w+1)+Math.round(x*w/cols))*3;
   return panel.cut.subarray(i,i+3);
  };
  const fabric=panel.sheet==='lining'?style:panel.sheet;
  const s=clothSheet(fabric,sample,cols,rows,closed);
  sheets.push(s);
  return s;
 }
 function bind(panel,grid,start,end,pattern,blend=1){
  const {columns:cols,rows}=grid;
  // Let each rolled tier flutter independently at the free edge,
  // but retain the lining motion at every stitch along its top.
  const fringe=pattern&&panel.sheet==='flounce'?new Float32Array(end-start):null;
  const {cut}=panel,index=new Uint16Array((end-start)*4),weights=new Float32Array(index.length);
  for(let i=start;i<end;i++){
   const k=(i-start)*4,j=i*3;
   const w=pattern?.widthSegments;
   const u=pattern?((i-start)%(w+1))/w:.5+atan2(cut[j],cut[j+2])/(2*PI);
   const v=pattern?Math.floor((i-start)/(w+1))/pattern.heightSegments:min(1,max(0,-cut[j+1]/.83));
   if(fringe)fringe[i-start]=v*v*(3-2*v)*.71;
   const x=min(cols-1,Math.floor(u*cols)),y=min(rows-1,Math.floor(v*rows));
   const dx=u*cols-x,dy=v*rows-y;
   // The folded attachment of an overskirt sits slightly below
   // the waist. Keep it pinned in both the base and overlay binding.
   const below=-cut[j+1]-(panel.sheet==='drape'?.02:0);
   const ease=min(1,max(0,below*(panel.sheet==='cape'?5:3)));
   for(let q=0;q<4;q++){
    index[k+q]=grid.at(x+(q&1),y+(q>>1))*3;
    weights[k+q]=ease*(q&1?dx:1-dx)*(q&2?dy:1-dy);
   }
  }
  bindings.push({index,weights,start,end,grid,out:panel.drift,blend,fringe});
 }
 const skirt=panels.find(panel=>panel.sheet==='lining');
 const lining=sheet(skirt,skirt.patterns[0],0);
 for(const panel of panels){
  if(panel.attached)continue;
  panel.drift=new Float32Array(panel.cut.length);
  if(panel.sheet!=='cape')bind(panel,lining,0,panel.p.count,skirt===panel?skirt.patterns[0]:null);
  if(panel.sheet&&panel.sheet!=='lining'){
   // Outer panels have independent flutter, limited by the underlying dress.
   let start=0;
   for(const pattern of panel.patterns){
    const end=start+(pattern.widthSegments+1)*(pattern.heightSegments+1);
    bind(panel,sheet(panel,pattern,start),start,end,pattern,panel.sheet==='cape'?1:.42);
    start=end;
   }
  }
 }
 return (dt,floor,sample,reset,motion)=>{
  if(!reset&&dt<=0)return;
  for(const s of sheets)s.advance(dt,floor,sample,reset,motion);
  for(const {index,weights,start,end,grid,out,blend,fringe} of bindings){
   const d=grid.offset;
   for(let i=start,k=0;i<end;i++,k+=4){
    if(!weights[k]&&!weights[k+1]&&!weights[k+2]&&!weights[k+3])continue;
    const mix=fringe?fringe[i-start]:blend;
    for(let j=0;j<3;j++){
     const delta=d[index[k]+j]*weights[k]+d[index[k+1]+j]*weights[k+1]
       +d[index[k+2]+j]*weights[k+2]+d[index[k+3]+j]*weights[k+3];
     out[i*3+j]=(1-mix)*out[i*3+j]+mix*delta;
    }
   }
  }
 };
}
