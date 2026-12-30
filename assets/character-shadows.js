import * as THREE from 'three';
// What keeps people on the ground when no sun shadow does: a dark patch under each shoe, a wide soft one under
// the body, and a stretched shadow away from the nearest lamps, which have no shadow maps of their own.
// Everything is one instanced draw, on every device and look.
export const FOOT_REACH=.3;      // metres a shoe can lift before its patch is gone
export const SHADOW_RANGE=45;    // metres from the player
const FOOT=0,BODY=1,CAST=2;
export function footShade(lift){const k=Math.max(0,1-Math.max(0,lift)/FOOT_REACH);return k*k*(3-2*k);}
// Direction, length and strength of the shadow each lamp throws from somebody `height` tall. The two strongest
// count. Strength is that lamp's share of all lamp light, so moving between lamps fades one out as the other comes in.
export function lampShadows(position,ground,height,lights){
 let total=.35;const found=[];
 for(const l of lights){
  if(!l.visible||!(l.intensity>.5))continue;const dx=position.x-l.position.x,dz=position.z-l.position.z,flat=Math.hypot(dx,dz),up=l.position.y-ground;if(up<height+.25)continue;
  const reach=Math.hypot(flat,up);if(l.distance&&reach>l.distance)continue;
  let cone=1;if(l.isSpotLight){const t=l.target.position,ax=t.x-l.position.x,ay=t.y-l.position.y,az=t.z-l.position.z,cos=(ax*dx-ay*up+az*dz)/(Math.hypot(ax,ay,az)*reach||1),edge=Math.cos(l.angle),inner=Math.cos(l.angle*(1-l.penumbra)),s=Math.max(0,Math.min(1,(cos-edge)/Math.max(1e-4,inner-edge)));cone=s*s*(3-2*s);}
  const light=l.intensity/(reach*reach)*cone*(up/reach);if(light<.02)continue;total+=light;found.push({light,x:flat>1e-4?dx/flat:0,z:flat>1e-4?dz/flat:1,length:Math.min(3.2,height*flat/(up-height))});
 }
 return found.sort((a,b)=>b.light-a.light).slice(0,2).map(f=>({...f,strength:Math.pow(f.light/total,1.4)}));
}
export function createCharacterShadows(scene,{capacity=220}={}){
 const geometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),look=new THREE.InstancedBufferAttribute(new Float32Array(capacity*2),2);look.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('look',look);
 const material=new THREE.ShaderMaterial({name:'People contact shadows',transparent:true,depthWrite:false,toneMapped:false,
  // Drawn 7 cm nearer along the line of sight, which moves nothing on screen: rugs, boards and road paint that sit
  // a little above the walking height can no longer cover it.
  vertexShader:'attribute vec2 look;varying vec2 vAt;varying vec2 vLook;void main(){vAt=position.xz;vLook=look;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);p.xyz-=normalize(p.xyz)*min(.07,length(p.xyz)*.2);gl_Position=projectionMatrix*p;}',
  fragmentShader:`varying vec2 vAt;varying vec2 vLook;void main(){float a;
   if(vLook.y>1.5){float z=vAt.y*.5+.5,w=mix(.3,.52,smoothstep(0.,.55,z))*(1.-.45*smoothstep(.72,.9,z)),soft=mix(.1,.46,z);a=(1.-smoothstep(w-soft*.6,w+soft,abs(vAt.x)))*(1.-smoothstep(.62,1.,z))*mix(1.,.5,z)*smoothstep(0.,.05,z);}
   else{float d=min(1.,length(vAt));a=vLook.y>.5?pow(1.-d,1.45):pow(1.-smoothstep(.18,1.,d),1.15);}
   gl_FragColor=vec4(.010,.010,.013,a*vLook.x);}`});
 const mesh=new THREE.InstancedMesh(geometry,material,capacity);mesh.name='People contact shadows';mesh.frustumCulled=false;mesh.renderOrder=2;mesh.count=0;mesh.userData.cameraIgnore=true;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
 const m=new THREE.Matrix4(),e=m.elements;let n=0;
 // `along` is the unit direction of the patch's long side.
 function add(kind,x,y,z,ax,az,wide,long,strength){if(n>=capacity||!(strength>.01))return;e[0]=az*wide;e[1]=0;e[2]=-ax*wide;e[3]=0;e[4]=0;e[5]=1;e[6]=0;e[7]=0;e[8]=ax*long;e[9]=0;e[10]=az*long;e[11]=0;e[12]=x;e[13]=y;e[14]=z;e[15]=1;mesh.setMatrixAt(n,m);look.setXY(n,strength,kind);n++;}
 return {mesh,begin(){n=0;},
  foot(x,ground,z,ax,az,lift,size=1){const grow=1+Math.max(0,lift)*1.6;add(FOOT,x,ground+.006,z,ax,az,.17*size*grow,.265*size*grow,.8*footShade(lift));},
  body(x,ground,z,lift,size=1){const k=Math.max(0,1-Math.max(0,lift)/1.4);add(BODY,x,ground+.004,z,0,1,.78*size*(1+lift*.35),.78*size*(1+lift*.35),.6*k*k);},
  cast(x,ground,z,s,lift,size=1){const long=s.length*.5;add(CAST,x+s.x*(long+lift*.4),ground+.005,z+s.z*(long+lift*.4),s.x,s.z,.3*size,long,Math.min(.85,1.05*s.strength)*Math.min(1,s.length/.5)*Math.max(0,1-lift*.5));},
  end(){mesh.count=n;if(n){mesh.instanceMatrix.needsUpdate=true;look.needsUpdate=true;}},get count(){return n;}};
}
