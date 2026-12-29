import {createGrassField} from './grass-field.js';
import {createStreetTrees} from './street-trees.js';
import {createStreetWear,hillMaterial} from './street-wear.js';
// Grass, trees, street wear and hills for the new look. Each part is built on
// first use and on its own: one that fails leaves today's version in place.
export const GROUND_AREA=Object.freeze({minX:-325,maxX:170,minZ:-250,maxZ:170});
export const inGround=(p,a=GROUND_AREA)=>p.x>=a.minX&&p.x<=a.maxX&&p.z>=a.minZ&&p.z<=a.maxZ;
export function grassShare(quality,adaptive){return quality==='basic'?0:quality==='smooth'?.45:adaptive?.35:1;}
export function createNewLookGround({scene,renderer,visualKit,streets,groundLevel,document,detail=null,warn=console.warn}){
 let on=false,parts=null,classicTrees=[],hills=[];
 function attempt(name,build){try{return build();}catch(error){warn('New look '+name+' unavailable; keeping the classic version.',error);return null;}}
 function build(){
  classicTrees=scene.children.filter(o=>o.userData.tree&&inGround(o.position));hills=scene.children.flatMap(o=>o.userData.hill?[o]:o.children.filter(c=>c.userData.hill));
  const trees=classicTrees.map(o=>({x:o.position.x,y:o.position.y,z:o.position.z,...o.userData.tree}));
  parts={trees:attempt('trees',()=>createStreetTrees({scene,trees,visualKit,sunDirection:visualKit.lightDirection,sun:visualKit.sun,document})),
   wear:attempt('street wear',()=>createStreetWear({scene,streets,trees,document})),hill:attempt('hills',hillMaterial),grass:attempt('grass',()=>createGrassField({scene,renderer,groundLevel}))};
 }
 function set(value){
  value=!!value;if(value===on)return;on=value;if(on&&!parts)build();detail?.set(on);
  if(parts.trees){parts.trees.group.visible=on;for(const t of classicTrees)t.visible=!on;}
  if(parts.wear)parts.wear.mesh.visible=on;if(parts.grass){parts.grass.group.visible=on;parts.grass.refresh();}
  if(parts.hill)for(const h of hills){h.userData.classicMaterial??=h.material;h.material=on?parts.hill:h.userData.classicMaterial;}
 }
 function update(position,{quality='cinematic',adaptive=false,wet=0}={}){
  if(!on)return;
  // Oil, patches and dirt all but vanish under water.
  if(parts.wear)parts.wear.mesh.material.opacity=1-.7*wet;parts.trees?.update(position);const grass=parts.grass;if(!grass)return;const share=inGround(position)?grassShare(quality,adaptive):0;if(share!==grass.share)grass.setShare(share);
  if(share>0)try{grass.update(position);}catch(error){warn('New look grass stopped.',error);grass.group.visible=false;parts.grass=null;}
 }
 return {set,update,get active(){return on;},get parts(){return parts;}};
}
