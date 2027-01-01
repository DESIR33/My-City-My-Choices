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
// `only` names one room. `lite` keeps every piece but rounds it with about half the sides, for phones.
export function buildCivicInteriors({visualKit,document=globalThis.document,furniture,only=null,lite=false,name='New look cafe and bakery'}){
 const wanted=id=>!only||id===only,seg=(n,least=4)=>lite?Math.max(least,Math.round(n*.45)):n;
 const kit=createFacadeKit({visualKit,name,lite}),letters=kit.lettering(document,[{text:'ORDER HERE',colour:'#f0dfb6'},{text:'FRESHLY BAKED',colour:'#f0dfb6'},{text:'COFFEE  TEA  LUNCH',colour:'#f0dfb6'},...['TODAY’S BAKE','Bread rolls','Croissants','Blueberry muffins','Cold milk'].map(text=>({text,colour:'#ece6d6'}))]);
 const dark=[];let at=new THREE.Matrix4(),n=11;const rnd=()=>{n=(n*16807+11)%2147483647;return n/2147483647;};
 const place=(x,y,z,turn=0)=>{at=new THREE.Matrix4().makeRotationY(turn).setPosition(x,y,z);};
 const put=(m,c,g,low=1,shadow=true)=>kit.shape(m,c,g.applyMatrix4(at),low,shadow);
 // y is the foot of the piece, as in the facade kit.
 const soft=(m,c,x,y,z,w,h,d,r=.02,low=1,tilt=0)=>{const thin=Math.min(w,h,d),g=lite&&thin<.12?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,lite||thin<.06?1:2,Math.min(r,w/2.01,h/2.01,d/2.01));if(tilt)g.rotateX(tilt);g.translate(x,y+h/2,z);put(m,c,g,low);};
 const rod=(m,c,a,b,r0,r1=r0,sides=8)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),seg(sides,3),1,lite&&Math.max(r0,r1)<.012);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);put(m,c,g);};
 const bend=(m,c,points,r,steps=12,sides=7)=>put(m,c,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),seg(steps,3),r,seg(sides,3)));
 const turned=(m,c,x,y,z,profile,sides=24,low=1)=>{const g=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),seg(sides,8));g.translate(x,y,z);put(m,c,g,low);};
 const disc=(m,c,x,y,z,r,h,sides=20,top=r)=>{const g=new THREE.CylinderGeometry(top,r,h,seg(sides,8));g.translate(x,y+h/2,z);put(m,c,g);};
 const ball=(m,c,x,y,z,r,sx=1,sy=1,sz=1,turn=0)=>{const g=new THREE.SphereGeometry(r,m==='crust'?seg(10,6):seg(12,6),m==='crust'?seg(6,4):seg(8,4));g.scale(sx,sy,sz);g.rotateY(turn);g.translate(x,y,z);put(m,c,g,.72);};

 const PASTRIES=[(x,y,z)=>croissant(x,y,z,.5),(x,y,z)=>donut(x,y,z,CHOC),tart,(x,y,z)=>ball('crust',CRUST,x,y+.03,z,.055,1,.62,1),(x,y,z)=>donut(x,y,z,0xd88a9a)];

 for(const f of furniture){if(!wanted(f.z<-60?'bakery':'cafe'))continue;const indoor=f.z<-27&&f.z>-41||f.z<-80;kit.start(f.z<-60?'bakery':'cafe');place(f.x,F,f.z,f.heading||0);
  if(f.kind==='table'){if(f.umbrella)terraceTable(f.z<-60);else{const small=f.size<1.2;small?bistroTable(f.z<-60):roomTable();shade(f.x,f.z,small?.62:1.12,small?.62:1.12,.62,0);}}else if(f.kind==='sofa'){sofa();shade(f.x,f.z,1.5,.72,.7,.6);}else if(f.kind==='bench')bench(indoor);else if(indoor){roomChair();shade(f.x,f.z,.42,.42,.4,.1);}else terraceChair(f.z<-60);}
 if(wanted('cafe'))cafe();if(wanted('bakery'))bakery();if(only==='market')market();
 const set=kit.finish(),shadows=furnitureShadows(dark,name+': contact shadows');set.group.add(shadows);return {...set,shadows,materials:kit.materials};

 // Soft dark patches where furniture meets the floor: the lamps above cast no shadow maps, and these are what
 // stops furniture floating. `flat` is the share of the patch that is fully dark before it fades.
 function shade(x,z,w,d,strength,flat){dark.push([x,z,w,d,strength,flat]);}
 function roomChair(){
  soft('timber',OAK,0,.535,0,.46,.04,.45,.018);soft('fabric',SAGE,0,.565,.01,.41,.035,.4,.017);
  for(const x of [-1,1]){rod('timber',OAK,V(x*.18,.54,.17),V(x*.215,0,.21),.019,.014);rod('timber',OAK,V(x*.18,.54,-.17),V(x*.215,0,-.24),.019,.014);rod('timber',OAK,V(x*.196,.24,.188),V(x*.196,.24,-.202),.009);
   bend('timber',OAK,[V(x*.19,.55,-.19),V(x*.2,.8,-.235),V(x*.185,1.08,-.29)],.016,8);}
  rod('timber',OAK,V(-.196,.29,.19),V(.196,.29,.19),.009);
  bend('timber',OAK,[V(-.2,1.06,-.285),V(-.1,1.095,-.315),V(.1,1.095,-.315),V(.2,1.06,-.285)],.026,10);bend('timber',OAK,[V(-.19,.86,-.25),V(0,.875,-.275),V(.19,.86,-.25)],.014,8);
  for(const x of [-.12,-.04,.04,.12])rod('timber',OAK,V(x,.555,-.19),V(x,.87,-.268),.008,.007,6);
 }
 function terraceChair(bakery){
  const paint=bakery?0x2b4a50:0x2c4438;
  for(let k=0;k<6;k++)soft('paint',paint,0,.575,-.19+k*.076,.46,.022,.058,.008);
  for(const x of [-1,1]){bend('metal',paint,[V(x*.24,0,.25),V(x*.235,.5,.21),V(x*.235,.78,.2),V(x*.235,.82,.1),V(x*.235,.82,-.22)],.013,14);bend('metal',paint,[V(x*.24,0,-.27),V(x*.225,.56,-.2),V(x*.215,1.02,-.29)],.013,10);rod('metal',paint,V(x*.232,.565,.2),V(x*.225,.565,-.21),.01);}
  for(let k=0;k<4;k++){const y=.7+k*.095,z=-.222-k*.02;bend('paint',paint,[V(-.215,y,z),V(0,y+.004,z-.03),V(.215,y,z)],.021,8,6);}
 }
 function bench(indoor){
  const m=indoor?'timber':'paint',c=indoor?OAK:0x86603f;
  for(let k=0;k<5;k++)soft(m,c,0,.565,-.2+k*.1,1.74,.035,.08,.01);for(let k=0;k<3;k++)soft(m,c,0,.7+k*.13,-.265-k*.018,1.74,.09,.03,.01,1,-.13);
  for(const x of [-.78,.78]){bend('metal',IRON,[V(x,0,.25),V(x,.32,.19),V(x,.55,.22),V(x,.82,.24),V(x,.85,.08),V(x,.83,-.24)],.02,18);bend('metal',IRON,[V(x,0,-.28),V(x,.32,-.2),V(x,.6,-.23),V(x,1.08,-.31)],.02,14);rod('metal',IRON,V(x,.55,.21),V(x,.55,-.23),.018);rod('metal',IRON,V(x,.3,.195),V(x,.3,-.2),.012);}
 }
 function sofa(){
  const c=0x4c6b63;soft('fabric',c,0,.13,-.01,2.34,.24,.8,.05,.8);
  for(const x of [-.66,0,.66]){soft('fabric',c,x,.36,.05,.655,.19,.66,.075);soft('fabric',c,x,.52,-.29,.645,.46,.18,.08,1,-.16);}
  for(const x of [-1.09,1.09]){soft('fabric',c,x,.14,0,.2,.66,.82,.085,.85);for(const z of [-.32,.32])rod('timber',WALNUT,V(x*.94,.15,z),V(x*.98,0,z),.026,.016);}
  soft('fabric',MUSTARD,-.78,.56,-.12,.38,.36,.13,.06,1,-.32);soft('fabric',CREAM,.8,.56,-.12,.38,.36,.13,.06,1,-.32);
 }
 function posy(y,z=0){turned('satin',CREAM,0,y,z,[[0,0],[.033,0],[.041,.014],[.045,.036],[.042,.06],[.032,.088],[.023,.108],[.022,.116],[.027,.125],[.023,.12]],22);for(let k=0;k<7;k++){const a=k*2.4,r=.02+rnd()*.045,h=.2+rnd()*.07;rod('leaf',0x55743f,V(0,y+.11,z),V(Math.cos(a)*r,y+h,z+Math.sin(a)*r),.0035,.0025,5);turned('leaf',[0xe6d7c8,BERRY,GOLD][k%3],Math.cos(a)*r,y+h-.012,z+Math.sin(a)*r,[[0,0],[.012,.003],[.019,.015],[.017,.032],[.007,.044],[.009,.034]],9,.7);if(k%2){const g=new THREE.PlaneGeometry(.018,.13,1,4),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=p.getY(i)/.13+.5;p.setXYZ(i,p.getX(i)*Math.sin(Math.PI*(.12+t*.88)),t*.125,t*t*.05);}g.computeVertexNormals();g.rotateY(a+1);g.translate(0,y+.1,z);put('leaf',0x55743f,g,.7);}}}
 function cup(x,y,z,c=CREAM,drink=true){turned('satin',c,x,y,z,[[0,.004],[.07,.004],[.075,.012],[.03,.014],[.034,.02],[.047,.07],[.043,.07],[.03,.03],[0,.028]],18);if(drink)disc('satin',0x3b2115,x,y+.055,z,.041,.003,16);const g=new THREE.TorusGeometry(.018,.005,seg(6,3),seg(10,6));g.translate(x+.055,y+.045,z);put('satin',c,g);}
 function roomTable(){
  disc('timber',WALNUT,0,.815,0,.79,.045,44,.8);disc('satin',0x3e2a1c,0,.795,0,.74,.022,36);
  turned('metal',IRON,0,0,0,[[0,.04],[.36,.03],[.36,.045],[.1,.075],[.05,.13],[.045,.72],[.16,.79],[.16,.8],[0,.8]],28);
  posy(.86);soft('satin',CREAM,.17,.86,.02,.09,.075,.05,.008);for(let k=0;k<4;k++)soft('satin',[0xd9d2c2,0xc7a56a][k%2],.14+k*.02,.88,.02,.012,.08,.04,.003);
  cup(-.38,.86,.16);cup(.36,.86,-.22);plate(-.34,.86,-.2,1);plate(.3,.86,.3,0);menu(.02,.86,-.34,.3);menu(-.08,.86,.38,2.9);
 }
 function plate(x,y,z,kind){turned('satin',CREAM,x,y,z,[[0,.004],[.09,.004],[.125,.016],[.122,.02],[.088,.01],[0,.01]],22);kind?croissant(x,y+.01,z,.8,1.1):tart(x,y+.01,z);rod('steel',0xb9bdb8,V(x+.155,y+.006,z-.07),V(x+.155,y+.006,z+.07),.005,.004,5);}
 // Folded card, standing.
 function menu(x,y,z,turn){for(const e of [-1,1]){const g=new THREE.BoxGeometry(.11,.17,.004);g.rotateX(e*.24);g.translate(0,.083,e*.021);g.rotateY(turn);g.translate(x,y,z);put('inside',0x2f4d41,g);const t=new THREE.BoxGeometry(.075,.012,.005);t.translate(0,.05,0);t.rotateX(e*.24);t.translate(0,.083,e*.022);t.rotateY(turn);t.translate(x,y,z);put('inside',GOLD,t);}}
 function bistroTable(blue){
  disc(blue?'marble':'timber',blue?0xe9e6df:WALNUT,0,.822,0,.45,.038,36,.455);const rim=new THREE.TorusGeometry(.453,.012,6,36);rim.rotateX(Math.PI/2);rim.translate(0,.842,0);put('steel',0xb08d57,rim);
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
 function croissant(x,y,z,turn=0,k=1){for(let i=0;i<7;i++){const a=(i/6-.5)*2.5,r=.034*(1-.62*Math.abs(i/6-.5)*1.7)*k;const g=new THREE.SphereGeometry(r,seg(8,5),seg(4,3));g.scale(.8,.85,1);g.rotateY(-a);g.translate(Math.sin(a)*.075*k,r*.8,Math.cos(a)*.075*k-.05*k);g.rotateY(turn);g.translate(x,y,z);put('crust',i%2?CRUST:GOLD,g,.7);}}
 function donut(x,y,z,icing){const g=new THREE.TorusGeometry(.05,.026,seg(8),seg(18,9));g.rotateX(Math.PI/2);g.translate(x,y+.026,z);put('crust',GOLD,g);const t=new THREE.TorusGeometry(.05,.0235,seg(6),seg(18,9));t.rotateX(Math.PI/2);t.scale(1,.8,1);t.translate(x,y+.037,z);put('satin',icing,t);if(!lite)for(let k=0;k<9;k++){const a=k*2.4,b=new THREE.BoxGeometry(.011,.003,.003);b.rotateY(a*3.1);b.translate(x+Math.cos(a)*(.04+k%3*.009),y+.0565-(k%3)*.0008,z+Math.sin(a)*(.04+k%3*.009));put('satin',[CREAM,MUSTARD,0x7fb0a8][k%3],b);}}
 function loaf(x,y,z,long=.3,turn=0){const g=new THREE.CapsuleGeometry(.068,long-.13,4,10);g.rotateZ(Math.PI/2);g.scale(1,.82,1.05);g.rotateY(turn);g.translate(x,y+.055,z);put('crust',CRUST,g,.75);const m=Math.round(long/.075);for(let k=0;k<m;k++){const c=new THREE.SphereGeometry(.03,lite?4:6,lite?2:3);c.scale(.28,.22,1.25);c.translate(0,.054,0);c.rotateY(.5);c.translate((k-(m-1)/2)*.07,0,0);c.rotateY(turn);c.translate(x,y+.055,z);put('inside',0xe6c795,c);}}
 // Round loaf with a cross cut in the top.
 function boule(x,y,z,r=.085,turn=0){ball('crust',CRUST,x,y+r*.62,z,r,1,.7,1);for(const a of [0,Math.PI/2]){const c=new THREE.SphereGeometry(r*.72,seg(10,6),4);c.scale(1,.12,.14);c.rotateY(a+turn);c.translate(x,y+r*1.31,z);put('inside',0xe6c795,c);}}
 function tinLoaf(x,y,z,turn=0){const g=lite?new THREE.BoxGeometry(.24,.1,.11):new RoundedBoxGeometry(.24,.1,.11,1,.018);g.translate(0,.05,0);const t=new THREE.CapsuleGeometry(.062,.125,lite?2:3,seg(10,7));t.rotateZ(Math.PI/2);t.scale(1,.72,1.02);t.translate(0,.1,0);for(const k of [g,t]){k.rotateY(turn);k.translate(x,y,z);put('crust',CRUST,k,.85);}}
 // Long, thin and pointed, with slanting cuts. Stands at x, y, z and leans by `lean` towards `turn`.
 function baguette(x,y,z,lean=0,turn=0,long=.5,r=.032){const m=new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(new THREE.Matrix4().makeRotationX(lean)),g=new THREE.LatheGeometry([0,.12,.32,.68,.88,1].map((t,i)=>new THREE.Vector2(r*[0,.72,1,1,.72,0][i]+1e-4,t*long)),seg(10,6));put('crust',CRUST,g.applyMatrix4(m));for(let k=0;k<4;k++){const c=new THREE.SphereGeometry(.03,lite?4:6,lite?2:4);c.scale(.35,1.05,.25);c.rotateZ(.5);c.translate(0,long*(.22+k*.19),r*.86);put('inside',0xe9cc9c,c.applyMatrix4(m));}}
 // Plain box for small things whose rounded edges nobody could see.
 function plank(material,c,x,y,z,w,h,d){const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);put(material,c,g);}
 // Round face on something that looks towards the room.
 function dial(m,c,x,y,z,r){const g=new THREE.CylinderGeometry(r,r,.008,seg(18,8));g.rotateX(Math.PI/2);g.translate(x,y,z);put(m,c,g);}
 // Woven basket: bands with uprights over them.
 function wicker(x,y,z,w,h,d){for(let k=0;k<(lite?2:4);k++)soft('inside',k%2?0x9c6f3f:0xb1824c,x,y+k*h/(lite?2:4),z,w+(k%2)*.012,h/(lite?2:4)-.004,d+(k%2)*.012,.012);const n=lite?0:Math.round(w/.05);for(let k=0;k<n;k++)for(const e of [-1,1])plank('inside',0xbd8f58,x-w/2+(k+.5)*w/n,y,z+e*(d/2+.008),.014,h,.01);soft('inside',0x8a6035,x,y+h-.012,z,w+.03,.022,d+.03,.01);}
 // Small card on a pick, for the price.
 function tag(x,y,z){const g=new THREE.BoxGeometry(.085,.05,.003);g.rotateX(-.3);g.translate(x,y+.035,z);put('inside',0xf5eedd,g);for(const [dy,w] of [[.045,.055],[.028,.032]]){const t=new THREE.BoxGeometry(w,.006,.004);t.rotateX(-.3);t.translate(x,y+dy,z+.0025-(dy-.035)*.3);put('inside',0x33302b,t,1,false);}}
 function cake(x,y,z,c,top){turned('steel',0xd6d6d0,x,y,z,[[0,.01],[.09,.008],[.02,.03],[.018,.09],[.15,.1],[.15,.108],[0,.108]],24);disc('satin',c,x,y+.108,z,.12,.095,28);disc('satin',top,x,y+.2,z,.121,.01,28);for(let k=0;k<8;k++)ball('satin',k%2?CREAM:BERRY,x+Math.cos(k*.785)*.093,y+.219,z+Math.sin(k*.785)*.093,.015);}
 function tart(x,y,z){disc('crust',GOLD,x,y,z,.045,.026,14,.056);for(let k=0;k<5;k++)ball('satin',[BERRY,0x39406b][k%2],x+Math.cos(k*1.257)*.027,y+.032,z+Math.sin(k*1.257)*.027,.015);}
 // Glass case with two lit shelves, open at the back for the staff.
 function displayCase(x0,x1,z0,z1,y,h,first=0){
  const w=x1-x0,x=(x0+x1)/2,d=z1-z0,z=(z0+z1)/2;soft('satin',0x2b3634,x,y,z,w,.05,d,.012);
  for(const [i,shelf] of [.05,.05+(h-.06)*.52].entries()){const depth=i?d*.62:d*.9,sz=i?z0+depth/2+.03:z;if(i)soft('glass',0xffffff,x,y+shelf-.01,sz,w-.05,.008,depth,.003);const count=Math.max(2,Math.floor((w-.1)/.17)),rows=i?2:3;
   for(let r=0;r<rows;r++)for(let k=0;k<count;k++)PASTRIES[(Math.floor(k/3)+i*2+first)%PASTRIES.length](x-(count-1)*.085+k*.17,y+shelf,sz-depth/2+(r+.5)*depth/rows);if(!i)for(let k=1;k<count;k+=3)tag(x-(count-1)*.085+k*.17,y+shelf,z1-.045);}
  const bow=[[z1-.01,0],[z1-.01,h*.62],[z1-.05,h*.85],[z1-.16,h-.01],[z0+.06,h]],v=[];for(let k=0;k<bow.length-1;k++){const [a,b]=[bow[k],bow[k+1]],P=(e,[c,t])=>[e,y+t,c];v.push(...P(x0,a),...P(x1,a),...P(x1,b),...P(x0,a),...P(x1,b),...P(x0,b));}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(v.length/3*2),2));g.computeVertexNormals();put('glass',0xffffff,g,1,false);
  for(const e of [x0+.012,x1-.012])for(let k=0;k<bow.length-1;k++)rod('steel',0xb9bdb8,V(e,y+bow[k][1],bow[k][0]),V(e,y+bow[k+1][1],bow[k+1][0]),.008,.008,6);
  rod('steel',0xb9bdb8,V(x0,y+h,z0+.06),V(x1,y+h,z0+.06),.012);soft('lamp',0xffffff,x,y+h-.03,z0+.1,w-.08,.012,.03,.004);
 }
 function counter(x,z,w,d,top,paint,wood,slab='satin'){
  soft('inside',0x1c1f1e,x,F,z,w-.1,.1,d-.12,.01);soft('inside',paint,x,F+.1,z,w-.02,top-F-.17,d-.03,.012,.82);const fz=z+d/2-.01,k=Math.round(w/.85),p=(w-.16)/k;
  for(let i=0;i<k;i++){const cx=x-(w-.16)/2+(i+.5)*p,hgt=top-F-.42;for(const e of [-1,1]){soft('inside',paint,cx+e*(p/2-.05),F+.22,fz,.06,hgt,.03,.008);soft('inside',paint,cx,F+.22+(e>0?hgt-.06:0),fz,p-.1,.06,.03,.008);}}
  soft(slab,wood,x,top-.07,z,w+.2,.07,d+.1,.02);rod('steel',0xb08d57,V(x-w/2+.2,F+.24,fz+.1),V(x+w/2-.2,F+.24,fz+.1),.02);for(let i=0;i<4;i++)rod('steel',0xb08d57,V(x-w/2+.35+i*(w-.7)/3,F+.24,fz),V(x-w/2+.35+i*(w-.7)/3,F+.24,fz+.1),.01);
 }
 function shelf(x,y,z,w,d=.27){soft('timber',OAK,x,y-.035,z+d/2,w,.035,d,.008);for(const e of [-1,1]){rod('metal',IRON,V(x+e*(w/2-.2),y-.035,z+d-.04),V(x+e*(w/2-.2),y-.2,z+.01),.009);}}
 function mug(x,y,z,c){turned('satin',c,x,y,z,[[0,0],[.038,0],[.042,.01],[.042,.095],[.037,.095],[.036,.02],[0,.018]],16);const g=new THREE.TorusGeometry(.024,.007,seg(6,3),seg(10,6));g.translate(x+.048,y+.05,z);put('satin',c,g);}
 function jar(x,y,z,c){disc('satin',c,x,y+.004,z,.05,.12,16);turned('glass',0xffffff,x,y,z,[[0,0],[.058,0],[.058,.16],[.045,.18]],16);disc('timber',WALNUT,x,y+.18,z,.048,.025,16);}
 function bag(x,y,z,c){soft('inside',c,x,y,z,.13,.23,.085,.014);soft('inside',CREAM,x,y+.07,z+.042,.085,.085,.006,.002);soft('inside',IRON,x,y+.215,z,.12,.02,.03,.005);}
 function bottle(x,y,z,c){turned('satin',c,x,y,z,[[0,0],[.034,0],[.036,.15],[.014,.2],[.013,.25],[0,.25]],14);disc('steel',0x2b2b2b,x,y+.25,z,.014,.03,10);}
 function plant(x,y,z,r,h,leaves,pot=0xa8674a){turned('inside',pot,x,y,z,[[0,0],[r*.72,0],[r,h],[r*1.08,h],[r*1.08,h*.86],[r*.9,h*.86]],18);disc('inside',0x33271f,x,y+h*.86,z,r*.86,.01,16);
  for(let k=0;k<leaves;k++){const a=k*2.4,lean=.25+rnd()*.75,len=(.8+rnd()*.7)*h*2.1,g=new THREE.PlaneGeometry(len*.2,len,2,seg(6,3)),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=(p.getY(i)/len+.5);p.setXYZ(i,p.getX(i)*Math.sin(Math.PI*Math.min(1,.1+t*.9))*1.25,t*len*(1-.3*lean*t),t*t*len*lean*.55+Math.abs(p.getX(i))*.35);}g.computeVertexNormals();g.rotateY(a);g.translate(x,y+h*.86,z);put('leaf',[0x4c7340,0x5d8549,0x3f6338][k%3],g,.65);}}
 function hangingPlant(x,y,z,roof){turned('inside',[0xcabda5,0xb8673f,0x5f7a66][Math.floor(rnd()*3)],x,y,z,[[0,0],[.09,.01],[.14,.09],[.145,.16],[.125,.16]],18);for(let k=0;k<3;k++)rod('inside',0xcdb993,V(x+Math.cos(k*2.09)*.135,y+.15,z+Math.sin(k*2.09)*.135),V(x,Math.min(roof,y+.75),z),.003,.003,4);rod('inside',0xcdb993,V(x,y+.74,z),V(x,roof,z),.003,.003,4);
  for(let k=0;k<11;k++){const a=k*.571+rnd()*.3,len=.28+rnd()*.5,ox=Math.cos(a),oz=Math.sin(a);bend('leaf',0x4c7340,[V(x+ox*.08,y+.16,z+oz*.08),V(x+ox*.19,y+.13,z+oz*.17),V(x+ox*.21,y-len*.5,z+oz*.18),V(x+ox*.2,y-len,z+oz*.17)],.0035,6,4);const m=Math.ceil(len/(lite?.09:.055))+1;for(let i=0;i<m;i++){const g=new THREE.PlaneGeometry(.055,.075,1,2),p=g.attributes.position;for(let j=0;j<p.count;j++)if(Math.abs(p.getY(j))>.03)p.setX(j,p.getX(j)*.25);g.computeVertexNormals();g.rotateX(-.7);g.rotateY(a+(i%2?1:-1)*.9+1.57);g.translate(x+ox*(.2+(i%2)*.025),y+.12-i*len/m,z+oz*(.18+(i%2)*.02));put('leaf',[0x5d8549,0x4c7340,0x6f9553][(i+k)%3],g,.8);}}}
 // Where the baking happens: oven, back counter, and the mixer, rack and flour along the west wall.
 function kitchen(B){
  // Quarry tiles underfoot, laid over the boards.
  soft('inside',0x6b625a,-44.95,F+.002,-97.625,7.28,.012,4.04,.003);soft('timber',WALNUT,-44.95,F+.002,-95.585,7.36,.018,.05,.004);soft('timber',WALNUT,-41.27,F+.002,-97.6,.05,.018,4.08,.004);for(let i=0;i<(lite?8:17);i++)for(let k=0;k<(lite?5:9);k++){const w=lite?.9:.43,d=lite?.8:.45,g=(i*7+k*3)%5;plank('satin',[0xa9674a,0xb06f50,0x9f5f44,0xb57858,0xa56a4e][g],-48.6+w*(i+.5),F+.006,-99.65+d*(k+.5),w-.018,.012,d-.018);}
  // Deck oven: three stone decks behind glass, lit from inside, under a hood.
  const ox=-46.75,oz=B+.52,ow=2.3;soft('inside',0x23211f,ox,F,oz,ow-.1,.14,.86,.01);soft('satin',0xaeb2ae,ox,F+.14,oz,ow,1.78,.96,.02);const fz=oz+.485;
  for(let k=0;k<3;k++){const y=F+.3+k*.5;soft('satin',0x8f9490,ox-.16,y,fz,1.82,.44,.03,.012);soft('satin',0x120d0a,ox-.16,y+.07,fz+.012,1.6,.27,.012,.004);soft('shade',0xffffff,ox-.16,y+.085,fz+.016,1.56,.075,.008,.002);
   for(let n=0;n<6;n++){const g=new THREE.CapsuleGeometry(.05,.1,3,seg(9,6));g.rotateZ(Math.PI/2);g.scale(1,.8,.35);g.translate(ox-.8+n*.255,y+.15+(k===1?.004:0),fz+.026);put('crust',k?CRUST:GOLD,g,.8);}
   rod('steel',0xd4d6d2,V(ox-.98,y+.395,fz+.07),V(ox+.66,y+.395,fz+.07),.014);for(const e of [-.98,.66])rod('steel',0xd4d6d2,V(ox+e,y+.395,fz),V(ox+e,y+.395,fz+.07),.01);
   soft('satin',0x1c1f20,ox+.93,y+.03,fz,.3,.38,.02,.008);soft('shade',0xffffff,ox+.93,y+.29,fz+.012,.18,.06,.006,.002);for(const d of [.1,.2]){const g=new THREE.CylinderGeometry(.026,.026,.022,seg(16,8));g.rotateX(Math.PI/2);g.translate(ox+.93,y+d,fz+.02);put('steel',0xc4c8c4,g);}}
  {const g=new THREE.CylinderGeometry(.42,1.62,.34,4,1);g.rotateY(Math.PI/4);g.scale(1.02,1,.46);g.translate(ox,F+2.2,oz);put('satin',0xb6bab6,g);}rod('satin',0xa5aaa6,V(ox,F+2.34,oz-.1),V(ox,3.96,oz-.1),.17,.17,20);
  // Peel leaning beside the oven.
  {const m=new THREE.Matrix4().makeTranslation(-45.42,F,B+.62).multiply(new THREE.Matrix4().makeRotationX(-.24));const h=new THREE.CylinderGeometry(.016,.016,1.35,8);h.translate(0,.675,0);const p=new RoundedBoxGeometry(.3,.4,.014,1,.006);p.translate(0,1.52,0);for(const g of [h,p])put('timber',0xc59a63,g.applyMatrix4(m));}
  // Back counter under the shelves.
  const cx=-40.65,cw=9.1,cz=B+.31;soft('inside',0x1c1f1e,cx,F,cz,cw-.08,.09,.5,.006);soft('inside',0x35575d,cx,F+.09,cz,cw,.68,.56,.01,.82);soft('timber',WALNUT,cx,F+.77,cz,cw+.06,.05,.62,.012);
  const n=11,p=cw/n;for(let k=0;k<n;k++){const x=cx-cw/2+(k+.5)*p;soft('inside',0x3f646a,x,F+.13,cz+.285,p-.04,.42,.02,.008);soft('inside',0x3f646a,x,F+.58,cz+.285,p-.04,.16,.02,.008);rod('steel',0xb08d57,V(x-.07,F+.66,cz+.315),V(x+.07,F+.66,cz+.315),.007);ball('steel',0xb08d57,x+(k%2?-.3:.3)*p/.83,F+.44,cz+.305,.013);}
  const top=F+.82;for(let k=0;k<4;k++){const x=-44.6+k*.86;soft('steel',0x9da29f,x,top,cz+.1,.62,.014,.36,.006);soft('inside',0xeee6d3,x,top+.013,cz+.1,.58,.003,.32,.001);for(let i=0;i<(lite?6:12);i++){const u=x-.23+(i%(lite?3:4))*(lite?.23:.153),w=cz-.0+Math.floor(i/(lite?3:4))*(lite?.18:.1);[croissant,(a,b,c)=>ball('crust',CRUST,a,b+.026,c,.047,1,.64,1),tart,(a,b,c)=>ball('crust',GOLD,a,b+.026,c,.047,1,.64,1)][k](u,top+.016,w,.4,.72);}}
  turned('satin',0xe9e2d2,-40.95,top,cz+.1,[[0,0],[.07,0],[.13,.08],[.15,.12],[.14,.12],[.1,.05],[0,.03]],24);disc('inside',0xf4ecd8,-40.95,top+.09,cz+.1,.125,.006,20);rod('timber',0xc59a63,V(-40.6,top+.03,cz+.2),V(-40.15,top+.03,cz+.12),.028);for(const [a,b] of [[-40.68,.214],[-40.07,.106]])ball('timber',0xc59a63,a,top+.03,cz+b,.017,1.6,1,1);
  // The rest of the back counter stays clear for the trays that are sold from (bakery-hands.js).
  // Baker's bench: a scrubbed top on turned legs, with sacks on the shelf below.
  {const x=-44.4,z=-96.75,y=1.15;shade(x,z,1.3,.55,.62,.45);soft('timber',0xc59a63,x,y-.06,z,2.4,.06,.8,.014);soft('inside',0x35575d,x,y-.17,z,2.2,.11,.64,.008,.82);for(const e of [-1,1])for(const f of [-1,1])soft('inside',0x35575d,x+e*1.05,F,z+f*.28,.09,y-.17-F,.09,.01);soft('timber',0xc59a63,x,F+.16,z,2.16,.03,.62,.008);
   for(let k=0;k<2;k++){const g=new RoundedBoxGeometry(.5,.24,.4,lite?1:3,.07);g.translate(x-.62+k*.62,F+.31,z);put('inside',0xdccfb2,g,.72);}for(let k=0;k<3;k++)turned('steel',0xb9bdb8,x+.72,F+.19+k*.05,z,[[0,0],[.1,0],[.16,.09],[.15,.09]],20);}
  // Floor mixer.
  const mx=-48.05,mz=-96.55;soft('satin',0xd9dcd6,mx,F,mz,.58,.09,.66,.03);soft('satin',0xd9dcd6,mx-.17,F+.09,mz,.2,1.05,.3,.05);soft('satin',0xd9dcd6,mx+.02,F+1.05,mz,.62,.3,.34,.09);rod('steel',0xb9bdb8,V(mx+.17,F+1.06,mz),V(mx+.17,F+.62,mz),.026);turned('steel',0xbfc3bf,mx+.17,F+.34,mz,[[0,0],[.12,0],[.19,.08],[.215,.26],[.225,.4],[.235,.41],[.222,.41],[.2,.24],[0,.2]],lite?16:30);disc('inside',0xf1e2c2,mx+.17,F+.6,mz,.2,.02,20);for(const e of [-1,1])rod('steel',0x9da29f,V(mx-.12,F+.62,mz+e*.24),V(mx+.17,F+.62,mz+e*.24),.016);soft('satin',0xb9483b,mx+.2,F+1.12,mz+.175,.07,.07,.012,.006);shade(mx,mz,.55,.6,.6,.4);
  // Rack on wheels with the next trays.
  const rx=-48.18,rz=-97.65;for(const e of [-1,1])for(const f of [-1,1]){rod('steel',0xb9bdb8,V(rx+e*.26,F+.09,rz+f*.34),V(rx+e*.26,F+1.74,rz+f*.34),.014,.014,6);ball('satin',0x1c1c1c,rx+e*.26,F+.045,rz+f*.34,.045);}
  for(let k=0;k<7;k++){const y=F+.2+k*.22;soft('satin',0xa3a8a4,rx,y,rz,.52,.016,.68,.005);if(k!==4)for(let i=0;i<(lite?4:8);i++){const a=rx-.13+(i%2)*.26,b=rz-.24+Math.floor(i/2)*(lite?.3:.16);k%3===0?ball('crust',GOLD,a,y+.045,b,.056,1,.62,1):k%3===1?croissant(a,y+.016,b,.3,.8):tinLoaf(a,y+.016,b,1.57);}}shade(rx,rz,.5,.6,.6,.4);
  // Flour in paper sacks, one of them open.
  for(const [x,z,y,t] of [[-48.2,-95.72,0,.1],[-48.16,-95.3,0,-.12],[-48.2,-95.52,.17,.05]]){const g=new RoundedBoxGeometry(.52,.19,.36,lite?1:3,.07);g.rotateY(t+1.57);g.translate(x,F+.1+y,z);put('inside',0xdccfb2,g,.72);const l=new THREE.BoxGeometry(.2,.003,.26);l.rotateY(t);l.translate(x,F+.197+y,z);put('inside',0x35575d,l,1,false);}shade(-48.15,-95.5,.5,.6,.55,.4);
  // Today's list beside the bread.
  const f=kit.face(-48.66,-95.08,[1,0]);soft('timber',WALNUT,-48.67,1.5,-95.08,.04,1.12,.98,.01);soft('inside',0x232a27,-48.645,1.56,-95.08,.012,1,.86,.003);letters(f,3,0,2.4,.03,.11);for(let k=0;k<4;k++)letters(f,4+k,0,2.17-k*.17,.03,.085);
 }
 // A farm table with the day's bread on it, between the door and the counter.
 function breadTable(x,z){
  const y=F+.78;shade(x,z,1.25,.62,.62,.45);soft('timber',WALNUT,x,y-.05,z,2.3,.055,1.02,.014);soft('timber',WALNUT,x,y-.15,z,2.06,.1,.8,.008);for(const e of [-1,1])for(const f of [-1,1])turned('timber',WALNUT,x+e*.98,F,z+f*.38,[[0,0],[.03,0],[.038,.05],[.03,.1],[.045,.35],[.032,.52],[.05,.56],[.05,.7],[0,.7]],14);soft('timber',WALNUT,x,F+.14,z,1.96,.03,.7,.008);
  for(const e of [-.62,.1])wicker(x+e,F+.17,z,.56,.2,.44);for(let k=0;k<6;k++)boule(x-.78+k%3*.16+(k>2?.07:0),F+.3+(k>2?.07:0),z-.05+k%2*.12,.085,k);for(let k=0;k<4;k++)loaf(x-.07+k*.11,F+.36,z,.3,1.5+k%2*.15);soft('inside',0xeee6d3,x+.72,F+.17,z,.34,.13,.4,.02);
  soft('inside',0xe9dfca,x,y+.005,z,.62,.004,1.03,.001);
  // Baskets of baguettes and loaves, a board with a cut loaf, jam and paper bags.
  wicker(x-.72,y+.005,z-.14,.44,.26,.34);for(let k=0;k<12;k++)baguette(x-.88+k%4*.105,y+.03,z-.24+Math.floor(k/4)*.1,.1-Math.floor(k/4)*.1,(k%4-1.5)*.18,.52+k%3*.04,.034);
  wicker(x+.02,y+.01,z-.2,.62,.12,.36);for(let k=0;k<8;k++)k<5?loaf(x-.2+k*.11,y+.12,z-.2,.27,1.4+k%2*.25):boule(x-.14+(k-5)*.17,y+.2,z-.19,.08,k);
  soft('timber',OAK,x+.02,y+.009,z+.25,.56,.022,.26,.008);tinLoaf(x-.08,y+.031,z+.25,.12);for(let k=0;k<4;k++)for(const [m,c,t,s] of [['crust',CRUST,.014,1],['inside',0xf0ddb4,.0155,.88]]){const g=new RoundedBoxGeometry(.12*s,t,.115*s,1,.006);g.rotateZ(.32);g.rotateY(.12);g.translate(x+.085+k*.042,y+.053,z+.25+k*.004);put(m,c,g);}rod('steel',0xc9ccc8,V(x+.13,y+.036,z+.35),V(x-.12,y+.036,z+.37),.007);
  for(let k=0;k<(lite?6:10);k++){const row=k<6?0:1,i=row?k-6:k,u=x+.62+(i%3)*.12+row*.06,w=z-.3+Math.floor(i/3)*.12+row*.06,h=y+.005+row*.125;turned('satin',[0x8f2f35,0x4a2c4f,0xc77a2b][(i+row)%3],u,h,w,[[0,0],[.046,0],[.048,.085],[0,.085]],14);disc('satin',0xc9a86a,u,h+.085,w,.049,.024,14);soft('inside',CREAM,u,h+.022,w+.047,.05,.036,.004,.001);}
  for(let k=0;k<3;k++)soft('inside',[0xb48a5c,0xc49a6a][k%2],x+.76,y+.005+k*.022,z+.24,.3,.02,.36,.003);for(const [u,w] of [[-.72,.17],[.02,.05],[.74,-.02]])tag(x+u,y+.006,z+w+.02);
 }
 function basket(x,y,z,r){turned('inside',0xa87b48,x,y,z,[[0,0],[r*.8,0],[r,.09],[r*1.04,.1],[r*.95,.09],[r*.76,.02],[0,.02]],20);}
 // Local z faces the room; `turn` sets it against a wall.
 function bookcase(x,z,turn){place(x,F,z,turn);shade(x,z,turn?.55:1.15,turn?1.15:.55,.6,.45);for(const e of [-1,1])soft('timber',OAK,e*.89,0,0,.04,1.62,.32,.006);soft('inside',0x4a3626,0,0,-.15,1.76,1.6,.015,.004);for(const y of [.06,.46,.86,1.22,1.58])soft('timber',OAK,0,y,0,1.76,.035,.31,.006);
  const tones=[BERRY,0x3f5b6b,MUSTARD,SAGE,CREAM,0x6b4630,0x2f4d41,0xb8673f];for(const [y,room] of [[.495,.33],[.895,.29],[1.255,.29]]){let u=-.84;while(u<.8){if(rnd()<.12){u+=.09;continue;}const w=.022+rnd()*.034,h=room*(.66+rnd()*.26);if(u+w>.85)break;plank('inside',tones[Math.floor(rnd()*8)],u+w/2,y,.02,w,h,.2);u+=w+.002;}}
  for(const [u,c,d] of [[-.56,0x3f5b6b,CREAM],[0,0xb4382c,GOLD],[.56,SAGE,CREAM]])for(let k=0;k<3;k++){soft('inside',[c,d,tones[(k+3)%8]][k],u,.097+k*.075,.01,.42-k*.03,.07,.26,.006);}
  plant(-.6,1.615,0,.08,.13,18,CREAM);soft('satin',0xb08d57,.1,1.615,.02,.2,.24,.02,.004);soft('inside',CREAM,.1,1.635,.032,.16,.2,.006,.002);turned('satin',SAGE,.62,1.615,0,[[0,0],[.06,0],[.085,.09],[.04,.18],[.05,.21],[0,.2]],18);place(0,0,0);}
 function sideboard(x,z){shade(x,z+.1,1.35,.55,.65,.5);soft('inside',0x2f4d41,x,F+.08,z,2.1,.74,.42,.012,.8);soft('inside',0x1c1f1e,x,F,z,2,.08,.36,.006);soft('timber',WALNUT,x,F+.82,z,2.2,.045,.47,.012);for(let k=0;k<4;k++){soft('inside',0x3a5d4f,x-.78+k*.52,F+.13,z+.215,.46,.63,.02,.006);ball('steel',0xb08d57,x-.62+k*.52-(k%2)*.32,F+.6,z+.238,.016);}
  const y=F+.865;turned('glass',0xffffff,x-.72,y+.12,z,[[0,0],[.12,0],[.125,.34],[.11,.36]],24);turned('metal',IRON,x-.72,y,z,[[.1,0],[.13,0],[.13,.012],[.12,.12],[0,.12]],20);disc('timber',WALNUT,x-.72,y+.48,z,.115,.025,22);rod('steel',0xc9ccc8,V(x-.72,y+.17,z+.12),V(x-.72,y+.17,z+.18),.012);for(let k=0;k<5;k++)ball('satin',k%2?0xe8c84a:0x9bbd62,x-.72+Math.cos(k*1.3)*.06,y+.2+k*.045,z+Math.sin(k*1.3)*.06,.032);
  for(let c=0;c<3;c++)for(let k=0;k<4;k++)turned('glass',0xffffff,x-.4+c*.1,y+k*.045,z+.03,[[0,.004],[.032,0],[.041,.11]],14);for(const [u,c] of [[0,SAGE],[.16,CREAM]]){turned('satin',c,x+u,y,z,[[0,0],[.05,0],[.055,.12],[.048,.12],[.045,.01]],16);for(let k=0;k<6;k++)rod('steel',0xc4c8c4,V(x+u+Math.cos(k)*.02,y+.02,z+Math.sin(k)*.02),V(x+u+Math.cos(k)*.05,y+.21,z+Math.sin(k)*.05),.004,.006,5);}
  soft('inside',CREAM,x+.38,y,z+.02,.17,.09,.17,.004);for(let k=0;k<5;k++)soft('satin',[0x6b4630,0x7d5538][k%2],x+.78,y+k*.022,z,.42,.018,.32,.006);}
 function coatStand(x,z){turned('timber',WALNUT,x,F,z,[[0,.03],[.17,.02],[.17,.035],[.03,.06],[.022,1.62],[.03,1.66],[0,1.69]],16);shade(x,z,.36,.36,.5,.1);for(let k=0;k<4;k++){const a=k*1.57+.4,c=Math.cos(a),s=Math.sin(a)*.6;bend('timber',WALNUT,[V(x,F+1.5,z),V(x+c*.1,F+1.52,z+s*.1),V(x+c*.17,F+1.62,z+s*.17)],.01,6,6);}
  for(const [dx,c,h] of [[-.12,0x3f5b6b,.8],[.13,MUSTARD,.62]]){const g=new THREE.CylinderGeometry(.05,.13,h,12,3);g.scale(1,1,.62);g.translate(x+dx,F+1.5-h/2,z+.02);put('fabric',c,g,.7);}const u=new THREE.ConeGeometry(.05,.62,10);u.rotateX(Math.PI);u.translate(x+.02,F+.38,z+.12);put('fabric',0x8a2f2a,u);}
 // Framed landscape, mounted flat on a wall. `wall` turns it to face the room.
 function picture(x,y,z,turn,w,h,[sky,far,near]){place(x,y,z,turn);soft('timber',WALNUT,0,0,.02,w,h,.035,.008);soft('inside',CREAM,0,.05,.034,w-.1,h-.1,.012,.002);const iw=w-.26,ih=h-.26;soft('brushed',sky,0,.13,.038,iw,ih,.01,.002);ball('brushed',0xf0cf8a,iw*.22,.13+ih*.68,.041,.05,1,1,.08);
  for(const [c,base,amp,o] of [[far,.46,.12,.0455],[near,.24,.09,.048]]){const s=new THREE.Shape();s.moveTo(-iw/2,.13);for(let i=0;i<=14;i++)s.lineTo(-iw/2+iw*i/14,.13+ih*(base+amp*Math.sin(i*.62+base*9)));s.lineTo(iw/2,.13);const g=new THREE.ShapeGeometry(s);g.translate(0,0,o);put('brushed',c,g,1,false);}
  place(0,0,0);}
 function clock(x,y,z,turn){place(x,y,z,turn);const g=new THREE.CylinderGeometry(.2,.2,.04,32);g.rotateX(Math.PI/2);g.translate(0,0,.02);put('satin',IRON,g);const f=new THREE.CylinderGeometry(.175,.175,.01,32);f.rotateX(Math.PI/2);f.translate(0,0,.042);put('inside',CREAM,f);for(let k=0;k<12;k++){const a=k*Math.PI/6,b=new THREE.BoxGeometry(.01,.026,.004);b.translate(0,.15,0);b.rotateZ(a);b.translate(0,0,.049);put('inside',IRON,b,1,false);}for(const [a,l] of [[-.95,.09],[1.1,.13]]){const b=new THREE.BoxGeometry(.012,l,.004);b.translate(0,l/2,0);b.rotateZ(a);b.translate(0,0,.053);put('inside',IRON,b,1,false);}place(0,0,0);}
 function rug(x,z,w,d,c,edge){soft('rug',edge,x,F+.012,z,w,.014,d,.005);soft('rug',c,x,F+.014,z,w-.24,.015,d-.24,.005);for(const k of [-1,1])soft('rug',edge,x,F+.018,z+k*(d/2-.3),w-.44,.0145,.08,.004);
  // Knotted fringe at the two short ends.
  if(!lite)for(const e of [-1,1]){const n=Math.round((w>d?d:w)/.055);for(let k=0;k<n;k++){const u=(k+.5)/n-.5,l=.05+rnd()*.025;w>d?plank('rug',0xd9cfba,x+e*(w/2+l/2),F+.012,z+u*(d-.04),l,.006,.016):plank('rug',0xd9cfba,x+u*(w-.04),F+.012,z+e*(d/2+l/2),.016,.006,l);}}}
 // Panelling on the lower walls: skirting board, rails and uprights. The walls run W, E and B; `front` is the window end.
 function panelling(W,E,B,front,paint){const H=1.28,h=H-F,t=.02,run=(alongX,at,from,to,s)=>{const len=to-from,mid=(from+to)/2,n=Math.round(len/.95),bar=(u,y,l,high,d)=>alongX?plank('inside',paint,u,y,at+s*d/2,l,high,d):plank('inside',paint,at+s*d/2,y,u,d,high,l);
   bar(mid,F,len,.15,.032);bar(mid,F+.15,len,.018,.022);bar(mid,F+.168,len,.07,t);bar(mid,H-.12,len,.12,t);for(let k=0;k<=n;k++)bar(from+len*k/n,F+.238,.085,h-.358,t);
   // A thin bead inside every frame catches the light.
   if(!lite)for(let k=0;k<n;k++){const u=from+len*(k+.5)/n,w=len/n-.085;for(const y of [F+.238,H-.132])bar(u,y,w,.012,.011);for(const e of [-1,1])bar(u+e*(w/2-.006),F+.238,.012,h-.358,.011);}};
  run(true,B,W,E,1);run(false,W,B,front,1);run(false,E,B,front,-1);}
 // Hanging sign with the same words as the classic one.
 function hanging(face,row,x,y,z,w,h,size,drop){soft('satin',0x213530,x,y-h/2,z,w,h,.05,.012);for(const e of [-1,1])rod('metal',IRON,V(x+e*(w/2-.2),y+h/2,z),V(x+e*(w/2-.2),drop,z),.007);letters(face,row,0,y,.032,size);}

 function cafe(){
  kit.start('cafe');place(0,0,0);const B=-40.7,top=1.35;
  counter(-24,-38.8,6,1.25,top,0x2f4d41,WALNUT,'timber');
  // The kitchen along the back wall; what stands on it is in cafe-hands.js.
  counter(-29.7,-40.42,3.6,.56,1.2,0x2f4d41,WALNUT,'timber');plank('tile',0xeae5d8,-29.7,1.3,B+.006,3.1,.4,.012);hanging(kit.face(-22.1,-39.6,[0,1]),0,-22.1,2.62,-39.6,2.3,.42,.3,4.1);
  // Espresso machine, turned to face whoever works it: the two spouts stay above the cups cafe-activity.js moves about.
  place(-51,0,-78.16,Math.PI);
  soft('steel',0xb9beba,-25.5,1.46,-39.5,1.42,.5,.52,.05);soft('satin',0x7d2a26,-25.5,1.93,-39.48,1.5,.1,.58,.03);soft('steel',0x9aa09c,-25.5,top,-39.24,1.4,.045,.74,.012);soft('satin',0x20201f,-25.5,top+.04,-39.07,1.2,.012,.32,.004);
  for(const x of [-25.95,-25.05])rod('steel',0x7e8480,V(x-.2,top,-39.62),V(x-.2,1.5,-39.62),.03);
  for(const x of [-25.85,-25.2]){rod('steel',0xc9ccc8,V(x,1.74,-39.26),V(x,1.74,-39.05),.045);rod('steel',0xc9ccc8,V(x,1.76,-39.05),V(x,1.66,-39.05),.05);rod('satin',0x1d1815,V(x,1.675,-39.02),V(x,1.655,-38.84),.013,.017);rod('steel',0xc9ccc8,V(x,1.66,-39.05),V(x,1.61,-39.05),.014);}
  for(const e of [-26.12,-24.88])bend('steel',0xc9ccc8,[V(e,1.8,-39.24),V(e,1.76,-39.1),V(e,1.5,-39.06)],.008,8,6);
  for(let k=0;k<12;k++)mug(-26.05+k%6*.2,2.03,-39.6+Math.floor(k/6)*.17,[CREAM,0xdcd2bd,0x7f9488][k%3]);
  place(0,0,0);
  // Grinder, tray, till and card reader.
  soft('satin',0x262c2b,-26.72,top,-39.2,.2,.36,.26,.03);turned('glass',0xffffff,-26.72,1.71,-39.2,[[.05,0],[.1,.12],[.1,.24]],18);disc('satin',CHOC,-26.72,1.72,-39.2,.05,.13,14,.09);disc('satin',0x262c2b,-26.72,1.95,-39.2,.104,.02,18);
  soft('timber',OAK,-26.5,top,-38.45,.5,.018,.46,.008);for(const e of [-1,1])soft('timber',OAK,-26.5+e*.24,top,-38.45,.02,.045,.46,.008);
  soft('satin',0x20262a,-22,top,-38.72,.24,.03,.2,.01);rod('steel',0x9a9f9b,V(-22,top,-38.74),V(-22,1.58,-38.78),.018);soft('satin',0x191d20,-22,1.5,-38.79,.42,.28,.025,.012,1,.32);soft('lamp',0xffffff,-22,1.525,-38.806,.37,.23,.006,.002,1,.32);
  displayCase(-24.35,-22.5,-38.95,-38.38,top,.52);
  // Shelves behind the counter, in reach but clear of the cashier.
  for(const [y,x,w] of [[1.62,-22,3.3],[2.12,-22,3.3]])shelf(x,y,B,w);shelf(-26.2,1.62,B,3.4);shelf(-26.2,2.05,B,3.4);
  for(let k=0;k<9;k++)bag(-23.45+k*.19,1.62,B+.13,[0x6b4630,0x2f4d41,0x8a5a3a][k%3]);for(let k=0;k<6;k++)jar(-21.55+k*.2,1.62,B+.13,[CHOC,GOLD,0xd9c7a0,0x6f7f4a][k%4]);for(let k=0;k<11;k++)mug(-23.4+k*.16,2.12,B+.13,[CREAM,0x7f9488,MUSTARD][k%3]);plant(-20.75,2.12,B+.13,.075,.12,16);plant(-21.25,2.12,B+.13,.06,.1,12,0x7f9488);
  for(let k=0;k<13;k++)bottle(-27.65+k*.13,1.62,B+.12,[0x7a3b22,0xb7772e,0x5a7050,0xa8a08c][k%4]);for(let k=0;k<6;k++)jar(-25.75+k*.2,1.62,B+.13,[0xc99a57,CHOC,0xe3d6b6][k%3]);for(let k=0;k<9;k++)cup(-27.6+k*.22,2.05,B+.14,CREAM,false);for(let k=0;k<4;k++)bag(-25.4+k*.2,2.05,B+.13,[0x8a5a3a,0x6b4630][k%2]);
  // Frame for the ticket board that cafe-activity.js writes on.
  for(const e of [-1,1]){soft('timber',WALNUT,-26.2+e*1.94,2.33,B+.035,.08,1.04,.07,.01);soft('timber',WALNUT,-26.2,e>0?3.3:2.31,B+.035,3.96,.08,.07,.01);}
  // Room: rug, pictures, clock, a rail over the panelling, ceiling beams and corner plants.
  rug(-36.4,-35.6,5,4.6,0x8a4a3a,0xd9c7a4);rug(-30,-36,3.9,2.9,0x4f6a5e,0xd9c7a4);rug(-26.3,-33.6,3.7,2.8,0x7a5a3a,0xd9c7a4);rug(-36.5,-29,6.9,2.1,0x51606b,0xd3c6ab);rug(-30,-28.35,2.3,1.15,0x3a342c,0x57493a);
  for(const [x,z,w,d,k,f] of [[-24,-38.75,3.5,1.15,.78,.72],[-30,-40.9,10.9,.75,.5,.2],[-40.9,-34,.75,7,.5,.2],[-19.1,-34,.75,7,.5,.2]])shade(x,z,w,d,k,f);
  // Glazed tiles behind the counter, up to the ticket board, and panelling round the room.
  plank('tile',0xeae5d8,-24.1,1.3,B+.006,8.3,1.95,.012);plank('timber',WALNUT,-24.1,3.25,B+.014,8.36,.04,.028);panelling(-40.7,-19.3,B,-27.3,0x6b523c);
  place(-51,0,-78.16,Math.PI);
  // The machine's working parts: a dark front with buttons over each spout, steam knobs, a rail round the cups and feet.
  soft('satin',0x23211f,-25.5,1.77,-39.232,1.24,.13,.014,.006);for(const x of [-25.85,-25.2])for(let k=0;k<4;k++)dial('steel',0xd6d8d4,x-.09+k*.06,1.81,-39.222,.016);for(const x of [-25.62,-25.4]){dial('steel',0xb08d57,x,1.87,-39.222,.043);dial('satin',CREAM,x,1.87,-39.216,.036);const g=new THREE.BoxGeometry(.004,.03,.003);g.rotateZ(.7);g.translate(x,1.875,-39.206);put('satin',0xb4382c,g);}
  for(const e of [-26.12,-24.88]){rod('satin',0x1d1815,V(e,1.8,-39.24),V(e,1.8,-39.16),.032,.032,12);}for(const z of [-39.72,-39.24])rod('steel',0xd4d6d2,V(-26.22,2.1,z),V(-24.78,2.1,z),.008);for(const x of [-26.22,-24.78]){rod('steel',0xd4d6d2,V(x,2.1,-39.72),V(x,2.1,-39.24),.008);for(const z of [-39.72,-39.24])rod('steel',0xd4d6d2,V(x,2.02,z),V(x,2.1,z),.007);}
  if(!lite)for(let k=0;k<22;k++)plank('steel',0x9aa09c,-26.06+k*.0533,top+.052,-39.07,.012,.005,.3);
  place(0,0,0);
  // Milk jugs, a knock box and a folded cloth beside it.
  for(const [x,k] of [[-24.72,1],[-24.6,.8]])turned('steel',0xc9ccc8,x,top,-38.98,[[0,0],[.045*k,0],[.05*k,.05*k],[.036*k,.1*k],[.042*k,.12*k],[.038*k,.12*k],[.032*k,.1*k]],20);soft('timber',WALNUT,-26.72,top,-38.86,.16,.09,.14,.01);rod('satin',0x1d1815,V(-26.79,top+.1,-38.86),V(-26.65,top+.1,-38.86),.012);soft('fabric',0xd9cfba,-24.95,top,-38.55,.2,.018,.14,.006);
  // Counter clutter. The pick-up tray, the spot beside the till where customers are served (cafe-hands.js) and the strip
  // behind the case where the cups stand stay clear.
  place(-21.05,0,-38.72);posy(top);place(0,0,0);soft('satin',0x20262a,-22.3,top,-38.62,.13,.1,.11,.01);soft('inside',CREAM,-22.3,top+.1,-38.62,.1,.012,.08,.003);
  basket(-24.05,1.87,-38.72,.19);for(let k=0;k<6;k++)ball('satin',[0xb4382c,0x8fa648,0xd58f35][k%3],-24.05+Math.cos(k*1.05)*.1,1.99,-38.72+Math.sin(k*1.05)*.07,.048);cake(-23.5,1.87,-38.72,CHOC,CREAM);basket(-22.95,1.87,-38.72,.2);for(let k=0;k<4;k++)loaf(-23.02+k*.05,1.95+k%2*.03,-38.72,.26,.3+k*.5);
  // West wall: a bookcase with games to borrow. Back wall: water, cups and cutlery to help yourself.
  bookcase(-40.5,-35.7,Math.PI/2);sideboard(-32.9,-40.46);
  // Sofa corner: side table and floor lamp.
  disc('timber',WALNUT,-35.6,.72,-38.15,.18,.03,24);turned('metal',IRON,-35.6,F,-38.15,[[0,.02],[.15,.012],[.02,.03],[.016,.5],[0,.5]],18);soft('inside',BERRY,-35.63,.75,-38.17,.16,.03,.21,.004);soft('inside',0x3f5b6b,-35.62,.78,-38.16,.15,.025,.2,.004);cup(-35.53,.805,-38.1);shade(-35.6,-38.15,.35,.35,.5,0);
  turned('metal',IRON,-38.37,F,-38.3,[[0,.025],[.15,.015],[.02,.03],[.012,1.55],[0,1.55]],18);const g=new THREE.CylinderGeometry(.13,.21,.26,24,1,true);g.translate(-38.37,1.83,-38.3);put('shade',0xffffff,g);ball('bulb',0xffffff,-38.37,1.8,-38.3,.06);
  coatStand(-32.05,-27.32);
  // Plants: tall ones by walls and furniture, trailing ones along the window.
  for(const [x,z,h,c] of [[-40.52,-32.4,.5,0xb8673f],[-19.48,-28.1,.52,0x5f7a66],[-19.5,-33.5,.42,0xb8673f]]){plant(x,F,z,h*.38,h,38,c);shade(x,z,.42,.42,.55,.1);}
  for(const x of [-39.3,-36.5,-33.7,-26.3,-23.4,-20.7])hangingPlant(x,3.05,-27.75,4.05);
  // Small warm bulbs along the window head.
  for(const [a,b] of [[-40.4,-31.6],[-28.4,-19.6]]){const n=12,p=[];for(let k=0;k<=n;k++)p.push(V(a+(b-a)*k/n,3.62-(k%2?.13:0),-27.42));bend('metal',IRON,p,.006,n*3,4);for(let k=1;k<n;k+=2)ball('bulb',0xffffff,p[k].x,p[k].y-.05,p[k].z,.035);}
picture(-38.1,1.9,B,0,1.25,.95,[0xb9cfd2,0x7f9a86,0x4e6b51]);picture(-36.2,1.9,B,0,1.25,.95,[0xe3b98a,0xa9705a,0x6b4238]);picture(-33.6,1.75,B,0,.95,1.25,[0xc9d6cf,0x6f8fa0,0x3f5b6b]);clock(-31.4,2.75,B,0);
  picture(-40.7,1.8,-30.6,Math.PI/2,1.5,1.05,[0xd9d3bd,0x9aa67c,0x5d6f45]);picture(-19.3,1.8,-31.5,-Math.PI/2,1.5,1.05,[0xaec6cf,0x6d8a99,0x3d5566]);picture(-19.3,1.8,-34.4,-Math.PI/2,1.1,1.05,[0xe8c79a,0xc07f55,0x7a4632]);
  kit.box('timber',WALNUT,-30,1.28,B+.02,21.3,.07,.06);for(const x of [-40.68,-19.32])kit.box('timber',WALNUT,x,1.28,-34,.06,.07,13.5);
  for(let k=0;k<6;k++)kit.box('inside',0x6e5138,-39+k*3.6,3.9,-34,.2,.2,13.6,1,1,false);
  for(const x of [-40.52,-19.48])plant(x,F,-40.52,.15,.34,26,0xcabda5);
  soft('satin',0x213530,-30.2,1.72,B+.015,1.1,.62,.03,.01);letters(kit.face(-30.2,B+.03,[0,1]),2,0,2.12,.012,.12);for(let k=0;k<4;k++){soft('inside',0xd8cfb8,-30.45,1.8+k*.07,B+.033,.42,.012,.004,.001);soft('inside',GOLD,-29.86,1.8+k*.07,B+.033,.1,.012,.004,.001);}
 }
// Maple Market's fittings. The goods, boxes and price cards on them are in maple-market.js. Built on its own only.
 function market(){
  kit.start('market');place(0,0,0);const B=-99.7,W=-24.7,E=-11.3,STEEL=0xd5d8d2,GREEN=0x2f5a48;
  // Shelving: a dark foot, a back, four boards with a pale lip for the price strip, and end panels.
  const unit=(x,z0,z1,depth,faces)=>{const z=(z0+z1)/2,l=z1-z0;soft('inside',0x23302a,x,F,z,depth-.06,.14,l-.06,.006);for(const e of [z0,z1])soft('satin',GREEN,x,F,e+(e===z0?.02:-.02),depth,1.72,.04,.01);
   for(const f of faces){const back=faces.length>1?x:x-f*(depth/2-.02),d=faces.length>1?depth/2:depth;soft('inside',0xe7e6dc,back+f*.012,F+.14,z,.02,1.56,l-.08,.003);for(const y of [.14,.55,.96,1.37]){soft('satin',STEEL,back+f*d/2,F+y,z,d-.02,.03,l-.08,.006);plank('inside',0xf7f4e8,back+f*(d-.004),F+y-.012,z,.014,.05,l-.1);}}};
  unit(-24.4,-95.45,-88.75,.56,[1]);unit(-20.2,-95.45,-88.75,.9,[1,-1]);unit(-15.9,-95.45,-88.75,.9,[1,-1]);
  // Fridges along the east wall: a white body, four shelves, light from above, and a glass edge in front.
  {const x=-11.7,z=-90.6,l=9.6;soft('satin',0xeef0ec,x,F,z,.74,.3,l,.02);soft('satin',0xeef0ec,x+.33,F+.3,z,.08,1.62,l,.01);soft('satin',0xeef0ec,x,F+1.86,z,.74,.24,l,.03);for(const y of [.3,.7,1.1,1.5]){soft('satin',0xdfe3df,x+.02,F+y,z,.62,.02,l-.1,.004);plank('inside',0xf7f4e8,x-.3,F+y-.012,z,.014,.05,l-.12);}
   for(let k=0;k<=4;k++)soft('satin',0xeef0ec,x,F+.3,z-l/2+.02+k*(l-.04)/4,.68,1.58,.035,.006);soft('lamp',0xffffff,x-.28,F+1.84,z,.05,.02,l-.3,.004);soft('satin',0x2a4b3a,x-.38,F+1.9,z,.02,.16,l-.1,.004);}
  // Produce stand: a sloping timber table with three crates.
  {const x=-14.4,z=-84.2;for(const e of [-1,1])for(const f of [-1,1])soft('timber',WALNUT,x+e*1.68,F,z+f*.45,.1,.72,.1,.01);soft('timber',OAK,x,F+.66,z,3.6,.06,1.14,.012);soft('timber',OAK,x,F+.18,z,3.4,.04,.96,.01);
   for(let k=0;k<3;k++){const u=x-1.2+k*1.2;for(const e of [-1,1]){soft('timber',0xb98a55,u+e*.55,F+.72,z,.03,.2,1.06,.006);soft('timber',0xb98a55,u,F+.72,z+e*.53,1.13,e>0?.24:.13,.03,.006);}soft('inside',0x3f5a3a,u,F+.722,z,1.08,.02,1.04,.003);}
   for(let k=0;k<4;k++)wicker(x-1.25+k*.82,F+.22,z,.56,.24,.5);}
  // Checkout: counter, black belt, scanner glass and till.
  {const x=-22.6,z=-83.6,y=F+.9;soft('inside',0x23302a,x,F,z,.8,.1,3.3,.006);soft('inside',GREEN,x,F+.1,z,.86,y-F-.16,3.36,.012,.82);soft('satin',STEEL,x,y-.06,z,.94,.06,3.46,.014);soft('inside',0x16191a,x+.06,y,-84.32,.6,.012,1.78,.004);for(const e of [-.33,.45])soft('satin',0xb9bdb8,x+e,y,-84.32,.05,.03,1.8,.008);
   soft('satin',0x23292b,x+.06,y,-83.14,.5,.014,.42,.006);soft('glass',0xffffff,x+.06,y+.013,-83.14,.36,.004,.28,.001);plank('inside',0xb4382c,x+.06,y+.0145,-83.14,.3,.002,.012);
   rod('steel',0x9a9f9b,V(x+.36,y,-82.7),V(x+.36,y+.34,-82.7),.018);place(x+.34,0,-82.7,-Math.PI/2);soft('satin',0x191d20,0,y+.24,0,.36,.25,.025,.012,1,.2);soft('lamp',0xffffff,0,y+.262,.014,.31,.2,.006,.002,1,.2);place(0,0,0);soft('satin',0x191d20,x+.3,y,-82.3,.1,.05,.16,.012);
   rod('steel',0xb9bdb8,V(x+.42,y,-81.98),V(x+.42,2.7,-81.98),.014);soft('satin',GREEN,x+.42,2.5,-81.98,.34,.34,.05,.02);}
  // Back wall: a place for deliveries, a staff door and a long sign.
  soft('timber',0xb98a55,-21.6,F,-99.15,2.5,.14,.95,.01);for(let k=0;k<5;k++)soft('timber',0xa67846,-21.6,F+.14,-99.52+k*.19,2.5,.03,.13,.004);
  soft('paint',0x3f6a55,-15.2,F,B+.02,1.1,2.15,.05,.01);soft('steel',0xb9bdb8,-15.6,1.2,B+.06,.04,.22,.05,.01);soft('glass',0xffffff,-15.2,1.55,B+.05,.42,.5,.01,.002);
  soft('satin',0x213530,-19.2,2.62,B+.03,6.4,.66,.05,.012);for(let k=0;k<14;k++)ball('satin',[0xb4382c,0xf0a02c,0x7fa048,0xd9c04a][k%4],-22+k*.43,2.95+Math.sin(k*1.7)*.07,B+.07,.13,1,1,.4);
  // Baskets by the door, mats, plants and pictures of the farm.
  for(let k=0;k<5;k++){const y=F+k*.075;for(const e of [-1,1]){soft('satin',0xb4382c,-20.6+e*.2,y,-80.9,.02,.2,.3,.004);soft('satin',0xb4382c,-20.6,y,-80.9+e*.14,.42,.2,.02,.004);}}soft('satin',0xb4382c,-20.6,F,-80.9,.4,.02,.28,.004);
  rug(-18,-81.3,2.4,1.3,0x3a342c,0x57493a);rug(-21.2,-83.6,.9,2.6,0x3f6a55,0xd9cfba);
  panelling(W,E,B,-80.3,0x6f8a72);kit.box('satin',0x52705c,-18,1.28,B+.02,13.3,.07,.06);for(const x of [W+.02,E-.02])kit.box('satin',0x52705c,x,1.28,-90,.06,.07,19.5);
  picture(W,1.75,-86.4,Math.PI/2,1.5,1.05,[0xf0d8b0,0xc9b45a,0x6d8a45]);picture(W,1.75,-83.6,Math.PI/2,1.5,1.05,[0xb9cfd2,0x8fa75e,0x5b7a3e]);picture(E,1.75,-83.4,-Math.PI/2,1.5,1.05,[0xe3b98a,0xb59a4c,0x6d7a3a]);clock(-12.6,2.9,B,0);
  for(const [x,z,h,c] of [[-24.5,-80.9,.5,0xb8673f],[-11.5,-81,.52,0x7f9488],[-12.2,-99.4,.46,0xcabda5]]){plant(x,F,z,h*.38,h,38,c);shade(x,z,.42,.42,.55,.1);}
  for(const x of [-23.6,-21.6,-14.4,-12.4])hangingPlant(x,3,-80.75,3.93);for(let k=0;k<5;k++)kit.box('inside',0x8b6a4a,-18,3.78,-96.5+k*3.6,13.4,.2,.2,1,1,false);
  for(const [x,z,w,d,k,f] of [[-24.4,-92.1,.75,3.7,.7,.6],[-20.2,-92.1,.85,3.7,.75,.6],[-15.9,-92.1,.85,3.7,.75,.6],[-11.6,-90.6,.8,5.1,.7,.6],[-14.4,-84.2,2.2,.9,.55,.5],[-22.6,-83.6,.8,2.1,.75,.65],[-21.6,-99.2,1.6,.8,.6,.5],[-18,-99.9,6.8,.75,.5,.2],[-24.9,-90,.75,10,.5,.2],[-11.1,-90,.75,10,.5,.2]])shade(x,z,w,d,k,f);
 }
 function bakery(){
  kit.start('bakery');place(0,0,0);const B=-99.7,top=1.36;
  counter(-38.5,-97,5,1.3,top,0x35575d,0xe9e6df,'marble');
  // Two cases with a gap between them, where a finished order is set down.
  displayCase(-40.95,-38.5,-97.45,-96.5,top,.55);displayCase(-37.5,-36.65,-97.45,-96.5,top,.55,2);
  soft('timber',OAK,-38,top,-96.45,.74,.012,.42,.005);soft('satin',0x191d20,-36.32,top,-96.75,.09,.035,.16,.01,1,.12);
  hanging(kit.face(-38.5,-97,[0,1]),0,-38.5,2.62,-97,2.7,.46,.34,3.98);
  soft('satin',0x213530,-42.4,2.62,B+.03,4.4,.62,.05,.012);letters(kit.face(-42.4,B+.055,[0,1]),1,0,2.93,.012,.42);
  // Bread wall.
  for(const y of [1.2,1.62,2.06])for(const [x,w] of [[-42.4,5.6],[-37.7,3.3]]){shelf(x,y,B,w,.32);soft('timber',OAK,x,y,B+.31,w,.05,.015,.004);}
  // Bottom to top: tins, round loaves and long ones, then baguettes standing in baskets.
  for(let k=0;k<15;k++)tinLoaf(-44.95+k*.36,1.2,B+.17,(k%3-1)*.05);for(let k=0;k<24;k++)k%8<4?boule(-45.05+k*.227,1.62,B+.17,.082+k%3*.006,k*.7):loaf(-45.05+k*.227,1.62,B+.17,.25,1.57);
  for(let b=0;b<4;b++){const x=-44.5+b*1.42;wicker(x,2.06,B+.17,.92,.17,.22);for(let k=0;k<9;k++)baguette(x-.38+k*.095,2.1,B+.15+k%2*.05,.1-k%3*.06,(k%5-2)*.12,.46+k%3*.03);}
  for(let k=0;k<9;k++)k%3?loaf(-39.1+k*.36,1.2,B+.17,.3,k%2*.2):boule(-39.1+k*.36,1.2,B+.17,.095,k);
for(let k=0;k<5;k++)cake(-39+k*.64,1.62,B+.17,[CREAM,0xe6b9b4,CHOC,CREAM,0xe3cf9a][k],[BERRY,CREAM,GOLD,CHOC,CREAM][k]);for(let k=0;k<7;k++)jar(-39.05+k*.22,2.06,B+.15,[0xe3d6b6,GOLD,CHOC][k%3]);for(let k=0;k<5;k++)bag(-37.35+k*.24,2.06,B+.14,[0xd8c49b,0x35575d][k%2]);
  plank('tile',0xe9e5da,-40.5,1.3,B+.006,10.4,1.62,.012);plank('timber',WALNUT,-40.5,2.92,B+.014,10.46,.035,.028);panelling(-48.7,-35.3,B,-80.3,0x587775);
  kitchen(B);breadTable(-43.72,-92);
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
