import * as THREE from 'three';

// A contact mask in the wearer's horizontal plane. Only the lower edges
// of fabric cast a dense shadow. Free chiffon casts a lighter one. This
// avoids a second render of the avatar on every fitting room frame.
export function hemShadow(){
 const n=128,span=3.2,scale=n/span;
 const pixels=new Uint8Array(n*n*4),mask=new Uint8Array(n*n);
 const texture=new THREE.DataTexture(pixels,n,n);
 texture.magFilter=texture.minFilter=THREE.LinearFilter;
 const point=new THREE.Vector3();
 const brush=[];
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  const d=x*x+y*y;
  if(d<17)brush.push({offset:y*n+x,x,y});
 }
 const bounds={left:0,right:0,front:0};
 function update(gown,yaw,slope){
  // The hem is already in hand for shadowing. Bound the two side
  // planes of the view frustum as well, including depth on near folds.
  const c=Math.cos(yaw),s=Math.sin(yaw);
  let left=0,right=0,front=0;
  // The gown group is attached to the unscaled detail root. Its local
  // transform includes the live spine orientation and body proportions.
  gown.updateMatrix();
  mask.fill(0);
  for(const mesh of gown.children){
   const p=mesh.geometry.attributes.position;
   if(p.usage!==THREE.DynamicDrawUsage)continue;
   const density=mesh.material.transparent?.33:.63;
   for(let i=0;i<p.count;i++){
    if(p.getY(i)>-.25)continue;
    point.fromBufferAttribute(p,i).applyMatrix4(gown.matrix);
    const across=point.x*c-point.z*s,near=point.x*s+point.z*c;
    left=Math.max(left,near*slope-across);
    right=Math.max(right,near*slope+across);
    front=Math.max(front,near);
    if(point.y>.145)continue;
    const u=n/2+point.x*scale-.5,v=n/2-point.z*scale-.5;
    const x=Math.round(u),y=Math.round(v);
    if(x<4||x>=n-4||y<4||y>=n-4)continue;
    const k=x+n*y,opacity=255*density*(1-THREE.MathUtils.smoothstep(point.y,.008,.145));
    // Centre the kernel between texels as the cloth moves.
    for(const tap of brush){
     const j=k+tap.offset;
     const d=(tap.x+x-u)**2+(tap.y+y-v)**2;
     const weight=Math.max(0,1-d/16);
     mask[j]=Math.max(mask[j],opacity*weight**4);
    }
   }
  }
  // Filter the stipple left by the sampled edge. The dark inner pool
  // also covers the feet between open folds.
  for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
   const i=y*n+x,blur=(mask[i]*4+mask[i-1]+mask[i+1]+mask[i-n]+mask[i+n])/8;
   const radius2=(x+.5-n/2)**2+(y+.5-n/2)**2;
   pixels[4*i+3]=Math.max(blur,176*Math.max(0,1-radius2/330)**2);
  }
  texture.needsUpdate=true;
  bounds.left=left;bounds.right=right;bounds.front=front;
  return bounds;
 }
 return {texture,span,update};
}
