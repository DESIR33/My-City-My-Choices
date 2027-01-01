// The finished Maple Market, its goods and the people in it; see maple-shop.js for how a shop is built and lit.
import * as THREE from 'three';
import {createMapleShop} from './maple-shop.js';
import {bakerClothes,bodyFront} from './bakery-people.js';
import {createGoods,createPriceCards} from './market-goods.js';
import {MARKET_LIGHT} from './market-light.js';
import {goodPrice} from './market-rules.js';
const AT={x:-18,z:-90},MAKE=60,SEEN=48;
const SHOPPERS=[{at:[-18.9,-92.6,-1.57],model:'mom',shirt:0x4f7a86,skin:0xc99472,hair:0x2c211d,style:'curls'},{at:[-13.3,-90.8,1.57],model:'neighbor',shirt:0x9a6a4c,skin:0xe0af84,hair:0x8b8580,style:'bun'}];
export function createMapleMarket({civicWorld,characters,mobile=false,money,...game}){
 const root=new THREE.Group();root.name='Maple Market service';game.scene.add(root);
 const shop=createMapleShop({...game,characters,mobile,id:'market',name:'Maple Market',at:AT,light:MARKET_LIGHT,furniture:[],inside:p=>civicWorld.marketInside(p),classic:civicWorld.marketClassic,root});
 let goods=null,cards=null,clerk=null,dressed=false;const shoppers=[];
 if(shop.group){goods=createGoods(root,{lite:mobile});cards=createPriceCards(root,money);}
 function make(){const look={shirt:0x3f6a55,shoes:0x262925,skin:0x8a5a3c,hair:0x231a16,style:'short'};clerk=characters.create({x:-23.62,z:-83.2,model:'casual',customizable:true,shirt:look.shirt});characters.setAppearance(clerk,look);clerk.name='Maple Market clerk';clerk.rotation.y=Math.PI/2;
  for(const s of SHOPPERS.slice(0,mobile?1:2)){const a=characters.create({x:s.at[0],z:s.at[1],model:s.model,customizable:true,shirt:s.shirt});characters.setAppearance(a,s);a.name='Market shopper';a.rotation.y=s.at[2];shoppers.push(a);}}
 const api={...shop,root,goods,away:false,closed:false,price:undefined,clerk:()=>clerk,shoppers,
  update(player,sample,rain){
   const d=Math.hypot(player.position.x-AT.x,player.position.z-AT.z);if(shop.group&&!clerk&&d<MAKE)make();root.visible=!shop.group||shop.group.visible;if(cards&&root.visible)cards.update(api.price||goodPrice);
   if(clerk){const near=d<SEEN;clerk.visible=near&&!api.away&&!api.closed;for(const a of shoppers)a.visible=near&&!api.away&&!api.closed;
    const worn=clerk.userData.character?.accessories;if(near&&worn&&!dressed&&clerk.userData.character.visual&&clerk.visible){dressed=true;worn.torso.add(bakerClothes(bodyFront(clerk.userData.character.visual,worn.torso),{cloth:0x2a4b3a,trim:0xd5bc80}).apron);}
    if(clerk.userData.character)clerk.userData.character.lookAt=civicWorld.marketInside(player.position)&&!api.looked?new THREE.Vector3(player.position.x,player.position.y+1.15,player.position.z):api.looked||null;}
   shop.update(player,sample,rain);}};
 return api;
}
