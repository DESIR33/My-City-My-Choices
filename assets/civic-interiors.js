import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {createFacadeKit} from './facade-kit.js';
// New-look furniture and fittings for the cafe and bakery. Everything stands where the classic pieces stand:
// seat tops, table tops and counter tops keep their heights, and no piece leaves its collider by more than
// .35 m below head height. `furniture` is the list civic-world.js records as it places seats and tables.
const F=.21,V=(x,y,z)=>new THREE.Vector3(x,y,z);
const OAK=0x9a6b42,WALNUT=0x5f4029,IRON=0x232b2b,CREAM=0xeee4d0,CRUST=0xb8742f,GOLD=0xd29a4c,CHOC=0x4a2a1b,BERRY=0x9c2638,SAGE=0x5f7a66,MUSTARD=0xc48f3a;
// Soft dark patches under furniture: [x, z, half width, half depth, strength, flat share] each.
export function furnitureShadows(dark,name){
  const position=[],across=[],soft=[],index=[];for(const [x,z,w,d,k,flat] of dark){const n=position.length/3;for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){position.push(x+a*w,F+.036,z+b*d);across.push(a,b);soft.push(k,flat);}index.push(n,n+2,n+1,n,n+3,n+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('across',new THREE.Float32BufferAttribute(across,2));g.setAttribute('soft',new THREE.Float32BufferAttribute(soft,2));g.setIndex(index);
  const m=new THREE.ShaderMaterial({name:'Furniture contact shadows',transparent:true,depthWrite:false,vertexShader:'attribute vec2 across;attribute vec2 soft;varying vec2 vAcross;varying vec2 vSoft;void main(){vAcross=across;vSoft=soft;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 vAcross;varying vec2 vSoft;void main(){vec2 e=max(abs(vAcross)-vSoft.y,0.)/(1.-vSoft.y);float d=min(1.,length(e));gl_FragColor=vec4(.012,.007,.004,vSoft.x*(1.-d)*(1.-d)*(1.+2.*d));}'});
  const mesh=new THREE.Mesh(g,m);mesh.name=name;mesh.renderOrder=1;return mesh;
}
// `only` and `without` name one room. `lite` keeps every piece but rounds it with about half the sides, for phones.
export function buildCivicInteriors({visualKit,document=globalThis.document,furniture,only=null,without=null,lite=false,name='New look cafe and bakery'}){
 const wanted=id=>only?id===only:id!==without,seg=(n,least=4)=>lite?Math.max(least,Math.round(n*.45)):n;
 const kit=createFacadeKit({visualKit,name}),letters=kit.lettering(document,[{text:'ORDER HERE',colour:'#f0dfb6'},{text:'FRESHLY BAKED',colour:'#f0dfb6'},{text:'COFFEE  TEA  LUNCH',colour:'#f0dfb6'}]);
 const dark=[];let at=new THREE.Matrix4(),n=11;const rnd=()=>{n=(n*16807+11)%2147483647;return n/2147483647;};
 const place=(x,y,z,turn=0)=>{at=new THREE.Matrix4().makeRotationY(turn).setPosition(x,y,z);};
 const put=(m,c,g,low=1,shadow=true)=>kit.shape(m,c,g.applyMatrix4(at),low,shadow);
 // y is the foot of the piece, as in the facade kit.
 const soft=(m,c,x,y,z,w,h,d,r=.02,low=1,tilt=0)=>{const thin=Math.min(w,h,d),g=lite&&thin<.12?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,lite||thin<.06?1:2,Math.min(r,w/2.01,h/2.01,d/2.01));if(tilt)g.rotateX(tilt);g.translate(x,y+h/2,z);put(m,c,g,low);};
 const rod=(m,c,a,b,r0,r1=r0,sides=8)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),seg(sides,3),1,lite&&Math.max(r0,r1)<.012);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);put(m,c,g);};
 const bend=(m,c,points,r,steps=12,sides=7)=>put(m,c,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),seg(steps,3),r,seg(sides,3)));
 const turned=(m,c,x,y,z,profile,sides=24,low=1)=>{const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),seg(sides,8));g.translate(x,y,z);put(m,c,g,low);};
 const disc=(m,c,x,y,z,r,h,sides=20,top=r)=>{const g=new THREE.CylinderGeometry(top,r,h,seg(sides,8));g.translate(x,y+h/2,z);put(m,c,g);};
 const ball=(m,c,x,y,z,r,sx=1,sy=1,sz=1,turn=0)=>{const g=new THREE.SphereGeometry(r,seg(12,6),seg(8,4));g.scale(sx,sy,sz);g.rotateY(turn);g.translate(x,y,z);put(m,c,g,.72);};

 const PASTRIES=[(x,y,z)=>croissant(x,y,z,.5),(x,y,z)=>donut(x,y,z,CHOC),tart,(x,y,z)=>ball('satin',CRUST,x,y+.03,z,.055,1,.62,1),(x,y,z)=>donut(x,y,z,0xd88a9a)];

 for(const f of furniture){if(!wanted(f.z<-60?'bakery':'cafe'))continue;const indoor=f.z<-27&&f.z>-41||f.z<-80;kit.start(f.z<-60?'bakery':'cafe');place(f.x,F,f.z,f.heading||0);
  if(f.kind==='table'){if(f.umbrella)terraceTable(f.z<-60);else{const small=f.size<1.2;small?bistroTable(f.z<-60):roomTable();shade(f.x,f.z,small?.62:1.12,small?.62:1.12,.62,0);}}else if(f.kind==='sofa'){sofa();shade(f.x,f.z,1.5,.72,.7,.6);}else if(f.kind==='bench')bench(indoor);else if(indoor){roomChair();shade(f.x,f.z,.42,.42,.4,.1);}else terraceChair(f.z<-60);}
 if(wanted('cafe'))cafe();if(wanted('bakery'))bakery();
 const set=kit.finish(),shadows=furnitureShadows(dark,name+': contact shadows');set.group.add(shadows);return {...set,shadows,materials:kit.materials};

 // Soft dark patches where furniture meets the floor: the lamps above cast no shadow maps, and these are what
 // stops furniture floating. `flat` is the share of the patch that is fully dark before it fades.
 function shade(x,z,w,d,strength,flat){dark.push([x,z,w,d,strength,flat]);}
 function roomChair(){
  soft('satin',OAK,0,.535,0,.46,.04,.45,.018);soft('inside',SAGE,0,.565,.01,.41,.035,.4,.017);
  for(const x of [-1,1]){rod('satin',OAK,V(x*.18,.54,.17),V(x*.215,0,.21),.019,.014);rod('satin',OAK,V(x*.18,.54,-.17),V(x*.215,0,-.24),.019,.014);rod('satin',OAK,V(x*.196,.24,.188),V(x*.196,.24,-.202),.009);
   bend('satin',OAK,[V(x*.19,.55,-.19),V(x*.2,.8,-.235),V(x*.185,1.08,-.29)],.016,8);}
  rod('satin',OAK,V(-.196,.29,.19),V(.196,.29,.19),.009);
  bend('satin',OAK,[V(-.2,1.06,-.285),V(-.1,1.095,-.315),V(.1,1.095,-.315),V(.2,1.06,-.285)],.026,10);bend('satin',OAK,[V(-.19,.86,-.25),V(0,.875,-.275),V(.19,.86,-.25)],.014,8);
  for(const x of [-.12,-.04,.04,.12])rod('satin',OAK,V(x,.555,-.19),V(x,.87,-.268),.008,.007,6);
 }
 function terraceChair(bakery){
  const paint=bakery?0x2b4a50:0x2c4438;
  for(let k=0;k<6;k++)soft('paint',paint,0,.575,-.19+k*.076,.46,.022,.058,.008);
  for(const x of [-1,1]){bend('metal',paint,[V(x*.24,0,.25),V(x*.235,.5,.21),V(x*.235,.78,.2),V(x*.235,.82,.1),V(x*.235,.82,-.22)],.013,14);bend('metal',paint,[V(x*.24,0,-.27),V(x*.225,.56,-.2),V(x*.215,1.02,-.29)],.013,10);rod('metal',paint,V(x*.232,.565,.2),V(x*.225,.565,-.21),.01);}
  for(let k=0;k<4;k++){const y=.7+k*.095,z=-.222-k*.02;bend('paint',paint,[V(-.215,y,z),V(0,y+.004,z-.03),V(.215,y,z)],.021,8,6);}
 }
 function bench(indoor){
  const m=indoor?'satin':'paint',c=indoor?OAK:0x86603f;
  for(let k=0;k<5;k++)soft(m,c,0,.565,-.2+k*.1,1.74,.035,.08,.01);for(let k=0;k<3;k++)soft(m,c,0,.7+k*.13,-.265-k*.018,1.74,.09,.03,.01,1,-.13);
  for(const x of [-.78,.78]){bend('metal',IRON,[V(x,0,.25),V(x,.32,.19),V(x,.55,.22),V(x,.82,.24),V(x,.85,.08),V(x,.83,-.24)],.02,18);bend('metal',IRON,[V(x,0,-.28),V(x,.32,-.2),V(x,.6,-.23),V(x,1.08,-.31)],.02,14);rod('metal',IRON,V(x,.55,.21),V(x,.55,-.23),.018);rod('metal',IRON,V(x,.3,.195),V(x,.3,-.2),.012);}
 }
 function sofa(){
  const c=0x4c6b63;soft('inside',c,0,.13,-.01,2.34,.24,.8,.05,.8);
  for(const x of [-.66,0,.66]){soft('inside',c,x,.36,.05,.655,.19,.66,.075);soft('inside',c,x,.52,-.29,.645,.46,.18,.08,1,-.16);}
  for(const x of [-1.09,1.09]){soft('inside',c,x,.14,0,.2,.66,.82,.085,.85);for(const z of [-.32,.32])rod('satin',WALNUT,V(x*.94,.15,z),V(x*.98,0,z),.026,.016);}
  soft('inside',MUSTARD,-.78,.56,-.12,.38,.36,.13,.06,1,-.32);soft('inside',CREAM,.8,.56,-.12,.38,.36,.13,.06,1,-.32);
 }
 function posy(y,z=0){turned('satin',CREAM,0,y,z,[[0,0],[.035,0],[.045,.04],[.032,.09],[.022,.115],[.027,.125]],16);for(let k=0;k<7;k++){const a=k*2.4,r=.02+rnd()*.045,h=.2+rnd()*.07;rod('leaf',0x55743f,V(0,y+.11,z),V(Math.cos(a)*r,y+h,z+Math.sin(a)*r),.0035,.0025,5);ball('leaf',[0xe6d7c8,BERRY,GOLD][k%3],Math.cos(a)*r,y+h,z+Math.sin(a)*r,.019);}}
 function cup(x,y,z,c=CREAM,drink=true){turned('satin',c,x,y,z,[[0,.004],[.07,.004],[.075,.012],[.03,.014],[.034,.02],[.047,.07],[.043,.07],[.03,.03],[0,.028]],18);if(drink)disc('satin',0x3b2115,x,y+.055,z,.041,.003,16);const g=new THREE.TorusGeometry(.018,.005,seg(6,3),seg(10,6));g.translate(x+.055,y+.045,z);put('satin',c,g);}
 function roomTable(){
  disc('satin',WALNUT,0,.815,0,.79,.045,44,.8);disc('satin',0x3e2a1c,0,.795,0,.74,.022,36);
  turned('metal',IRON,0,0,0,[[0,.04],[.36,.03],[.36,.045],[.1,.075],[.05,.13],[.045,.72],[.16,.79],[.16,.8],[0,.8]],28);
  posy(.86);soft('satin',CREAM,.17,.86,.02,.09,.075,.05,.008);for(let k=0;k<4;k++)soft('satin',[0xd9d2c2,0xc7a56a][k%2],.14+k*.02,.88,.02,.012,.08,.04,.003);
  cup(-.38,.86,.16);cup(.36,.86,-.22);plate(-.34,.86,-.2,1);plate(.3,.86,.3,0);menu(.02,.86,-.34,.3);menu(-.08,.86,.38,2.9);
 }
 function plate(x,y,z,kind){turned('satin',CREAM,x,y,z,[[0,.004],[.09,.004],[.125,.016],[.122,.02],[.088,.01],[0,.01]],22);kind?croissant(x,y+.01,z,.8,1.1):tart(x,y+.01,z);rod('steel',0xb9bdb8,V(x+.155,y+.006,z-.07),V(x+.155,y+.006,z+.07),.005,.004,5);}
 // Folded card, standing.
 function menu(x,y,z,turn){for(const e of [-1,1]){const g=new THREE.BoxGeometry(.11,.17,.004);g.rotateX(e*.24);g.translate(0,.083,e*.021);g.rotateY(turn);g.translate(x,y,z);put('inside',0x2f4d41,g);const t=new THREE.BoxGeometry(.075,.012,.005);t.translate(0,.05,0);t.rotateX(e*.24);t.translate(0,.083,e*.022);t.rotateY(turn);t.translate(x,y,z);put('inside',GOLD,t);}}
 function bistroTable(blue){
  disc('satin',blue?0xd9d3c6:WALNUT,0,.822,0,.45,.038,36,.455);const rim=new THREE.TorusGeometry(.453,.012,6,36);rim.rotateX(Math.PI/2);rim.translate(0,.842,0);put('steel',0xb08d57,rim);
  turned('metal',IRON,0,0,0,[[0,.035],[.25,.022],[.25,.036],[.07,.06],[.034,.12],[.032,.76],[.13,.81],[0,.82]],24);
  const k=Math.floor(rnd()*3);posy(.86,.02);menu(.02,.86,-.19,.5+k);
  // Cafe tables stay clear for the orders people carry to them.
  if(!blue)soft('satin',CREAM,.1,.86,.12,.09,.075,.05,.008);else{cup(-.24,.86,.1);if(k)plate(.23,.86,.06,k-1);else{cup(.24,.86,-.05);soft('satin',CREAM,.12,.86,.2,.09,.075,.05,.008);}}
 }
 function terraceTable(bakery){
  const paint=bakery?0x2b4a50:0x2c4438,[a,b]=bakery?[0x8c3f3a,0xe6dcc8]:[0x2f5a48,0xe0d8c4];
  disc('satin',0xb9ad98,0,.825,0,.78,.035,44);const rim=new THREE.TorusGeometry(.785,.018,8,48);rim.rotateX(Math.PI/2);rim.translate(0,.842,0);put('metal',paint,rim);
  turned('metal',IRON,0,0,0,[[.36,0],[.36,.05],[.34,.08],[0,.09]],28);rod('metal',paint,V(0,.08,0),V(0,.82,0),.035);
  for(let k=0;k<4;k++){const c=Math.cos(k*Math.PI/2+.78),s=Math.sin(k*Math.PI/2+.78);bend('metal',paint,[V(c*.04,.5,s*.04),V(c*.3,.72,s*.3),V(c*.62,.82,s*.62)],.012,8,6);}
  rod('paint',0x9b7249,V(0,.86,0),V(0,3.02,0),.022);ball('metal',0xb58c4a,0,3.06,0,.035);
  // Eight sagging panels with a scalloped edge.
  const R=1.85,rib=k=>{const t=k*Math.PI/4;return [Math.sin(t),Math.cos(t)];},crown=t=>3.0-.5*t-.05*Math.sin(t*Math.PI);
  for(let k=0;k<8;k++){const [ax,az]=rib(k),[bx,bz]=rib(k+1),P=(t,s)=>{const sag=1-.045*Math.sin(s*Math.PI)*t;return [(ax+(bx-ax)*s)*R*t*sag,crown(t)-.05*Math.sin(s*Math.PI)*t,(az+(bz-az)*s)*R*t*sag];},v=[],quad=(p,q,r,s)=>v.push(...p,...q,...r,...p,...r,...s);
   for(let i=0;i<5;i++)for(let j=0;j<4;j++)quad(P(i/5,j/4),P((i+1)/5,j/4),P((i+1)/5,(j+1)/4),P(i/5,(j+1)/4));
   for(let j=0;j<8;j++){const p=P(1,j/8),q=P(1,(j+1)/8),drop=s=>.1+.07*Math.abs(Math.sin(s*Math.PI*2));quad(p,[p[0],p[1]-drop(j/8),p[2]],[q[0],q[1]-drop((j+1)/8),q[2]],q);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(v.length/3*2),2));g.computeVertexNormals();put('cloth',k%2?b:a,g);
   rod('paint',0x9b7249,V(0,2.93,0),V(ax*R*.97,crown(.97)-.03,az*R*.97),.009,.007,5);rod('paint',0x9b7249,V(0,2.35,0),V(ax*R*.5,crown(.5)-.03,az*R*.5),.008,.007,5);}
  posy(.86,.16);cup(-.4,.86,.14,CREAM);
 }

 // Food. x, y, z is where the item rests.
 function croissant(x,y,z,turn=0,k=1){for(let i=0;i<7;i++){const a=(i/6-.5)*2.5,r=.034*(1-.62*Math.abs(i/6-.5)*1.7)*k;const g=new THREE.SphereGeometry(r,seg(9,5),seg(6,3));g.scale(.8,.85,1);g.rotateY(-a);g.translate(Math.sin(a)*.075*k,r*.8,Math.cos(a)*.075*k-.05*k);g.rotateY(turn);g.translate(x,y,z);put('satin',i%2?CRUST:GOLD,g,.7);}}
 function donut(x,y,z,icing){const g=new THREE.TorusGeometry(.05,.026,seg(8),seg(18,9));g.rotateX(Math.PI/2);g.translate(x,y+.026,z);put('satin',GOLD,g);const t=new THREE.TorusGeometry(.05,.0235,seg(6),seg(18,9));t.rotateX(Math.PI/2);t.scale(1,.8,1);t.translate(x,y+.037,z);put('satin',icing,t);}
 function loaf(x,y,z,long=.3,turn=0){const g=new THREE.CapsuleGeometry(.068,long-.13,4,10);g.rotateZ(Math.PI/2);g.scale(1,.82,1.05);g.rotateY(turn);g.translate(x,y+.055,z);put('inside',CRUST,g,.6);const m=Math.round(long/.075);for(let k=0;k<m;k++){const c=new THREE.SphereGeometry(.03,6,4);c.scale(.28,.22,1.25);c.translate(0,.054,0);c.rotateY(.5);c.translate((k-(m-1)/2)*.07,0,0);c.rotateY(turn);c.translate(x,y+.055,z);put('inside',0xe2bd84,c);}}
 function cake(x,y,z,c,top){turned('steel',0xd6d6d0,x,y,z,[[0,.01],[.09,.008],[.02,.03],[.018,.09],[.15,.1],[.15,.108],[0,.108]],24);disc('satin',c,x,y+.108,z,.12,.095,28);disc('satin',top,x,y+.2,z,.121,.01,28);for(let k=0;k<8;k++)ball('satin',k%2?CREAM:BERRY,x+Math.cos(k*.785)*.093,y+.219,z+Math.sin(k*.785)*.093,.015);}
 function tart(x,y,z){disc('satin',GOLD,x,y,z,.045,.026,14,.056);for(let k=0;k<5;k++)ball('satin',[BERRY,0x39406b][k%2],x+Math.cos(k*1.257)*.027,y+.032,z+Math.sin(k*1.257)*.027,.015);}
 // Glass case with two lit shelves, open at the back for the staff.
 function displayCase(x0,x1,z0,z1,y,h,first=0){
  const w=x1-x0,x=(x0+x1)/2,d=z1-z0,z=(z0+z1)/2;soft('satin',0x2b3634,x,y,z,w,.05,d,.012);
  for(const [i,shelf] of [.05,.05+(h-.06)*.52].entries()){const depth=i?d*.62:d*.9,sz=i?z0+depth/2+.03:z;if(i)soft('glass',0xffffff,x,y+shelf-.01,sz,w-.05,.008,depth,.003);const count=Math.max(2,Math.floor((w-.1)/.17)),rows=i?2:3;
   for(let r=0;r<rows;r++)for(let k=0;k<count;k++)PASTRIES[(Math.floor(k/3)+i*2+first)%PASTRIES.length](x-(count-1)*.085+k*.17,y+shelf,sz-depth/2+(r+.5)*depth/rows);}
  const bow=[[z1-.01,0],[z1-.01,h*.62],[z1-.05,h*.85],[z1-.16,h-.01],[z0+.06,h]],v=[];for(let k=0;k<bow.length-1;k++){const [a,b]=[bow[k],bow[k+1]],P=(e,[c,t])=>[e,y+t,c];v.push(...P(x0,a),...P(x1,a),...P(x1,b),...P(x0,a),...P(x1,b),...P(x0,b));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(v.length/3*2),2));g.computeVertexNormals();put('glass',0xffffff,g,1,false);
  for(const e of [x0+.012,x1-.012])for(let k=0;k<bow.length-1;k++)rod('steel',0xb9bdb8,V(e,y+bow[k][1],bow[k][0]),V(e,y+bow[k+1][1],bow[k+1][0]),.008,.008,6);
  rod('steel',0xb9bdb8,V(x0,y+h,z0+.06),V(x1,y+h,z0+.06),.012);soft('lamp',0xffffff,x,y+h-.03,z0+.1,w-.08,.012,.03,.004);
 }
 function counter(x,z,w,d,top,paint,wood){
  soft('inside',0x1c1f1e,x,F,z,w-.1,.1,d-.12,.01);soft('inside',paint,x,F+.1,z,w-.02,top-F-.17,d-.03,.012,.82);const fz=z+d/2-.01,k=Math.round(w/.85),p=(w-.16)/k;
  for(let i=0;i<k;i++){const cx=x-(w-.16)/2+(i+.5)*p,hgt=top-F-.42;for(const e of [-1,1]){soft('inside',paint,cx+e*(p/2-.05),F+.22,fz,.06,hgt,.03,.008);soft('inside',paint,cx,F+.22+(e>0?hgt-.06:0),fz,p-.1,.06,.03,.008);}}
  soft('satin',wood,x,top-.07,z,w+.2,.07,d+.1,.02);rod('steel',0xb08d57,V(x-w/2+.2,F+.24,fz+.1),V(x+w/2-.2,F+.24,fz+.1),.02);for(let i=0;i<4;i++)rod('steel',0xb08d57,V(x-w/2+.35+i*(w-.7)/3,F+.24,fz),V(x-w/2+.35+i*(w-.7)/3,F+.24,fz+.1),.01);
 }
 function shelf(x,y,z,w,d=.27){soft('satin',OAK,x,y-.035,z+d/2,w,.035,d,.008);for(const e of [-1,1]){rod('metal',IRON,V(x+e*(w/2-.2),y-.035,z+d-.04),V(x+e*(w/2-.2),y-.2,z+.01),.009);}}
 function mug(x,y,z,c){turned('satin',c,x,y,z,[[0,0],[.038,0],[.042,.01],[.042,.095],[.037,.095],[.036,.02],[0,.018]],16);const g=new THREE.TorusGeometry(.024,.007,seg(6,3),seg(10,6));g.translate(x+.048,y+.05,z);put('satin',c,g);}
 function jar(x,y,z,c){disc('satin',c,x,y+.004,z,.05,.12,16);turned('glass',0xffffff,x,y,z,[[0,0],[.058,0],[.058,.16],[.045,.18]],16);disc('satin',WALNUT,x,y+.18,z,.048,.025,16);}
 function bag(x,y,z,c){soft('inside',c,x,y,z,.13,.23,.085,.014);soft('inside',CREAM,x,y+.07,z+.042,.085,.085,.006,.002);soft('inside',IRON,x,y+.215,z,.12,.02,.03,.005);}
 function bottle(x,y,z,c){turned('satin',c,x,y,z,[[0,0],[.034,0],[.036,.15],[.014,.2],[.013,.25],[0,.25]],14);disc('steel',0x2b2b2b,x,y+.25,z,.014,.03,10);}
 function plant(x,y,z,r,h,leaves,pot=0xa8674a){turned('inside',pot,x,y,z,[[0,0],[r*.72,0],[r,h],[r*1.08,h],[r*1.08,h*.86],[r*.9,h*.86]],18);disc('inside',0x33271f,x,y+h*.86,z,r*.86,.01,16);
  for(let k=0;k<leaves;k++){const a=k*2.4,lean=.25+rnd()*.75,len=(.8+rnd()*.7)*h*2.1,g=new THREE.PlaneGeometry(len*.2,len,2,seg(6,3)),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=(p.getY(i)/len+.5);p.setXYZ(i,p.getX(i)*Math.sin(Math.PI*Math.min(1,.1+t*.9))*1.25,t*len*(1-.3*lean*t),t*t*len*lean*.55+Math.abs(p.getX(i))*.35);}g.computeVertexNormals();g.rotateY(a);g.translate(x,y+h*.86,z);put('leaf',[0x4c7340,0x5d8549,0x3f6338][k%3],g,.65);}}
 function hangingPlant(x,y,z,roof){turned('inside',[0xcabda5,0xb8673f,0x5f7a66][Math.floor(rnd()*3)],x,y,z,[[0,0],[.09,.01],[.14,.09],[.145,.16],[.125,.16]],18);for(let k=0;k<3;k++)rod('inside',0xcdb993,V(x+Math.cos(k*2.09)*.135,y+.15,z+Math.sin(k*2.09)*.135),V(x,Math.min(roof,y+.75),z),.003,.003,4);rod('inside',0xcdb993,V(x,y+.74,z),V(x,roof,z),.003,.003,4);
  for(let k=0;k<11;k++){const a=k*.571+rnd()*.3,len=.28+rnd()*.5,ox=Math.cos(a),oz=Math.sin(a);bend('leaf',0x4c7340,[V(x+ox*.08,y+.16,z+oz*.08),V(x+ox*.19,y+.13,z+oz*.17),V(x+ox*.21,y-len*.5,z+oz*.18),V(x+ox*.2,y-len,z+oz*.17)],.0035,6,4);const m=Math.ceil(len/(lite?.09:.055))+1;for(let i=0;i<m;i++){const g=new THREE.PlaneGeometry(.055,.075,1,2),p=g.attributes.position;for(let j=0;j<p.count;j++)if(Math.abs(p.getY(j))>.03)p.setX(j,p.getX(j)*.25);g.computeVertexNormals();g.rotateX(-.7);g.rotateY(a+(i%2?1:-1)*.9+1.57);g.translate(x+ox*(.2+(i%2)*.025),y+.12-i*len/m,z+oz*(.18+(i%2)*.02));put('leaf',[0x5d8549,0x4c7340,0x6f9553][(i+k)%3],g,.8);}}}
 function basket(x,y,z,r){turned('inside',0xa87b48,x,y,z,[[0,0],[r*.8,0],[r,.09],[r*1.04,.1],[r*.95,.09],[r*.76,.02],[0,.02]],20);}
 // Local z faces the room; `turn` sets it against a wall.
 function bookcase(x,z,turn){place(x,F,z,turn);shade(x,z,turn?.55:1.15,turn?1.15:.55,.6,.45);for(const e of [-1,1])soft('satin',OAK,e*.89,0,0,.04,1.62,.32,.006);soft('inside',0x4a3626,0,0,-.15,1.76,1.6,.015,.004);for(const y of [.06,.46,.86,1.22,1.58])soft('satin',OAK,0,y,0,1.76,.035,.31,.006);
  const tones=[BERRY,0x3f5b6b,MUSTARD,SAGE,CREAM,0x6b4630,0x2f4d41,0xb8673f];for(const [y,room] of [[.495,.33],[.895,.29],[1.255,.29]]){let u=-.84;while(u<.8){if(rnd()<.12){u+=.09;continue;}const w=.022+rnd()*.034,h=room*(.66+rnd()*.26);if(u+w>.85)break;soft('inside',tones[Math.floor(rnd()*8)],u+w/2,y,.02,w,h,.2,.003);u+=w+.002;}}
  for(const [u,c,d] of [[-.56,0x3f5b6b,CREAM],[0,0xb4382c,GOLD],[.56,SAGE,CREAM]])for(let k=0;k<3;k++){soft('inside',[c,d,tones[(k+3)%8]][k],u,.097+k*.075,.01,.42-k*.03,.07,.26,.006);}
  plant(-.6,1.615,0,.08,.13,18,CREAM);soft('satin',0xb08d57,.1,1.615,.02,.2,.24,.02,.004);soft('inside',CREAM,.1,1.635,.032,.16,.2,.006,.002);turned('satin',SAGE,.62,1.615,0,[[0,0],[.06,0],[.085,.09],[.04,.18],[.05,.21],[0,.2]],18);place(0,0,0);}
 function sideboard(x,z){shade(x,z+.1,1.35,.55,.65,.5);soft('inside',0x2f4d41,x,F+.08,z,2.1,.74,.42,.012,.8);soft('inside',0x1c1f1e,x,F,z,2,.08,.36,.006);soft('satin',WALNUT,x,F+.82,z,2.2,.045,.47,.012);for(let k=0;k<4;k++){soft('inside',0x3a5d4f,x-.78+k*.52,F+.13,z+.215,.46,.63,.02,.006);ball('steel',0xb08d57,x-.62+k*.52-(k%2)*.32,F+.6,z+.238,.016);}
  const y=F+.865;turned('glass',0xffffff,x-.72,y+.12,z,[[0,0],[.12,0],[.125,.34],[.11,.36]],24);turned('metal',IRON,x-.72,y,z,[[.1,0],[.13,0],[.13,.012],[.12,.12],[0,.12]],20);disc('satin',WALNUT,x-.72,y+.48,z,.115,.025,22);rod('steel',0xc9ccc8,V(x-.72,y+.17,z+.12),V(x-.72,y+.17,z+.18),.012);for(let k=0;k<5;k++)ball('satin',k%2?0xe8c84a:0x9bbd62,x-.72+Math.cos(k*1.3)*.06,y+.2+k*.045,z+Math.sin(k*1.3)*.06,.032);
  for(let c=0;c<3;c++)for(let k=0;k<4;k++)turned('glass',0xffffff,x-.4+c*.1,y+k*.045,z+.03,[[0,.004],[.032,0],[.041,.11]],14);for(const [u,c] of [[0,SAGE],[.16,CREAM]]){turned('satin',c,x+u,y,z,[[0,0],[.05,0],[.055,.12],[.048,.12],[.045,.01]],16);for(let k=0;k<6;k++)rod('steel',0xc4c8c4,V(x+u+Math.cos(k)*.02,y+.02,z+Math.sin(k)*.02),V(x+u+Math.cos(k)*.05,y+.21,z+Math.sin(k)*.05),.004,.006,5);}
  soft('inside',CREAM,x+.38,y,z+.02,.17,.09,.17,.004);for(let k=0;k<5;k++)soft('satin',[0x6b4630,0x7d5538][k%2],x+.78,y+k*.022,z,.42,.018,.32,.006);}
 function coatStand(x,z){turned('satin',WALNUT,x,F,z,[[0,.03],[.17,.02],[.17,.035],[.03,.06],[.022,1.62],[.03,1.66],[0,1.69]],16);shade(x,z,.36,.36,.5,.1);for(let k=0;k<4;k++){const a=k*1.57+.4,c=Math.cos(a),s=Math.sin(a)*.6;bend('satin',WALNUT,[V(x,F+1.5,z),V(x+c*.1,F+1.52,z+s*.1),V(x+c*.17,F+1.62,z+s*.17)],.01,6,6);}
  for(const [dx,c,h] of [[-.12,0x3f5b6b,.8],[.13,MUSTARD,.62]]){const g=new THREE.CylinderGeometry(.05,.13,h,12,3);g.scale(1,1,.62);g.translate(x+dx,F+1.5-h/2,z+.02);put('inside',c,g,.7);}const u=new THREE.ConeGeometry(.05,.62,10);u.rotateX(Math.PI);u.translate(x+.02,F+.38,z+.12);put('inside',0x8a2f2a,u);}
 // Framed landscape, mounted flat on a wall. `wall` turns it to face the room.
 function picture(x,y,z,turn,w,h,[sky,far,near]){place(x,y,z,turn);soft('satin',WALNUT,0,0,.02,w,h,.035,.008);soft('inside',CREAM,0,.05,.034,w-.1,h-.1,.012,.002);const iw=w-.26,ih=h-.26;soft('inside',sky,0,.13,.038,iw,ih,.01,.002);ball('inside',0xf0cf8a,iw*.22,.13+ih*.68,.041,.05,1,1,.08);
  for(const [c,base,amp,o] of [[far,.46,.12,.0455],[near,.24,.09,.048]]){const s=new THREE.Shape();s.moveTo(-iw/2,.13);for(let i=0;i<=14;i++)s.lineTo(-iw/2+iw*i/14,.13+ih*(base+amp*Math.sin(i*.62+base*9)));s.lineTo(iw/2,.13);const g=new THREE.ShapeGeometry(s);g.translate(0,0,o);put('inside',c,g,1,false);}
  place(0,0,0);}
 function clock(x,y,z,turn){place(x,y,z,turn);const g=new THREE.CylinderGeometry(.2,.2,.04,32);g.rotateX(Math.PI/2);g.translate(0,0,.02);put('satin',IRON,g);const f=new THREE.CylinderGeometry(.175,.175,.01,32);f.rotateX(Math.PI/2);f.translate(0,0,.042);put('inside',CREAM,f);for(let k=0;k<12;k++){const a=k*Math.PI/6,b=new THREE.BoxGeometry(.01,.026,.004);b.translate(0,.15,0);b.rotateZ(a);b.translate(0,0,.049);put('inside',IRON,b,1,false);}for(const [a,l] of [[-.95,.09],[1.1,.13]]){const b=new THREE.BoxGeometry(.012,l,.004);b.translate(0,l/2,0);b.rotateZ(a);b.translate(0,0,.053);put('inside',IRON,b,1,false);}place(0,0,0);}
 function rug(x,z,w,d,c,edge){soft('inside',edge,x,F+.012,z,w,.014,d,.005);soft('inside',c,x,F+.014,z,w-.24,.015,d-.24,.005);for(const k of [-1,1])soft('inside',edge,x,F+.018,z+k*(d/2-.3),w-.44,.0145,.08,.004);}
 // Hanging sign with the same words as the classic one.
 function hanging(face,row,x,y,z,w,h,size,drop){soft('satin',0x213530,x,y-h/2,z,w,h,.05,.012);for(const e of [-1,1])rod('metal',IRON,V(x+e*(w/2-.2),y+h/2,z),V(x+e*(w/2-.2),drop,z),.007);letters(face,row,0,y,.032,size);}

 function cafe(){
  kit.start('cafe');place(0,0,0);const B=-40.7,top=1.35;
  counter(-24,-38.8,6,1.25,top,0x2f4d41,WALNUT);hanging(kit.face(-22.1,-39.6,[0,1]),0,-22.1,2.62,-39.6,2.3,.42,.3,4.1);
  // Espresso machine: the two spouts stay above the cups cafe-activity.js moves about.
  soft('steel',0xb9beba,-25.5,1.46,-39.5,1.42,.5,.52,.05);soft('satin',0x7d2a26,-25.5,1.93,-39.48,1.5,.1,.58,.03);soft('steel',0x9aa09c,-25.5,top,-39.24,1.4,.045,.74,.012);soft('satin',0x20201f,-25.5,top+.04,-39.07,1.2,.012,.32,.004);
  for(const x of [-25.95,-25.05])rod('steel',0x7e8480,V(x-.2,top,-39.62),V(x-.2,1.5,-39.62),.03);
  for(const x of [-25.85,-25.2]){rod('steel',0xc9ccc8,V(x,1.74,-39.26),V(x,1.74,-39.05),.045);rod('steel',0xc9ccc8,V(x,1.76,-39.05),V(x,1.66,-39.05),.05);rod('satin',0x1d1815,V(x,1.675,-39.02),V(x,1.655,-38.84),.013,.017);rod('steel',0xc9ccc8,V(x,1.66,-39.05),V(x,1.61,-39.05),.014);}
  for(const e of [-26.12,-24.88])bend('steel',0xc9ccc8,[V(e,1.8,-39.24),V(e,1.76,-39.1),V(e,1.5,-39.06)],.008,8,6);
  for(const x of [-25.62,-25.4]){const g=new THREE.CylinderGeometry(.038,.038,.02,18);g.rotateX(Math.PI/2);g.translate(x,1.82,-39.23);put('satin',CREAM,g);}
  for(let k=0;k<12;k++)mug(-26.05+k%6*.2,2.03,-39.6+Math.floor(k/6)*.17,[CREAM,0xdcd2bd,0x7f9488][k%3]);
  // Grinder, tray, till and card reader.
  soft('satin',0x262c2b,-26.72,top,-39.2,.2,.36,.26,.03);turned('glass',0xffffff,-26.72,1.71,-39.2,[[.05,0],[.1,.12],[.1,.24]],18);disc('satin',CHOC,-26.72,1.72,-39.2,.05,.13,14,.09);disc('satin',0x262c2b,-26.72,1.95,-39.2,.104,.02,18);
  soft('satin',OAK,-26.5,top,-38.45,.76,.018,.46,.008);for(const e of [-1,1])soft('satin',OAK,-26.5+e*.37,top,-38.45,.02,.045,.46,.008);
  soft('satin',0x20262a,-22,top,-38.72,.24,.03,.2,.01);rod('steel',0x9a9f9b,V(-22,top,-38.74),V(-22,1.58,-38.78),.018);soft('satin',0x191d20,-22,1.5,-38.79,.42,.28,.025,.012,1,.32);soft('lamp',0xffffff,-22,1.525,-38.806,.37,.23,.006,.002,1,.32);
  soft('satin',0x191d20,-21.6,top,-38.4,.09,.035,.16,.01,1,.12);
  displayCase(-24.35,-22.5,-38.95,-38.38,top,.52);
  for(const [x,c] of [[-21.35,BERRY],[-21.22,MUSTARD]])jar(x,top,-38.95,c);
  // Shelves behind the counter, in reach but clear of the cashier.
  for(const [y,x,w] of [[1.62,-22,3.3],[2.12,-22,3.3]])shelf(x,y,B,w);shelf(-26.2,1.62,B,3.4);shelf(-26.2,2.05,B,3.4);
  for(let k=0;k<9;k++)bag(-23.45+k*.19,1.62,B+.13,[0x6b4630,0x2f4d41,0x8a5a3a][k%3]);for(let k=0;k<6;k++)jar(-21.55+k*.2,1.62,B+.13,[CHOC,GOLD,0xd9c7a0,0x6f7f4a][k%4]);for(let k=0;k<11;k++)mug(-23.4+k*.16,2.12,B+.13,[CREAM,0x7f9488,MUSTARD][k%3]);plant(-20.75,2.12,B+.13,.075,.12,16);plant(-21.25,2.12,B+.13,.06,.1,12,0x7f9488);
  for(let k=0;k<13;k++)bottle(-27.65+k*.13,1.62,B+.12,[0x7a3b22,0xb7772e,0x5a7050,0xa8a08c][k%4]);for(let k=0;k<6;k++)jar(-25.75+k*.2,1.62,B+.13,[0xc99a57,CHOC,0xe3d6b6][k%3]);for(let k=0;k<9;k++)cup(-27.6+k*.22,2.05,B+.14,CREAM,false);for(let k=0;k<4;k++)bag(-25.4+k*.2,2.05,B+.13,[0x8a5a3a,0x6b4630][k%2]);
  // Frame for the ticket board that cafe-activity.js writes on.
  for(const e of [-1,1]){soft('satin',WALNUT,-26.2+e*1.94,2.33,B+.035,.08,1.04,.07,.01);soft('satin',WALNUT,-26.2,e>0?3.3:2.31,B+.035,3.96,.08,.07,.01);}
  // Room: rug, pictures, clock, a rail over the panelling, ceiling beams and corner plants.
  rug(-36.4,-35.6,5,4.6,0x8a4a3a,0xd9c7a4);rug(-30,-36,3.9,2.9,0x4f6a5e,0xd9c7a4);rug(-26.3,-33.6,3.7,2.8,0x7a5a3a,0xd9c7a4);rug(-36.5,-29,6.9,2.1,0x51606b,0xd3c6ab);rug(-30,-28.35,2.3,1.15,0x3a342c,0x57493a);
  for(const [x,z,w,d,k,f] of [[-24,-38.75,3.5,1.15,.78,.72],[-30,-40.9,10.9,.75,.5,.2],[-40.9,-34,.75,7,.5,.2],[-19.1,-34,.75,7,.5,.2]])shade(x,z,w,d,k,f);
  // Counter clutter. The pick-up tray and the spot where the player's order appears stay clear.
  for(let k=0;k<3;k++){for(let i=0;i<5+k;i++)turned('inside',CREAM,-24.5+k*.12,top+i*.028,-39.2,[[.034,0],[.045,.1],[.047,.1]],12);}
  place(-21.24,0,-38.5);posy(top);place(0,0,0);jar(-22.32,top,-38.37,GOLD);soft('satin',0x20262a,-21.62,top,-38.62,.16,.1,.11,.01);soft('inside',CREAM,-21.62,top+.1,-38.62,.13,.012,.08,.003);menu(-21.42,top,-38.36,0);
  basket(-24.05,1.87,-38.72,.19);for(let k=0;k<6;k++)ball('satin',[0xb4382c,0x8fa648,0xd58f35][k%3],-24.05+Math.cos(k*1.05)*.1,1.99,-38.72+Math.sin(k*1.05)*.07,.048);cake(-23.5,1.87,-38.72,CHOC,CREAM);basket(-22.95,1.87,-38.72,.2);for(let k=0;k<4;k++)loaf(-23.02+k*.05,1.95+k%2*.03,-38.72,.26,.3+k*.5);
  // West wall: a bookcase with games to borrow. Back wall: water, cups and cutlery to help yourself.
  bookcase(-40.5,-35.7,Math.PI/2);sideboard(-32.9,-40.46);
  // Sofa corner: side table and floor lamp.
  disc('satin',WALNUT,-35.6,.72,-38.15,.18,.03,24);turned('metal',IRON,-35.6,F,-38.15,[[0,.02],[.15,.012],[.02,.03],[.016,.5],[0,.5]],18);soft('inside',BERRY,-35.63,.75,-38.17,.16,.03,.21,.004);soft('inside',0x3f5b6b,-35.62,.78,-38.16,.15,.025,.2,.004);cup(-35.53,.805,-38.1);shade(-35.6,-38.15,.35,.35,.5,0);
  turned('metal',IRON,-38.37,F,-38.3,[[0,.025],[.15,.015],[.02,.03],[.012,1.55],[0,1.55]],18);const g=new THREE.CylinderGeometry(.13,.21,.26,24,1,true);g.translate(-38.37,1.83,-38.3);put('shade',0xffffff,g);ball('bulb',0xffffff,-38.37,1.8,-38.3,.06);
  coatStand(-32.05,-27.32);
  // Plants: tall ones by walls and furniture, trailing ones along the window.
  for(const [x,z,h,c] of [[-40.52,-32.4,.5,0xb8673f],[-19.48,-28.1,.52,0x5f7a66],[-28.4,-40.58,.48,0xcabda5],[-19.5,-33.5,.42,0xb8673f]]){plant(x,F,z,h*.38,h,38,c);shade(x,z,.42,.42,.55,.1);}
  for(const x of [-39.3,-36.5,-33.7,-26.3,-23.4,-20.7])hangingPlant(x,3.05,-27.75,4.05);
  // Small warm bulbs along the window head.
  for(const [a,b] of [[-40.4,-31.6],[-28.4,-19.6]]){const n=12,p=[];for(let k=0;k<=n;k++)p.push(V(a+(b-a)*k/n,3.62-(k%2?.13:0),-27.42));bend('metal',IRON,p,.006,n*3,4);for(let k=1;k<n;k+=2)ball('bulb',0xffffff,p[k].x,p[k].y-.05,p[k].z,.035);}
picture(-38.1,1.9,B,0,1.25,.95,[0xb9cfd2,0x7f9a86,0x4e6b51]);picture(-36.2,1.9,B,0,1.25,.95,[0xe3b98a,0xa9705a,0x6b4238]);picture(-33.6,1.75,B,0,.95,1.25,[0xc9d6cf,0x6f8fa0,0x3f5b6b]);clock(-31.4,2.75,B,0);
  picture(-40.7,1.8,-30.6,Math.PI/2,1.5,1.05,[0xd9d3bd,0x9aa67c,0x5d6f45]);picture(-19.3,1.8,-31.5,-Math.PI/2,1.5,1.05,[0xaec6cf,0x6d8a99,0x3d5566]);picture(-19.3,1.8,-34.4,-Math.PI/2,1.1,1.05,[0xe8c79a,0xc07f55,0x7a4632]);
  kit.box('satin',WALNUT,-30,1.28,B+.02,21.3,.07,.06);for(const x of [-40.68,-19.32])kit.box('satin',WALNUT,x,1.28,-34,.06,.07,13.5);
  for(let k=0;k<6;k++)kit.box('inside',0x6e5138,-39+k*3.6,3.9,-34,.2,.2,13.6,1,1,false);
  for(const x of [-40.52,-19.48])plant(x,F,-40.52,.15,.34,26,0xcabda5);
  soft('satin',0x213530,-30.2,1.72,B+.015,1.1,.62,.03,.01);letters(kit.face(-30.2,B+.03,[0,1]),2,0,2.12,.012,.12);for(let k=0;k<4;k++){soft('inside',0xd8cfb8,-30.45,1.8+k*.07,B+.033,.42,.012,.004,.001);soft('inside',GOLD,-29.86,1.8+k*.07,B+.033,.1,.012,.004,.001);}
 }
 function bakery(){
  kit.start('bakery');place(0,0,0);const B=-99.7,top=1.36;
  counter(-38.5,-97,5,1.3,top,0x35575d,0xcfc6b4);
  // Two cases with a gap between them, where a finished order is set down.
  displayCase(-40.95,-38.5,-97.45,-96.5,top,.55);displayCase(-37.5,-36.65,-97.45,-96.5,top,.55,2);
  soft('satin',OAK,-38,top,-96.45,.74,.012,.42,.005);soft('satin',0x191d20,-36.32,top,-96.75,.09,.035,.16,.01,1,.12);
  hanging(kit.face(-38.5,-97,[0,1]),0,-38.5,2.62,-97,2.7,.46,.34,3.98);
  soft('satin',0x213530,-42.4,2.62,B+.03,4.4,.62,.05,.012);letters(kit.face(-42.4,B+.055,[0,1]),1,0,2.93,.012,.42);
  // Bread wall.
  for(const y of [1.2,1.62,2.06])for(const [x,w] of [[-42.4,5.6],[-37.7,3.3]]){shelf(x,y,B,w,.32);soft('satin',OAK,x,y,B+.31,w,.05,.015,.004);}
  for(let k=0;k<13;k++)loaf(-44.95+k*.42,1.2,B+.17,.33);for(let k=0;k<18;k++)loaf(-45.05+k*.31,1.62,B+.17,.25,1.57);for(let k=0;k<22;k++){const g=new THREE.CapsuleGeometry(.034,.4,4,9);g.rotateX(-.25);g.translate(-45+k*.245,2.31,B+.13);put('inside',k%3?CRUST:GOLD,g,.75);}
  for(let k=0;k<8;k++)loaf(-39.1+k*.4,1.2,B+.17,.32);for(let k=0;k<5;k++)cake(-39+k*.64,1.62,B+.17,[CREAM,0xe6b9b4,CHOC,CREAM,0xe3cf9a][k],[BERRY,CREAM,GOLD,CHOC,CREAM][k]);for(let k=0;k<7;k++)jar(-39.05+k*.22,2.06,B+.15,[0xe3d6b6,GOLD,CHOC][k%3]);for(let k=0;k<5;k++)bag(-37.35+k*.24,2.06,B+.14,[0xd8c49b,0x35575d][k%2]);
  rug(-45,-88,3.9,3,0x3f6066,0xd9cfba);rug(-37.6,-86.7,3.2,7.4,0x7a4a40,0xd9cfba);rug(-46.5,-83.8,3.2,1.9,0x7a4a40,0xd9cfba);rug(-42,-81.2,2.2,1.1,0x3a342c,0x57493a);
  for(const [x,z,w,d,k,f] of [[-38.5,-96.95,3,1.15,.78,.7],[-42,-99.9,6.8,.75,.5,.2],[-48.9,-90,.75,10,.5,.2],[-35.1,-90,.75,10,.5,.2],[-45,-95,1.15,.6,.5,.3]])shade(x,z,w,d,k,f);
  bookcase(-48.5,-91.3,Math.PI/2);place(-40.75,0,-96.2);menu(0,top,0,0);place(0,0,0);
  for(const [x,z,h,c] of [[-48.52,-81,.52,0xb8673f],[-35.48,-81,.52,0x7f9488],[-35.5,-92,.46,0xcabda5],[-48.52,-85.7,.4,0x5f7a66]]){plant(x,F,z,h*.38,h,38,c);shade(x,z,.42,.42,.55,.1);}
  for(const x of [-47.6,-45.6,-38.4,-36.4])hangingPlant(x,3,-80.75,3.93);

  const W=-48.7,E=-35.3;picture(W,1.8,-86.3,Math.PI/2,1.4,1.05,[0xf0d8b0,0xd19a62,0x8d5a3a]);picture(W,1.8,-89,Math.PI/2,1.1,1.05,[0xb9cfd2,0x7f9a86,0x4e6b51]);picture(W,1.8,-93.5,Math.PI/2,1.5,1.05,[0xc9d6cf,0x9aa67c,0x5d6f45]);picture(E,1.8,-86,-Math.PI/2,1.5,1.05,[0xe3b98a,0xa9705a,0x6b4238]);picture(E,1.8,-90,-Math.PI/2,1.1,1.05,[0xaec6cf,0x6d8a99,0x3d5566]);clock(E,2.7,-93.2,-Math.PI/2);
  kit.box('satin',0x3b565b,-42,1.28,B+.02,13.3,.07,.06);for(const x of [-48.68,-35.32])kit.box('satin',0x3b565b,x,1.28,-90,.06,.07,19.5);
  for(let k=0;k<5;k++)kit.box('inside',0x8b6a4a,-42,3.78,-96.5+k*3.6,13.4,.2,.2,1,1,false);
  plant(-48.52,F,-99.52,.15,.34,26,0xcabda5);
 }
}
