import {dropEarrings} from './formal-jewels.js';
import {createGaze} from './gaze.js';
import {createPlantedFeet} from './planted-feet.js';
import {measureStride,paceOf,createStride} from './stride.js';
import {gownFitter} from './gowns.js';
import {makeDressLayers} from './dressmaking.js';
import * as THREE from 'three';
import {tailoredBody,refinedHead,fittingGesture} from './tailoring.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import {footContactLift,advanceJumpPose} from './character-grounding.js';
import { characterFacingYaw } from './character-controls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MODELS, crowdModel } from './character-roster.js';
import { CHARACTER_TONES, avatarUniforms, clothScale, eyeColor, hairstyle, avatarDepth, makeAvatarMaterial, makeCrowdMaterial, makeHairMaterial, maskFile, materialPart } from './character-looks.js';
import { tailCap, capRoots, headTop, scalpRoots, strandGeometry, ribbonGeometry, lockPaths, curlMotion, ringlets, curlPaths, sweptHair, bunPaths, hairBow } from './character-hair.js';
import { createCharacterShadows, lampShadows, SHADOW_RANGE } from './character-shadows.js';
import { createFace, FACE_RANGE } from './character-face.js';
import { AMBIENT_MOTIONS, PHONE_MOTIONS, ambientMotion, SEATED_MOTIONS, seatedMotion } from './crowd-life.js';
export { MODELS, CROWD_ADULTS, CROWD_CHILDREN, crowdModel } from './character-roster.js';


const MOTIONS = { idle: 'idle_neutral_01', walk: 'walk_neutral_01', run: 'run_neutral_01' };
const UP = new THREE.Vector3(0, 1, 0);

function clothMaterial(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: .86, metalness: 0 });
}

// Curls and the bun are modelled on the head they belong to, once that head has loaded.
function growHair(hair,styles,{mesh,actor,origin,isHair,detail}) {
  if(detail)hair.sway=curlMotion(hair.material.userData.sway.value);
  const cap=tailCap(mesh,actor,origin),join=new THREE.Vector3(0,.08,-.08);
  const add=(group,paths,sides,name)=>{const m=new THREE.Mesh(strandGeometry(paths,sides),hair.material);m.name=name;m.castShadow=m.receiveShadow=true;group.add(m);};
  const rooted=count=>{const roots=scalpRoots(mesh,actor,origin,isHair,count);if(cap)roots.push(...capRoots(cap,Math.round(count*.07)));return roots;};
  const layer=(group,paths,sides=3)=>{
    add(group,paths.filter(p=>p.crown<hair.hatLine),sides,'Lower hair');
    add(group,paths.filter(p=>p.crown>=hair.hatLine),sides,'Crown hair');
  };
  if(cap){const m=new THREE.Mesh(cap,hair.material);m.name='Hair cap';hair.cap.add(m);cap.computeBoundingBox();cap.boundingBox.getCenter(join);}
  // Roots are measured now, in the resting pose; each style is modelled the first time it is worn.
  const make={};
  if(styles.includes('curls')){const roots=rooted(detail?376:168);make.curls=()=>layer(hair.curls,ringlets(roots,detail),3);}
  if(styles.includes('short')){
    const roots=rooted(detail?1900:260);
    make.short=()=>{
      if(!detail)return layer(hair.short,curlPaths(roots,{length:.036,segments:5,coil:.004,radius:.0075,turns:.4}));
      const paths=lockPaths(roots,{strands:3,length:.032,segments:7,coil:.0036,width:.0013,turns:.6});
      for(const [name,own] of [['Lower hair',p=>p.crown<hair.hatLine],['Crown hair',p=>p.crown>=hair.hatLine]]){
        const m=new THREE.Mesh(ribbonGeometry(paths.filter(own)),hair.strands);
        m.name=name;m.castShadow=m.receiveShadow=true;hair.short.add(m);
      }
    };
  }
  if(styles.includes('bun')){
    const scalp=scalpRoots(mesh,actor,origin,isHair,detail?760:300);
    make.bun=()=>{
      const knot=join.clone().add(new THREE.Vector3(0,.043,-.011));
      const swept=sweptHair(scalp,knot,hair.hatLine+.072,detail);
      if(swept.length)add(hair.bun,swept,detail?5:3,'Crown hair');
      add(hair.bun,bunPaths(knot,detail?{size:.05,strands:48,segments:33}:{size:.048,strands:22,segments:15}),detail?5:3,'Bun');
    };
  }
  hair.grow=style=>{const build=make[style];if(build){delete make[style];build();}};
}

function makeAccessories(real) {
  const head = new THREE.Group(), torso = new THREE.Group(), hat = new THREE.Group(), backpack = new THREE.Group(), policeCap = new THREE.Group(), policeBadge = new THREE.Group(), fireHelmet=new THREE.Group(),fireStripes=new THREE.Group();
  const straw = clothMaterial(0xd7ba7a), ribbon = clothMaterial(0x5a6253), fabric = clothMaterial(0x657e92);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.013,36), straw); brim.position.y = .2; hat.add(brim);
  const profile = [new THREE.Vector2(.126,0),new THREE.Vector2(.123,.025),new THREE.Vector2(.108,.1),new THREE.Vector2(.09,.125),new THREE.Vector2(0,.13)];
  const crown = new THREE.Mesh(new THREE.LatheGeometry(profile,32), straw); crown.position.y = .205; hat.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.125,.128,.027,32,1,true), ribbon); band.position.y = .229; hat.add(band);
  const piping=clothMaterial(0x302b26),brass=new THREE.MeshStandardMaterial({color:0xd6a962,roughness:.35,metalness:.62});
  const pack = new THREE.Mesh(new RoundedBoxGeometry(.25,.32,.105,4,.025), fabric); pack.position.set(0,-.035,-.15); backpack.add(pack);
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(.2,.13,.045,3,.014), fabric); pocket.position.set(0,-.1,-.21); backpack.add(pocket);
  for (const side of [-1,1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(side*.09,.09,-.15),new THREE.Vector3(side*.108,.116,-.023),new THREE.Vector3(side*.098,.01,.082),new THREE.Vector3(side*.1,-.14,.05),new THREE.Vector3(side*.09,-.16,-.12)]);
    backpack.add(new THREE.Mesh(new THREE.TubeGeometry(curve,14,.012,5,false),piping));
  }
  // Piping, brass pull, webbing and a leather patch follow the torso anchor.
  function trim(parent,geometry,material,x,y,z){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  trim(backpack,new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [-.046,.102,-.14],[-.035,.149,-.14],[.035,.149,-.14],[.046,.102,-.14]
  ].map(v=>new THREE.Vector3(...v))),12,.009,6),piping,0,0,0);
  trim(backpack,new THREE.BoxGeometry(.182,.006,.006),piping,0,-.061,-.233);
  trim(backpack,new THREE.BoxGeometry(.011,.032,.005),brass,.071,-.075,-.237).rotation.z=.25;
  trim(backpack,new RoundedBoxGeometry(.057,.032,.006,2,.003),clothMaterial(0x925738),0,.043,-.204);
  trim(backpack,new THREE.BoxGeometry(.037,.004,.002),brass,0,.043,-.208);
  trim(hat,new THREE.TorusGeometry(.188,.003,5,48),ribbon,0,.2,0).rotation.x=Math.PI/2;
  trim(hat,new THREE.BoxGeometry(.032,.021,.006),brass,.065,.229,.11).rotation.y=.54;
  hat.traverse(o=>{if(o.isMesh)o.castShadow=true}); backpack.traverse(o=>{if(o.isMesh)o.castShadow=true});
  const hair = {curls:new THREE.Group(),short:new THREE.Group(),bun:new THREE.Group(),cap:new THREE.Group(),material:makeHairMaterial(real),strands:makeHairMaterial(real,true),hatLine:.165}; head.add(hair.curls,hair.short,hair.bun,hair.cap,hat); torso.add(backpack);
  const uniform = clothMaterial(0x172b45), uniformTrim = new THREE.MeshStandardMaterial({color:0xb6a56d,roughness:.42,metalness:.48});
  const cap = new THREE.Mesh(new RoundedBoxGeometry(.25,.14,.27,4,.035),uniform); cap.position.set(0,.195,-.015); policeCap.add(cap);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(.27,.025,.19,3,.01),uniform); visor.position.set(0,.132,.065); policeCap.add(visor);
  const capBadge = new THREE.Mesh(new THREE.CircleGeometry(.035,8),uniformTrim); capBadge.position.set(0,.195,.123); policeCap.add(capBadge);
  const shieldShape = new THREE.Shape(); shieldShape.moveTo(-.035,.045); shieldShape.lineTo(.035,.045); shieldShape.lineTo(.031,-.005); shieldShape.lineTo(0,-.045); shieldShape.lineTo(-.031,-.005); shieldShape.closePath();
  const badge = new THREE.Mesh(new THREE.ShapeGeometry(shieldShape),uniformTrim); badge.position.set(.075,.045,.115); policeBadge.add(badge);
  const badgeCenter = new THREE.Mesh(new THREE.CircleGeometry(.009,8),uniform); badgeCenter.position.set(.075,.045,.117); policeBadge.add(badgeCenter);
  head.add(policeCap); torso.add(policeBadge);
  const yellow=clothMaterial(0xd5b84e),reflective=clothMaterial(0xd9de9c);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.165,20,12,0,Math.PI*2,0,Math.PI/2),yellow);helmet.position.y=.13;fireHelmet.add(helmet);
  const helmetBrim=new THREE.Mesh(new THREE.CylinderGeometry(.205,.205,.025,24),yellow);helmetBrim.position.y=.13;fireHelmet.add(helmetBrim);
  for(const y of [-.13,.1]){const band=new THREE.Mesh(new RoundedBoxGeometry(.34,.045,.23,2,.012),reflective);band.position.set(0,y,0);fireStripes.add(band);}
  head.add(fireHelmet);torso.add(fireStripes);fireHelmet.visible=fireStripes.visible=false;
  hat.visible = backpack.visible = policeCap.visible = policeBadge.visible = false;
  policeCap.traverse(o=>{if(o.isMesh)o.castShadow=true}); policeBadge.traverse(o=>{if(o.isMesh)o.castShadow=true});
  const rideHelmet=new THREE.Group(),cycleHelmet=new THREE.Group(),motorHelmet=new THREE.Group();
  const shell=new THREE.MeshPhysicalMaterial({color:0xeee9df,roughness:.26,metalness:.12,clearcoat:1});
  for(const [group,radius,depth] of [[cycleHelmet,.159,Math.PI/2],[motorHelmet,.173,Math.PI*.77]]){const cap=new THREE.Mesh(new THREE.SphereGeometry(radius,28,18,0,Math.PI*2,0,depth),shell);cap.position.y=.11;group.add(cap);}
  const dark=clothMaterial(0x17232b);for(const x of [-.09,-.045,0,.045,.09]){const vent=new THREE.Mesh(new RoundedBoxGeometry(.019,.013,.12,2,.005),dark);vent.position.set(x,.25-Math.abs(x)*.4,.025);cycleHelmet.add(vent);}
  const glass=new THREE.MeshPhysicalMaterial({color:0x182b38,metalness:.5,roughness:.12,clearcoat:1});const shield=new THREE.Mesh(new THREE.SphereGeometry(.178,28,12,Math.PI*-.36,Math.PI*.72,Math.PI*.32,Math.PI*.27),glass);shield.position.y=.11;motorHelmet.add(shield);const chin=new THREE.Mesh(new RoundedBoxGeometry(.25,.06,.13,3,.02),shell);chin.position.set(0,-.005,.10);motorHelmet.add(chin);rideHelmet.add(cycleHelmet,motorHelmet);head.add(rideHelmet);rideHelmet.visible=false;
  return { rideHelmet,cycleHelmet,motorHelmet, head, torso, hat, backpack, policeCap, policeBadge, fireHelmet,fireStripes,hair,hatMaterial:straw,backpackMaterial:fabric };
}

// Only rotations and a proportionally scaled vertical root motion are retargeted.
// Adult translation tracks must never overwrite a child's native bone lengths.
export function retargetMotion(clip, source, target) {
  const targetRoot = target.getObjectByName('Bip02') || target.getObjectByName('Bip01');
  const sourceRoot = source.getObjectByName('Bip01');
  if (!targetRoot || !sourceRoot) throw new Error('Humanoid animation root is missing.');
  const ratio = targetRoot.position.y / sourceRoot.position.y, tracks = [];
  for (const track of clip.tracks) {
    const parsed = THREE.PropertyBinding.parseTrackName(track.name);
    const name = parsed.nodeName.replace(/^Bip01/,targetRoot.name);
    const bone = target.getObjectByName(name);
    if (!bone) continue;
    if (parsed.propertyName === 'quaternion') {
      const copy = track.clone(); copy.name = name+'.quaternion'; tracks.push(copy);
    } else if (parsed.propertyName === 'position' && name === targetRoot.name) {
      const copy = track.clone(); copy.name = name+'.position';
      for (let i=0;i<copy.values.length;i+=3) {
        copy.values[i]=targetRoot.position.x;
        copy.values[i+1]=targetRoot.position.y+(copy.values[i+1]-sourceRoot.position.y)*ratio;
        copy.values[i+2]=targetRoot.position.z;
      }
      tracks.push(copy);
    }
  }
  return new THREE.AnimationClip(clip.name,clip.duration,tracks);
}

export function createCharacterSystem(scene, { groundHeight = ()=>-.07, onError = console.warn, baseURL = new URL('./characters/',import.meta.url).href, crowdLimit = {}, detailRadius=Infinity, detailConcurrency=Infinity, drawRadius=Infinity, detailDrawRadius=Infinity, detailDrawLimit=Infinity, residencyRadius=Infinity, realistic=false } = {}) {
  const loader = new GLTFLoader();
  const templates = new Map(), animations = new Map(), actors = [];
  const shadows = createCharacterShadows(scene);
  const masks = new Map(), maskLoader = new THREE.TextureLoader();
  // `real` is shared by every person's materials; devices that never get the new look compile without it.
  const real = realistic ? { value: 0 } : null;
  let smoothHair = false;
  function modelMasks(key) {
    if (!masks.has(key)) masks.set(key,Promise.all(['head','body'].map(async part=>{const map=await maskLoader.loadAsync(new URL(maskFile(key,part),baseURL).href);map.flipY=false;return map;})).then(([head,body])=>({head,body})).catch(error=>{masks.delete(key);onError('Outfit colors could not load.',error);const plain=new THREE.DataTexture(new Uint8Array(4),1,1);plain.needsUpdate=true;return {head:plain,body:plain};}));
    return masks.get(key);
  }
  function hairReader(texture) {
    if(texture.isDataTexture)return ()=>false;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const q=canvas.getContext('2d',{willReadFrequently:true});q.drawImage(texture.image,0,0,128,128);const pixels=q.getImageData(0,0,128,128).data;
    // The tail of the original style shares the map, below the neck; new hair does not grow from it.
    return (u,v)=>v<.45&&pixels[(Math.min(127,Math.floor(v*128))*128+Math.min(127,Math.floor(u*128)))*4+1]>150;
  }
  const pending = new Set();
  let crowdCount=0,detailActive=0,residencyDirty=true,lastResidency=null;const releasedResources=new WeakSet();const ambientClips=new Map();
  // Ambient clips download per animation set, only once someone needs them.
  const seatedClips=new Map();
  function seatedMotions(set){if(!seatedClips.has(set))seatedClips.set(set,Promise.all(Object.entries(SEATED_MOTIONS).map(async ([name,file])=>({name,gltf:await load(set+'_'+file+'.glb')}))));return seatedClips.get(set);}
  // Seated clips load the first time a character of that set sits down.
  function loadSeated(data){if(data.seatedLoading||!data.ready)return;data.seatedLoading=true;seatedMotions(MODELS[data.model].set).then(list=>{for(const {name,gltf:motion} of list){const clip=retargetMotion(motion.animations[0],motion.scene,data.source);clip.name=name;data.actions[name]=data.mixer.clipAction(clip);}data.seatedReady=true;}).catch(error=>{data.seatedLoading=false;onError('Seated gestures could not load.',error);});}
  function ambientMotions(set){if(!ambientClips.has(set))ambientClips.set(set,Promise.all(Object.entries(AMBIENT_MOTIONS).map(async ([name,file])=>({name,gltf:await load(set+'_'+file+'.glb')}))));return ambientClips.get(set);}
  function phoneProp(){const phone=new THREE.Mesh(new THREE.BoxGeometry(.072,.145,.011),new THREE.MeshStandardMaterial({color:0x15181c,roughness:.35,metalness:.4}));phone.name='Phone';phone.castShadow=true;phone.visible=false;return phone;}
  function load(file) { return loader.loadAsync(new URL(file,baseURL).href); }
  function template(key) {
    if (!templates.has(key)) templates.set(key,load(MODELS[key].file));
    return templates.get(key);
  }
  function motions(set) {
    if (!animations.has(set)) animations.set(set,Promise.all(Object.entries(MOTIONS).map(async ([name,file])=>({ name, gltf: await load(set+'_'+file+'.glb') }))));
    return animations.get(set);
  }
  function placeholder(shirt) {
    const group = new THREE.Group(), skin = clothMaterial(0xb99178);
    const torso = new THREE.Mesh(new RoundedBoxGeometry(.36,.48,.22,3,.06),clothMaterial(shirt)); torso.position.y=.88; group.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13,16,12),skin);head.scale.y=1.18;head.position.y=1.27;group.add(head);
    for (const side of [-1,1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.068,.43,4,8),clothMaterial(0x394852));leg.position.set(side*.09,.33,0);group.add(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.045,.36,4,8),skin);arm.position.set(side*.235,.85,0);group.add(arm);
    }
    return group;
  }
  const tempPosition=new THREE.Vector3(),tempQuaternion=new THREE.Quaternion(),rootInverse=new THREE.Quaternion(),eyeLevel=new THREE.Vector3();
  function rememberAnchor(actor,bone,anchor) {
    actor.updateMatrixWorld(true);
    rootInverse.copy(actor.getWorldQuaternion(tempQuaternion)).invert();
    const rest = rootInverse.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion())).invert();
    return { bone, anchor, rest };
  }
  // Lead the fitting-room pivot with the eyes and head. Save the sampled
  // clip before posing so stopping, changing clothes and pausing cannot
  // accumulate a rotation on rigs with an unkeyed head.
  function turnLead(frame){
    const up=new THREE.Vector3(0,1,0).applyQuaternion(frame.rest);
    const saved=new THREE.Quaternion();
    let applied=false,yaw=0;
    return {
      release(){
        if(applied)frame.bone.quaternion.copy(saved);
        applied=false;
      },
      pose(walk,dt){
        if(!walk){yaw=0;return 0;}
        const {smoothstep,damp}=THREE.MathUtils;
        const t=walk.time;
        const look=walk.playing?smoothstep(t,.71,1.24)*(1-smoothstep(t,3.52,4.23)):0;
        yaw=damp(yaw,look*.21,9,dt);
        saved.copy(frame.bone.quaternion);
        frame.bone.rotateOnAxis(up,yaw);
        frame.bone.updateWorldMatrix(false,true);
        applied=true;
        return look*.24-yaw*.72;
      }
    };
  }
  function updateAnchor(actor,frame) {
    actor.worldToLocal(frame.bone.getWorldPosition(tempPosition)); frame.anchor.position.copy(tempPosition);
    rootInverse.copy(actor.getWorldQuaternion(tempQuaternion)).invert();
    frame.anchor.quaternion.copy(rootInverse).multiply(frame.bone.getWorldQuaternion(tempQuaternion)).multiply(frame.rest);
  }
  function setAppearance(actor,appearance) {
    const data=actor.userData.character; data.appearance={...data.appearance,...appearance};
    data.fallback.children[0].material.color.setHex(data.appearance.shirt??0x496d84);
    for(const i of [2,4])data.fallback.children[i].material.color.setHex(data.appearance.pants??0x394852);
    if (!data.uniforms) return;
    const a=data.appearance;
    if(data.formal){
      const style=a.garment?.gown;
      data.uniforms.gownSkin.value.setHex(a.skin??0xc99472);
      data.uniforms.gownSleeve.value=!style?0:style==='black'?2:style==='ice'?3:1;
    }
    if(data.dressLayers){
      const dress=a.garment?.slot==='dress'&&!a.garment.gown?a.garment:null;
      data.uniforms.dressTrim.value.setHex(dress?.trim??0xffffff);
      data.uniforms.dressStyle.value=dress?({flower:1,star:2,satin:3,tier:4})[dress.cut]:0;
      data.dressLayers.dress(a);
    }
    data.formal?.select(a.garment);
    if(a.garment?.gown&&data.anchors)data.earrings??=dropEarrings(data.accessories.head,data.model,data.height/MODELS[data.model].height);
    data.earrings?.wear(data.riding?null:a.garment?.gown);
    if(a.ribbon!=null&&data.anchors&&!data.ribbon){data.ribbon=new THREE.Mesh(hairBow(),new THREE.MeshStandardMaterial({roughness:.38,side:THREE.DoubleSide}));data.ribbon.name='Hair ribbon';data.accessories.head.add(data.ribbon);}
    if(data.ribbon){data.ribbon.visible=a.ribbon!=null&&!data.riding;if(a.ribbon!=null){const full=a.style==='curls',top=data.accessories.hair.hatLine;data.ribbon.material.color.setHex(a.ribbon);data.ribbon.scale.setScalar(full?.95:.78);data.ribbon.position.set(full?.108:.076,top+(full?.062:.04),full?.05:.022);data.ribbon.rotation.set(-.45,.85,-.35);}}
    const skin=data.uniforms.avatarSkinRatio.value.setHex(a.skin??0xc99472),[r,g,b]=data.tone?.skin||[.558,.261,.148];skin.setRGB(skin.r/r,skin.g/g,skin.b/b);
    if(data.uniforms.avatarEyes){const eyes=eyeColor(a.skin??0xc99472);data.uniforms.avatarEyesEnabled.value=eyes===null?0:1;if(eyes!==null)data.uniforms.avatarEyes.value.setHex(eyes);}
    data.uniforms.avatarShirt.value.setHex(a.shirt??0x496d84); data.uniforms.avatarHair.value.setHex(a.hair??0x483c35);
    data.uniforms.avatarShoes.value.setHex(a.shoes??0x303f52);
    data.uniforms.avatarPants.value.setHex(a.pants??0x9daab1);data.uniforms.avatarPantsEnabled.value=a.pants==null?0:1;data.uniforms.avatarTopPattern.value=a.topPattern?1:0;
    data.accessories.hatMaterial.color.setHex(a.hatColor??0xe0b957);data.accessories.backpackMaterial.color.setHex(a.backpackColor??0x657e92);
    const style=data.tone?hairstyle(data.tone,a.style):a.style;data.accessories.hair.grow?.(style);if(data.uniforms.avatarTail)data.uniforms.avatarTail.value=style?0:1;
    data.accessories.hair.curls.visible=style==='curls'; data.accessories.hair.bun.visible=style==='bun';if(data.accessories.hair.cap){data.accessories.hair.cap.visible=!!style;data.accessories.hair.short.visible=style==='short';}
    data.accessories.hair.material.color.setHex(a.hair??0x483c35);data.accessories.hair.strands?.color.setHex(a.hair??0x483c35);
    if(data.accessories.rideHelmet){data.accessories.rideHelmet.visible=!!data.riding;data.accessories.cycleHelmet.visible=data.riding?.kind==='bicycle';data.accessories.motorHelmet.visible=data.riding?.kind==='motorcycle';if(data.riding)for(const name of ['curls','short','bun'])if(data.accessories.hair[name])data.accessories.hair[name].visible=false;}
    data.accessories.hat.visible=!!a.wardrobe?.hat&&!data.riding;for(const strands of [data.accessories.hair.curls,data.accessories.hair.short,data.accessories.hair.bun])for(const part of strands?.children||[])part.visible=part.name!=='Crown hair'||!(data.accessories.hat.visible||data.police||data.firefighter);data.accessories.backpack.visible=!!a.wardrobe?.backpack;
  }
  const strides=new Map(); // How far each body goes with its walking and running clips.
  function create({ x,z,model='neighbor',scale=1,shirt=0x6b8077,customizable=false,interactive=false,police=false,firefighter=false,seed,ambient,turn=0,ambientSeed,walker=false }) {
    // Background townspeople ask for 'crowd' (or 'crowd-child'); outfit masks only fit the original six.
    const fromCrowd=(model==='crowd'||model==='crowd-child')&&!(customizable||police||firefighter),crowdSeed=seed??crowdCount;
    if(model==='crowd'||model==='crowd-child'){if(fromCrowd&&seed===undefined)crowdCount++;model=fromCrowd?crowdModel(crowdSeed,{child:model==='crowd-child',limit:model==='crowd-child'?crowdLimit.children:crowdLimit.adults}):(model==='crowd'?'neighbor':'boy');}
    // Townspeople fill standing time with ambient clips: 'loner' or 'talk' (turn 0/1 between partners).
    if(ambient===undefined&&fromCrowd)ambient='loner';
    if(!MODELS[model])throw new Error('Unknown character model '+model);
    const actor=new THREE.Group();actor.position.set(x,groundHeight(x,z),z);scene.add(actor);
    const fallback=placeholder(shirt),renderRoot=new THREE.Group(),detailRoot=new THREE.Group();renderRoot.name='Character render range';detailRoot.name='Character detailed render';actor.add(renderRoot);renderRoot.add(fallback,detailRoot);
    const data={ renderRoot,detailRoot,model,walker,customizable:customizable||police||firefighter,interactive,police,firefighter,fallback,appearance:police?{shirt:0x172b45,shoes:0x17212f}:firefighter?{shirt:0xa49158,shoes:0x17212f}:{},last:new THREE.Vector2(x,z),speed:0,active:null,phase:actors.length*.61,ambient:ambient||null,turn,seed:ambientSeed??(fromCrowd?crowdSeed:actors.length),life:0 };
    if(police)actor.userData.role='police-officer';
    actor.userData.character=data;actors.push(actor);
    const hydrate=()=>{delete data.loadDetail;detailActive++;
    const loading=Promise.all([template(model),motions(MODELS[model].set),data.customizable?modelMasks(model):null]).then(([gltf,clips,maps])=>{
      const source=cloneSkeleton(gltf.scene),visual=new THREE.Group();
      source.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(source),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
      const ratio=MODELS[model].height*(.9+.1*scale)/size.y;
      source.position.set(-center.x,-bounds.min.y,-center.z);visual.scale.setScalar(ratio);visual.add(source);data.detailRoot.add(visual);
      data.source=source;data.visual=visual;data.height=MODELS[model].height*(.9+.1*scale);
      const bones=MODELS[model].bones||'Bip01',head=source.getObjectByName(bones+'_Head');
      const leftEye=source.getObjectByName(bones+'_LEye');
      actor.updateMatrixWorld(true);
      // Eyes sit in front of the head on these Rocketbox meshes (+Z in the actor's rest pose).
      // Measure that in actor space. World Z also includes the yaw already applied by a patrol
      // or crosswalk, so a character facing down the street looked "backward" and received a
      // permanent extra half-turn. The walk clips themselves face the same +Z direction.
      if(head&&leftEye){
        const headPosition=actor.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
        const eyePosition=actor.worldToLocal(leftEye.getWorldPosition(new THREE.Vector3()));
        if(eyePosition.z<headPosition.z)visual.rotation.y=Math.PI;
      }
      if(head){actor.updateMatrixWorld(true);data.gaze=createGaze(head,actor);}
      if(data.customizable){
data.tone=CHARACTER_TONES[model];data.uniforms=avatarUniforms(data.tone);
        data.accessories=makeAccessories(real);data.detailRoot.add(data.accessories.head,data.accessories.torso);
      }
      source.traverse(mesh=>{if(!mesh.isMesh)return;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
        if(realistic&&data.customizable&&materialPart(mesh.material.name)==='head')mesh.geometry=refinedHead(mesh.geometry);
        if(model==='child'&&data.customizable&&materialPart(mesh.material.name)==='body')mesh.geometry=tailoredBody(mesh.geometry);
        const surface=materialPart(mesh.material.name);
        if(data.customizable&&surface!=='body')mesh.customDepthMaterial=avatarDepth(surface,data.uniforms,maps.head);
        const prepare=m=>{const part=materialPart(m.name),mat=data.customizable?makeAvatarMaterial(m,part,data.uniforms,maps[part],real):makeCrowdMaterial(m,part,real);if(part==='strands'){mat.userData.strands=true;mat.alphaToCoverage=smoothHair;}return mat;};
        mesh.material=Array.isArray(mesh.material)?mesh.material.map(prepare):prepare(mesh.material);
      });
      actor.updateMatrixWorld(true);data.contacts=[];data.jumpBones=[];source.traverse(bone=>{if(bone.isBone&&/[ _](L|R)[ _](Thigh|Calf|UpperArm)$/.test(bone.name))data.jumpBones.push(bone);if(bone.isBone&&/[ _](L|R)[ _]Foot$/.test(bone.name)){const pos=bone.getWorldPosition(new THREE.Vector3());data.contacts.push({bone,soleDepth:pos.y-actor.position.y,toe:bone.children.find(b=>b.isBone&&/Toe0$/.test(b.name))||null});}});
      if(!data.customizable&&data.contacts.length===2)data.stance=createPlantedFeet(visual,data.contacts.map(c=>c.bone),actor);
      if(data.uniforms)source.traverse(m=>{if(m.isMesh&&/body/i.test(m.material.name))data.uniforms.avatarCloth.value=clothScale(m.geometry,data.height);});
      data.mixer=new THREE.AnimationMixer(source);data.actions={};
      for(const {name,gltf:motion} of clips){const clip=retargetMotion(motion.animations[0],motion.scene,source);clip.name=name;data.actions[name]=data.mixer.clipAction(clip);}
      const thighs=data.contacts.map(c=>{let b=c.bone;while(b&&!/[ _]Thigh$/.test(b.name))b=b.parent;return b;}),feet=data.contacts.map(c=>c.toe||c.bone);
      if(feet.length===2&&thighs.every(Boolean)){
        const body=model+':'+scale+':'+data.customizable;
        if(!strides.has(body))strides.set(body,{walk:measureStride({actor,mixer:data.mixer,action:data.actions.walk,feet}),run:measureStride({actor,mixer:data.mixer,action:data.actions.run,feet})});
        data.natural=strides.get(body);data.stride=createStride({actor,visual,thighs,feet,ankles:data.contacts.map(c=>c.bone)});data.reach=1;
      }
      if(data.customizable){
        const spine=source.getObjectByName('Bip02_Spine2')||source.getObjectByName('Bip01_Spine2')||source.getObjectByName('Bip02 Spine2')||source.getObjectByName('Bip01 Spine2');
        let headMesh;source.traverse(m=>{if(m.isMesh&&/head/i.test(m.material.name))headMesh=m;});
        if(headMesh){
          const origin=actor.worldToLocal(head.getWorldPosition(new THREE.Vector3())),top=headTop(headMesh,actor,origin),fit=data.accessories;
          // Hats were drawn for an adult; seat them on this head and hide the hair they cover.
          // `edge` is the height of the brim, helmet rim or shell centre in its own drawing; it lands `below` the crown.
          const k=Math.min(1,Math.max(.8,top/.2));for(const [hat,edge,below] of [[fit.hat,.2,.07],[fit.cycleHelmet,.11,.075],[fit.motorHelmet,.11,.105]]){hat.scale.setScalar(k);hat.position.y=top-below-edge*k;}
          fit.hair.hatLine=top-.072;
          if(data.tone.styles.length&&!maps.head.isDataTexture)growHair(fit.hair,data.tone.styles,{mesh:headMesh,actor,origin,isHair:hairReader(maps.head),detail:realistic});
        }
        data.anchors=[rememberAnchor(actor,head,data.accessories.head),rememberAnchor(actor,spine,data.accessories.torso)];
        data.turnLead=turnLead(data.anchors[0]);
        let body;source.traverse(m=>{if(m.isMesh&&materialPart(m.material.name)==='body')body=m;});
        if(model==='child'){
          data.dressLayers=makeDressLayers(actor,data,body,rememberAnchor);
        }
        data.formal=gownFitter(actor,data,bones,body);
        setAppearance(actor,data.appearance);
        data.accessories.policeCap.visible=data.police;
        data.accessories.policeBadge.visible=data.police;
        data.accessories.fireHelmet.visible=data.firefighter;data.accessories.fireStripes.visible=data.firefighter;
      }
      fallback.visible=false;data.ready=true;residencyDirty=true;setMotion(data,'idle');if(data.seated)loadSeated(data);data.actions.idle.time=data.phase%data.actions.idle.getClip().duration;
      if(data.ambient)ambientMotions(MODELS[model].set).then(list=>{for(const {name,gltf:motion} of list){const clip=retargetMotion(motion.animations[0],motion.scene,source);clip.name=name;data.actions[name]=data.mixer.clipAction(clip);}const hand=source.getObjectByName((MODELS[model].bones||'Bip01')+'_R_Hand');if(hand){data.phone=phoneProp();hand.add(data.phone);const s=hand.getWorldScale(new THREE.Vector3()).x;data.phone.scale.setScalar(.8/Math.max(1e-6,s));data.phone.position.set(.09/s,.015/s,.025/s);data.phone.rotation.set(Math.PI/2,0,Math.PI/2);}data.ambientReady=true;}).catch(error=>onError('Townsperson gestures could not load.',error));
      data.mixer.update(0);data.face=createFace(source,bones);actor.updateMatrixWorld(true);if(data.anchors)for(const frame of data.anchors)updateAnchor(actor,frame);
      return actor;
    }).catch(error=>{data.failed=true;data.ready=false;fallback.visible=true;if(data.visual)data.visual.visible=false;if(data.accessories){data.accessories.head.visible=false;data.accessories.torso.visible=false}onError('A detailed character could not load; a temporary character is being used.',error);return actor;});
    pending.add(loading);loading.finally(()=>{pending.delete(loading);detailActive--;});data.loading=loading;return loading;
    };
    if(detailRadius===Infinity&&detailConcurrency===Infinity)hydrate();else data.loadDetail=hydrate;
    return actor;
  }
  function setMotion(data,name) {
    if(data.active===name)return;
    const previous=data.actions[data.active],next=data.actions[name];
    if(previous)previous.fadeOut(.2);
    // A fresh rig has no previous pose. A fade from zero would leave the
    // bind pose on screen indefinitely when the first frame is paused.
    next.reset();
    if(previous)next.fadeIn(.2);
    next.play();data.active=name;
  }
  function setResting(actor,rest=null){const d=actor.userData.character;d.resting=rest;d.seated=null;if(d.visual){d.visual.rotation.x=0;d.visual.position.y=0;}}
  function restingPose(actor,data){if(!data.visual)return;data.visual.rotation.x=-Math.PI/2;data.visual.position.y=0;actor.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(data.visual,true);data.visual.position.y+=actor.position.y+data.resting.height-bounds.min.y;actor.updateMatrixWorld(true);}
  function setSeated(actor,seat=null){const d=actor.userData.character;d.seated=seat;if(!seat&&d.visual)d.visual.position.y=0;if(seat)loadSeated(d);}
  function seatedPose(actor,data){
    const find=(side,part)=>{let result;data.source.traverse(b=>{if(b.isBone&&b.name.replaceAll('_',' ').endsWith((side?side+' ':'')+part))result=b;});return result;};
    const pelvis=find('', 'Pelvis');if(!pelvis)return;
    data.visual.position.y=0;actor.updateMatrixWorld(true);data.visual.position.y+=actor.position.y+data.seated.height+.04-pelvis.getWorldPosition(new THREE.Vector3()).y;actor.updateMatrixWorld(true);
    const forward=new THREE.Vector3(Math.sin(actor.rotation.y),0,Math.cos(actor.rotation.y));
    function aim(bone,child,direction){if(!bone||!child)return;const parent=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();bone.quaternion.setFromUnitVectors(child.position.clone().normalize(),direction.clone().applyQuaternion(parent).normalize());actor.updateMatrixWorld(true);}
    // Seated clips animate the upper body; legs still fit this seat's height (the clips assume a taller chair).
    const clipUpper=!!SEATED_MOTIONS[data.active];
    // Two-bone leg fit: the foot lands on the ground in front of the seat with the knee forward.
    // Legs too short for the seat (small kids) simply reach toward that spot and dangle.
    const point=(bone,child,target)=>{if(!bone||!child)return;const dir=target.clone().sub(bone.getWorldPosition(new THREE.Vector3())).applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();bone.quaternion.setFromUnitVectors(child.position.clone().normalize(),dir);actor.updateMatrixWorld(true);};
    const ankle=actor.position.y+.075*data.height/1.75;
    for(const side of ['L','R']){const thigh=find(side,'Thigh'),calf=find(side,'Calf'),foot=find(side,'Foot');
      if(thigh&&calf&&foot){aim(thigh,calf,forward.clone().add(new THREE.Vector3(0,-.08,0)));const hip=thigh.getWorldPosition(new THREE.Vector3()),knee0=calf.getWorldPosition(new THREE.Vector3()),l1=hip.distanceTo(knee0),l2=knee0.distanceTo(foot.getWorldPosition(new THREE.Vector3()));
        const target=hip.clone().addScaledVector(forward,l1*.9);target.y=ankle;const delta=target.clone().sub(hip),reach=THREE.MathUtils.clamp(delta.length(),Math.abs(l1-l2)+.001,l1+l2-.001),axis=delta.normalize(),along=(l1*l1-l2*l2+reach*reach)/(2*reach),bend=forward.clone().addScaledVector(axis,-forward.dot(axis)).normalize(),knee=hip.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));
        point(thigh,calf,knee);point(calf,foot,hip.clone().addScaledVector(axis,reach));}
      if(clipUpper)continue;const upper=find(side,'UpperArm'),fore=find(side,'Forearm'),hand=find(side,'Hand');aim(upper,fore,forward.clone().multiplyScalar(.22).add(new THREE.Vector3(0,-1,0)));aim(fore,hand,forward.clone().add(new THREE.Vector3(0,-.15,0)));}
  }
  function setRiding(actor,ride=null){const d=actor.userData.character;d.riding=ride;if(d.visual)d.visual.position.set(0,0,0);if(!ride){actor.rotation.x=actor.rotation.z=0;}setAppearance(actor,d.appearance);}
  function ridingPose(actor,data){
    const targets=data.riding.targets();if(!targets)return;
    const find=(side,part)=>{let found;data.source.traverse(b=>{if(b.isBone&&b.name.replaceAll('_',' ').endsWith((side?side+' ':'')+part))found=b;});return found;};
    const pelvis=find('','Pelvis');if(!pelvis)return;
    actor.updateMatrixWorld(true);const offset=actor.worldToLocal(targets.seat.clone()).sub(actor.worldToLocal(pelvis.getWorldPosition(new THREE.Vector3())));data.visual.position.add(offset);actor.updateMatrixWorld(true);
    function aim(bone,child,point){if(!bone||!child)return;const direction=point.clone().sub(bone.getWorldPosition(new THREE.Vector3())).applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();bone.quaternion.setFromUnitVectors(child.position.clone().normalize(),direction);actor.updateMatrixWorld(true);}
    function solve(upper,lower,end,target,pole){if(!upper||!lower||!end)return;const a=upper.getWorldPosition(new THREE.Vector3()),b=lower.getWorldPosition(new THREE.Vector3()),c=end.getWorldPosition(new THREE.Vector3()),l1=a.distanceTo(b),l2=b.distanceTo(c),delta=target.clone().sub(a),distance=THREE.MathUtils.clamp(delta.length(),Math.abs(l1-l2)+.001,l1+l2-.001),axis=delta.normalize(),along=(l1*l1-l2*l2+distance*distance)/(2*distance),bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize(),joint=a.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));aim(upper,lower,joint);aim(lower,end,a.clone().addScaledVector(axis,distance));}
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion),right=new THREE.Vector3(1,0,0).applyQuaternion(actor.quaternion);
    const spine=find('','Spine'),spine1=find('','Spine1');if(spine&&spine1){const posture=new THREE.Vector3(0,1,0).applyQuaternion(actor.quaternion).addScaledVector(forward,data.riding.kind==='motorcycle'?.85:.45);aim(spine,spine1,spine.getWorldPosition(new THREE.Vector3()).add(posture));}
    for(const side of ['L','R']){const upper=find(side,'UpperArm'),fore=find(side,'Forearm'),hand=find(side,'Hand'),thigh=find(side,'Thigh'),calf=find(side,'Calf'),foot=find(side,'Foot');if(!upper||!thigh)continue;const sign=actor.worldToLocal(upper.getWorldPosition(new THREE.Vector3())).x<0?-1:1,index=sign<0?0:1;solve(upper,fore,hand,targets.hands[index],right.clone().multiplyScalar(sign).addScaledVector(forward,-.35));solve(thigh,calf,foot,targets.feet[index],forward.clone().addScaledVector(right,sign*.25));}
  }
  function setActivity(actor,type='idle',held=null){actor.userData.character.activity={type,held};}
  function activityPose(actor,data){
    const activity=data.activity;if(!activity)return;
    const {type,held}=activity,forward=new THREE.Vector3(Math.sin(actor.rotation.y),0,Math.cos(actor.rotation.y));
    const find=(side,part)=>{let result;data.source.traverse(b=>{if(b.isBone&&b.name.replaceAll('_',' ').endsWith(side+' '+part))result=b;});return result;};
    function aim(bone,child,direction){if(!bone||!child)return;bone.quaternion.setFromUnitVectors(child.position.clone().normalize(),direction.clone().applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize());actor.updateMatrixWorld(true);}
    if(type!=='idle')for(const side of (type==='brew'?['L','R']:['R'])){const upper=find(side,'UpperArm'),fore=find(side,'Forearm'),hand=find(side,'Hand'),drinking=type==='sip'||type==='eat';
      aim(upper,fore,forward.clone().multiplyScalar(drinking?.35:.7).add(new THREE.Vector3(0,-.6,0)));
      aim(fore,hand,forward.clone().multiplyScalar(drinking?-.2:1).add(new THREE.Vector3(0,drinking?1:.1+Math.sin(data.phase*3)*.15,0)));
    }
    if(held&&held.visible){const hand=find('R','Hand');if(hand){held.position.copy(actor.worldToLocal(hand.getWorldPosition(new THREE.Vector3())));held.position.y+=.035;}else held.position.set(.25,1.1,.3);held.rotation.set(0,0,0);}
  }
  // Disposing GPU resources keeps the decoded model cache intact. A shared
  // buffer/texture is retained while ANY nearby actor still uses it. Three
  // uploads the same resource again on return; no repeat network request.
  function updateResidency(player){
    if(residencyRadius===Infinity||!player)return;
    if(!residencyDirty&&lastResidency&&lastResidency.distanceToSquared(player.position)<256)return;
    residencyDirty=false;lastResidency=player.position.clone();const all=new Set(),active=new Set();
    for(const actor of actors){const keep=actor===player||actor.position.distanceTo(player.position)<=residencyRadius;
      const add=r=>{if(!r?.dispose)return;all.add(r);if(keep)active.add(r);};
      actor.userData.character.renderRoot.traverse(o=>{if(!o.isMesh)return;add(o.geometry);add(o.customDepthMaterial);add(o.skeleton?.boneTexture);for(const material of Array.isArray(o.material)?o.material:[o.material]){add(material);for(const value of Object.values(material))if(value?.isTexture)add(value);}});
    }
    for(const resource of active)releasedResources.delete(resource);
    for(const resource of all)if(!active.has(resource)&&!releasedResources.has(resource)){resource.dispose();releasedResources.add(resource);}
  }
  const footAt=new THREE.Vector3(),toeAt=new THREE.Vector3();
  // After every pose is final, so patches never trail the shoes.
  function groundPeople(player,lights){
    shadows.begin();
    for(const actor of actors){
      const data=actor.userData.character;if(!actor.visible||!actor.parent||!data.renderRoot.visible||data.riding||data.resting)continue;
      if(player&&actor!==player&&actor.position.distanceTo(player.position)>SHADOW_RANGE)continue;
      const p=actor.position,ground=groundHeight(p.x,p.z,p.y),lift=Math.max(0,p.y-ground),height=data.height||1.4,size=height/1.6;
      if(data.detailRoot.visible&&data.contacts)for(const {bone,soleDepth,toe} of data.contacts){
        bone.getWorldPosition(footAt);let ax=Math.sin(actor.rotation.y),az=Math.cos(actor.rotation.y),reach=.09*size;
        if(toe){toe.getWorldPosition(toeAt);const dx=toeAt.x-footAt.x,dz=toeAt.z-footAt.z,d=Math.hypot(dx,dz);if(d>.02){ax=dx/d;az=dz/d;reach=d*.55;}}
        const x=footAt.x+ax*reach,z=footAt.z+az*reach,floor=groundHeight(x,z,p.y);shadows.foot(x,floor,z,ax,az,Math.min(footAt.y-soleDepth,toe?toeAt.y-.015*size:Infinity)-floor,size);
      }
      if(data.seated)continue;
      shadows.body(p.x,ground,p.z,lift,size);
      for(const s of lampShadows(p,ground,height,lights))shadows.cast(p.x,ground,p.z,s,lift,size);
    }
    shadows.end();
  }
  // Sidewalk walkers are capped by their own pool, so they are drawn on top of everyone else's limit.
  function detailedNear(player,previewTime=0) {
    const near=actors.filter(actor=>(actor.visible||(actor===player&&previewTime>0))&&actor.userData.character.ready&&(!player||actor.position.distanceTo(player.position)<=detailDrawRadius)).sort((a,b)=>a===player?-1:b===player?1:!player?0:a.position.distanceToSquared(player.position)-b.position.distanceToSquared(player.position));
    const walking=near.filter(a=>a.userData.character.walker),others=near.filter(a=>!a.userData.character.walker);
    // `lively` marks everyone in the finished room around the player. They stand in plain view, so they come before
    // people out in the street, and a full cafe may go a little over the limit rather than show stand-ins.
    const room=player?.userData.character?.lively?others.filter(a=>a.userData.character.lively).slice(0,Math.ceil(detailDrawLimit*1.75)):[];
    return new Set([...room,...others.filter(a=>!room.includes(a)).slice(0,Math.max(0,detailDrawLimit-room.length)),...walking]);
  }
  // Load a hidden walker while nothing else is loading. True once it can be shown.
  function prepare(actor,player) {
    const data=actor.userData.character;
    if(data.loadDetail&&detailActive<detailConcurrency&&!actors.some(a=>a.visible&&a.userData.character.loadDetail&&a.position.distanceToSquared(player.position)<900))data.loadDetail();
    return !!data.ready;
  }
  function update(dt,player,previewTime=0,gesture=null,lights=[]) {
    updateResidency(player);
    // The wardrobe pauses gameplay. Give the player the next free loading slot
    // even there, without starting nearby characters or advancing the clock.
    if(player&&(previewTime>0||(dt>0&&player.visible))&&detailActive<detailConcurrency){
      player.userData?.character?.loadDetail?.();
    }
    const detailed=detailedNear(player,previewTime);
    for(const actor of actors){
      const data=actor.userData.character,x=actor.position.x,z=actor.position.z;
      const dx=x-data.last.x,dz=z-data.last.y,displacement=Math.hypot(dx,dz);data.last.set(x,z);
      const range=!player?0:actor.position.distanceTo(player.position),rich=detailed.has(actor);
      data.renderRoot.visible=range<=drawRadius;
      if(data.renderRoot.visible&&data.renderRoot.parent!==actor)actor.add(data.renderRoot);
      else if(!data.renderRoot.visible&&data.ready)data.renderRoot.removeFromParent();
      data.detailRoot.visible=rich;data.fallback.visible=!rich;
      if((!actor.visible&&!(actor===player&&previewTime>0))||!data.renderRoot.visible)continue;
      actor.position.y=(actor===player&&actor.userData.vertical?.managed?actor.userData.vertical.y:groundHeight(x,z,actor.position.y-(data.stool||0)))+(data.stool||0);
      const jumping=advanceJumpPose(data.jumpPose||(data.jumpPose={}),data.riding||data.seated||data.resting?null:actor.userData.vertical,dt);
      // The lightweight mobile fallback must lie on the mattress too, including
      // while the detailed rig is still loading or has been released at distance.
      const fallback=data.fallback;fallback.rotation.x=data.resting?-Math.PI/2:0;fallback.position.y=0;
      for(const i of [2,4])fallback.children[i].rotation.x=jumping.thigh;
      for(const i of [3,5])fallback.children[i].rotation.x=jumping.arm;
      if(data.resting){actor.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(fallback,true);fallback.position.y+=actor.position.y+data.resting.height-bounds.min.y;}
      else fallback.position.y=-jumping.crouch;
      if(data.loadDetail&&dt>0&&player&&actor.position.distanceTo(player.position)<=detailRadius&&detailActive<detailConcurrency)data.loadDetail();
      if(!data.ready||!rich)continue;
      // Face the direction of travel from world-space movement so turnarounds and crossing paths
      // cannot leave the body facing backward while a walk or run clip is playing.
      if(!data.dance&&!data.riding&&!data.seated&&!data.resting&&displacement>.025&&displacement<1){const heading=characterFacingYaw(dx,dz);if(heading!==null)actor.rotation.y=heading;}
      // Ignore teleports between businesses when selecting a movement animation.
      const speed=dt>0&&displacement<1?displacement/dt:0;data.speed=THREE.MathUtils.damp(data.speed,speed,12,dt);
      const fitting=actor===player&&previewTime>0;
      const poseDt=fitting?Math.min(.05,previewTime):dt;
      // This clock belongs to the open fitting room, never to a save or
      // the world. A full turn includes two straight strides and a pause.
      const walk=fitting&&gesture?.slot==='walk'&&!data.seated&&!data.resting&&!data.riding;
      if(walk){
        if(gesture.playing)gesture.time=(gesture.time+poseDt)%5.4;
        const t=gesture.time;
        gesture.turn=2*Math.PI*THREE.MathUtils.smoothstep(t,1.05,4.17);
        gesture.speed=gesture.playing?1.32*THREE.MathUtils.smoothstep(t,0,.32)*(1-THREE.MathUtils.smoothstep(t,4.24,4.62)):0;
      }
      const strideSpeed=fitting?(walk?gesture.speed:0):data.speed;
      data.life+=dt;let state=fitting?(strideSpeed>.15?'walk':'idle'):data.dance||actor.userData.vertical?.grounded===false||data.seated||data.resting||data.riding?'idle':data.speed>.15?(data.speed>3.2?'run':'walk'):'idle';
      if(data.seated&&data.seatedReady&&!data.resting&&!data.riding){let pick=seatedMotion(data.life,{seed:data.seed});if(data.actions[pick])state=pick;}
      else if(state==='idle'&&!data.dance&&data.ambientReady&&!data.seated&&!data.resting&&!data.riding&&!(data.activity&&data.activity.type!=='idle')){const pick=ambientMotion(data.ambient,data.life,{seed:data.seed,turn:data.turn});if(data.actions[pick])state=pick;}
      setMotion(data,state);if(data.phone)data.phone.visible=PHONE_MOTIONS.includes(state);
      const stepping=state==='walk'||state==='run',pace=stepping?paceOf(strideSpeed,data.natural?.[state]):{rate:1,reach:1};
      data.actions[state].setEffectiveTimeScale(pace.rate??THREE.MathUtils.clamp(strideSpeed/(state==='run'?3.8:1.35),.65,1.9));
      if(data.stride)data.reach=THREE.MathUtils.damp(data.reach,pace.reach,10,poseDt);
      if(data.interactive&&!data.dance&&player&&actor!==player&&data.speed<.15&&actor.position.distanceTo(player.position)<5){const angle=Math.atan2(player.position.x-x,player.position.z-z),delta=Math.atan2(Math.sin(angle-actor.rotation.y),Math.cos(angle-actor.rotation.y));actor.rotation.y+=delta*Math.min(1,dt*3);}
      if(data.uniforms?.clothMotion){
        const motion=data.uniforms.clothMotion.value;
        const pace=data.seated||data.resting||data.riding?0:Math.min(strideSpeed/3.8,1);
        motion.y=THREE.MathUtils.damp(motion.y,pace,8,poseDt);
        motion.x=(motion.x+poseDt*(1.9+motion.y*13))%(4*Math.PI);
        const pack=data.accessories.backpack;
        // The top follows the straps. Let the lower pouch trail the stride.
        pack.rotation.z=.046*motion.y*Math.sin(motion.x*.5);
        pack.position.y=.006*motion.y*Math.sin(motion.x-.7);
      }
      data.turnLead?.release();data.gaze?.release();
      data.formal?.release();
      data.stride?.release();data.dance?.release();
      data.phase+=poseDt;data.mixer.update(poseDt);if(data.resting)restingPose(actor,data);else if(data.seated)seatedPose(actor,data);else if(data.visual)data.visual.position.y=0;actor.updateMatrixWorld(true);
      if(fitting&&gesture&&!walk&&gesture.slot!=='walk'){
        fittingGesture(actor,data,gesture.slot,gesture.time);
        gesture.time+=poseDt;
        actor.updateMatrixWorld(true);
      }
      if(data.riding)ridingPose(actor,data);else if(data.dance)data.dance.pose(poseDt);else if(!data.resting)activityPose(actor,data);
      if(data.stride&&!data.seated&&!data.resting&&!data.riding&&actor.userData.vertical?.grounded!==false)data.stride.pose(data.reach);
      if(data.stance&&!data.seated&&!data.resting&&!data.riding){data.stance.release(0,0);data.visual.updateMatrixWorld(true);data.stance.pose(!!data.lively&&!data.dance&&strideSpeed<.15,poseDt);}
      if(data.lookAt!==undefined&&!data.resting)data.gaze?.look(data.lookAt,poseDt);
      if(!data.riding&&!data.seated&&!data.resting){for(const bone of data.jumpBones||[])bone.rotation.x+=/Calf$/.test(bone.name)?jumping.calf:/Thigh$/.test(bone.name)?jumping.thigh:jumping.arm;if(data.visual)data.visual.position.y-=jumping.crouch;actor.updateMatrixWorld(true);}
      if(!data.riding&&!data.seated&&!data.resting&&actor.userData.vertical?.grounded!==false&&data.contacts?.length){actor.updateMatrixWorld(true);const points=data.contacts.map(({bone,soleDepth})=>({...bone.getWorldPosition(new THREE.Vector3()),soleDepth}));data.visual.position.y+=footContactLift(points,(x,z)=>groundHeight(x,z,actor.position.y));actor.updateMatrixWorld(true);}
      const lead=data.turnLead?.pose(walk?gesture:null,poseDt);
      if(data.anchors)for(const frame of data.anchors)updateAnchor(actor,frame);
      data.earrings?.update(poseDt,actor.rotation.y+(walk?gesture.turn:0),data.resting||displacement>=1);
      const hair=data.accessories?.hair;
      if(hair?.sway)hair.sway(poseDt,actor.rotation.y+(walk?gesture.turn:0),data.accessories.head.position.y,strideSpeed,
        hair.curls.visible&&!data.resting&&!data.riding&&displacement<1);
      data.formal?.update(poseDt,fitting?gesture:null);
      data.dressLayers?.update();
      if(data.face){if((real?.value||data.lively)&&range<FACE_RANGE)data.face.update(poseDt,fitting?data.phase:data.life,{lead,steady:data.lively==='photo',seed:data.seed,talking:/^talk/.test(data.active),asleep:!!data.resting,target:player&&actor!==player&&range<5?eyeLevel.set(player.position.x,player.position.y+(player.userData.character?.height||1.4)*.92,player.position.z):null});else data.face.reset();}
    }
    groundPeople(player,lights);
  }
  // Skin, eyes, hair shine and moving faces. `smooth` softens hair edges when the picture is multisampled.
  function setRealistic(on,{smooth=false}={}) {
    if(!real)return;real.value=on?1:0;const next=on&&smooth;if(next===smoothHair)return;smoothHair=next;
    for(const actor of actors)actor.userData.character.source?.traverse(m=>{if(m.isMesh)for(const mat of [m.material].flat())if(mat.userData.strands){mat.alphaToCoverage=next;mat.needsUpdate=true;}});
  }
  return { shadows,create,setRealistic,setAppearance,setSeated,setResting,setRiding,setActivity,update,detailedNear,prepare,actors,ready:()=>Promise.all([...pending]) };
}
