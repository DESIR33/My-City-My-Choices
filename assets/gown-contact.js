// Self-contact on the simulation grid. Hash particles (not faces) so a
// long triangle on the train doesn't need a variable-size list of cells.
// A contact moves both the particle and the three corners of the cloth
// under it, in proportion to inverse mass and barycentric weight.
const {min,max,floor,sqrt,abs}=Math;
const cellSize=.096,mask=2047;
const hash=(x,y,z)=>(x+37*y+1109*z)&mask;

export function selfContact(columns,rows,closed,mass,thickness){
 const stride=closed?columns:columns+1;
 const buckets=new Int32Array(mask+1),next=new Int32Array(mass.length);
 const cell=new Int32Array(mass.length);
 const margin=thickness*2;
 function project(p,old,i,a,b,c){
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2];
  const vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const area2=nx*nx+ny*ny+nz*nz;
  if(area2<1e-15)return;
  const x=p[i]-p[a],y=p[i+1]-p[a+1],z=p[i+2]-p[a+2];
  const h=x*nx+y*ny+z*nz;
  if(h*h>margin*margin*area2)return;
  const wb=((y*vz-z*vy)*nx+(z*vx-x*vz)*ny+(x*vy-y*vx)*nz)/area2;
  const wc=((uy*z-uz*y)*nx+(uz*x-ux*z)*ny+(ux*y-uy*x)*nz)/area2;
  const wa=1-wb-wc;
  if(wa<0||wb<0||wc<0)return;
  // Retain the side from the previous substep, even if a thin fold
  // just passed through the surface. A resting contact needs no bounce.
  let last=0;
  for(let k=0;k<3;k++){
   const distance=old[i+k]-wa*old[a+k]-wb*old[b+k]-wc*old[c+k];
   last+=distance*(k===0?nx:k===1?ny:nz);
  }
  const side=(last||h)<0?-1:1;
  const depth=thickness*sqrt(area2)-side*h;
  if(depth<=0)return;
  const mi=mass[i/3],ma=mass[a/3]*wa,mb=mass[b/3]*wb,mc=mass[c/3]*wc;
  const sum=mi+wa*ma+wb*mb+wc*mc;
  if(sum<1e-6)return;
  const force=side*depth/(area2*sum);
  for(let k=0;k<3;k++){
   const d=force*(k===0?nx:k===1?ny:nz);
   if(mi)p[i+k]+=mi*d;
   if(ma)p[a+k]-=ma*d;
   if(mb)p[b+k]-=mb*d;
   if(mc)p[c+k]-=mc*d;
  }
 }
 return (p,old)=>{
  buckets.fill(-1);
  for(let i=0;i<mass.length;i++){
   const j=i*3,x=floor(p[j]/cellSize),y=floor(p[j+1]/cellSize),z=floor(p[j+2]/cellSize);
   const key=hash(x,y,z);
   cell[i]=x+37*y+1109*z;
   next[i]=buckets[key];buckets[key]=i;
  }
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
   const a=(row*stride+col)*3,b=(row*stride+(col+1)%stride)*3;
   const c=a+stride*3,d=b+stride*3;
   const x0=min(p[a],p[b],p[c],p[d])-margin,x1=max(p[a],p[b],p[c],p[d])+margin;
   const y0=min(p[a+1],p[b+1],p[c+1],p[d+1])-margin,y1=max(p[a+1],p[b+1],p[c+1],p[d+1])+margin;
   const z0=min(p[a+2],p[b+2],p[c+2],p[d+2])-margin,z1=max(p[a+2],p[b+2],p[c+2],p[d+2])+margin;
   // Ignore pathological bounds on a torn or invalid input mesh.
   if(!(x1-x0<2&&y1-y0<2&&z1-z0<2))continue;
   for(let z=floor(z0/cellSize);z<=floor(z1/cellSize);z++)
   for(let y=floor(y0/cellSize);y<=floor(y1/cellSize);y++)
   for(let x=floor(x0/cellSize);x<=floor(x1/cellSize);x++){
    for(let i=buckets[hash(x,y,z)];i>=0;i=next[i]){
     if(cell[i]!==x+37*y+1109*z)continue;
     const j=i*3;
     if(p[j]<x0||p[j]>x1||p[j+1]<y0||p[j+1]>y1||p[j+2]<z0||p[j+2]>z1)continue;
     // Exclude the one-ring neighbourhood, including the sewn seam.
     const dx=abs(i%stride-col-.5);
     if(abs(floor(i/stride)-row-.5)<=1.5&&(closed?min(dx,stride-dx):dx)<=1.5)continue;
     project(p,old,j,a,c,b);
     project(p,old,j,b,c,d);
    }
   }
  }
 };
}

// Bind a layer to the actual triangles of the cut lining. Sampling by
// pattern angle and drop keeps the association stable as the train turns.
// A one-sided support lets the upper cloth slide or lift off freely.
export function layerContact({widthSegments:w,heightSegments:h},uv){
 const indices=new Uint16Array(uv.length/2*3),weights=new Float32Array(indices.length);
 for(let k=0,i=0;k<uv.length;k+=2,i+=3){
  const u=uv[k]-floor(uv[k]),v=min(1,max(0,uv[k+1]));
  const x=floor(u*w),y=min(h-1,floor(v*h));
  const dx=u*w-x,dy=v*h-y,j=y*(w+1)+x;
  // PlaneGeometry divides each quad from bottom left to top right.
  const lower=dx+dy>1;
  indices[i]=3*(lower?j+w+2:j);indices[i+1]=3*(j+1);indices[i+2]=3*(j+w+1);
  weights[i]=abs(1-dx-dy);weights[i+1]=lower?1-dy:dx;weights[i+2]=lower?1-dx:dy;
 }
 return (p,i,lining,gap)=>{
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  const wa=weights[i],wb=weights[i+1],wc=weights[i+2];
  const x=wa*lining[a]+wb*lining[b]+wc*lining[c];
  const z=wa*lining[a+2]+wb*lining[b+2]+wc*lining[c+2];
  const r2=x*x+z*z;
  if(r2<1e-9)return;
  const correction=(r2+gap*sqrt(r2)-p[i]*x-p[i+2]*z)/r2;
  if(correction>0){p[i]+=correction*x;p[i+2]+=correction*z;}
 };
}

// The veil and its lining share a cut grid. After hands press on the
// stack, give way on the inside so the outer cloth stays clear of the
// fingers. At the hem keep shoe clearance by easing the veil out instead.
export function settleTulle(lining,veil,columns,rows){
 const hem=(columns+1)*3*rows*.7;
 for(let i=0;i<lining.length;i+=3){
  const x=lining[i],z=lining[i+2],r2=x*x+z*z;
  if(r2<1e-9)continue;
  const depth=.002*sqrt(r2)-(veil[i]-x)*x-(veil[i+2]-z)*z;
  if(depth<=0)continue;
  const layer=i<hem?lining:veil;
  const shift=(i<hem?-depth:depth)/r2;
  layer[i]+=shift*x;layer[i+2]+=shift*z;
 }
}

// A brooch or flower keeps its shape as the fabric stretches. Locate the
// stitch in a specific triangle of the cut panel and carry its local frame
// through the final pose, including contact with the wearer.
export function surfacePin({widthSegments:w,heightSegments:h},start,u,v){
 const x=min(w-1,floor(u*w)),y=min(h-1,floor(v*h));
 const dx=u*w-x,dy=v*h-y,lower=dx+dy>1;
 const origin=start+y*(w+1)+x;
 const a=lower?origin+w+2:origin,b=origin+1,c=origin+w+1;
 const wb=lower?1-dy:dx,wc=lower?1-dx:dy;
 return (p,centre,across,down)=>{
  const sign=lower?-1:1;
  centre.fromBufferAttribute(p,a);
  across.fromBufferAttribute(p,b).sub(centre);
  down.fromBufferAttribute(p,c).sub(centre);
  centre.addScaledVector(across,wb).addScaledVector(down,wc);
  across.multiplyScalar(sign).normalize();
  down.addScaledVector(across,-across.dot(down)).multiplyScalar(sign).normalize();
  return across.lengthSq()>.99&&down.lengthSq()>.99;
 };
}
