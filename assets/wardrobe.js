import {scaled} from './economy.js';
// Catalogue prices are Sprout money; clothingPrice() scales them to the active tier.
export const clothingPrice=(item,tier)=>scaled(item.price,'clothes',tier);
export const CLOTHING_STORE=Object.freeze({x:42,z:30,entry:{x:42,z:42},counter:{x:45,z:23.6}});
export const CLOTHING_SLOTS=Object.freeze({top:'Tops',bottom:'Trousers',skirt:'Skirts',dress:'Dresses',shoes:'Sneakers',heels:'Heels',hat:'Hats',backpack:'Bags'});
// The label, table stock and interaction target all use the same floor plan.
export const SHOP_TABLES=[
 {x:39.55,z:35.2,slot:'top'}, {x:44.45,z:35.2,slot:'backpack'},
 {x:39.55,z:28.7,slot:'bottom'}, {x:44.45,z:28.7,slot:'hat'}
];
const departments=[
 ...SHOP_TABLES.map(t=>({...t,w:1.42,d:2.56})),
 ...[27,34].map(z=>({x:36.88,z,w:1.21,d:4,slot:z===27?'dress':'top'})),
 ...[24.7,35.7].map(z=>({x:48.37,z,w:.4,d:4.2,slot:z===35.7?'heels':'shoes'})),
 {x:47.15,z:35,w:1.5,d:1.82,slot:'skirt'},
 {x:37.17,z:20.8,w:3.28,d:.7,slot:'top'},
 {x:40.76,z:20.8,w:1.73,d:.7,slot:'backpack'},
 {x:45,z:22,w:5,d:1.15,slot:'checkout'}
];
export function shopDepartment({x,z}){
 // Measure from the edge so the full length of a rail responds. Leave the
 // middle of the runner neutral for browsing the whole collection.
 let nearest=null,range=1.54;
 for(const spot of departments){
  const dx=Math.max(0,Math.abs(spot.x-x)-spot.w/2),dz=Math.max(0,Math.abs(spot.z-z)-spot.d/2);
  const distance=Math.hypot(dx,dz);
  if(distance<range){nearest=spot;range=distance;}
 }
 return nearest;
}
export const CLOTHES=Object.freeze([
 {id:'starter-top',slot:'top',name:'Original shirt',price:0,color:null},
 {id:'shirt',slot:'top',name:'City T-shirt',price:200,color:0xb85c4a},
 {id:'shirt-sage',slot:'top',name:'Sage T-shirt',price:200,color:0x63805d},
 {id:'shirt-lilac',slot:'top',name:'Lilac T-shirt',price:250,color:0x9274ab},
 {id:'shirt-stripe',slot:'top',name:'Coastal striped shirt',price:300,color:0x3b8591,pattern:1},
 {id:'shirt-navy',slot:'top',name:'Midnight T-shirt',price:250,color:0x253d59},
 {id:'starter-bottom',slot:'bottom',name:'Original jeans',price:0,color:null},
 {id:'pants-denim',slot:'bottom',name:'Indigo jeans',price:250,color:0x345574},
 {id:'pants-charcoal',slot:'bottom',name:'Charcoal jeans',price:250,color:0x44494e},
 {id:'pants-sand',slot:'bottom',name:'Sand trousers',price:250,color:0xb8a381},
 {id:'pants-olive',slot:'bottom',name:'Olive trousers',price:250,color:0x66704d},
 {id:'pants-plum',slot:'bottom',name:'Plum trousers',price:250,color:0x70526a},
 {id:'skirt-pleat',slot:'bottom',department:'skirt',name:'Juniper pleated skirt',price:300,color:0x256358,trim:0xa9c7a1,cut:'pleat',length:.443},
 {id:'skirt-check',slot:'bottom',department:'skirt',name:'Berry plaid skirt',price:350,color:0x882f46,trim:0xf3ce96,cut:'check',length:.392},
 {id:'skirt-rose',slot:'bottom',department:'skirt',name:'Rose tiered skirt',price:350,color:0xcc7180,trim:0xffdad0,cut:'tier',length:.507},
 {id:'gown-emerald',slot:'dress',name:'Emerald fan gown',price:800,color:0x023522,trim:0x319870,gown:'emerald'},
 {id:'gown-ruby',slot:'dress',name:'Ruby velvet gown',price:850,color:0x640821,trim:0xc83750,gown:'ruby'},
 {id:'gown-ice',slot:'dress',name:'Ice blue crystal gown',price:900,color:0x9ab9d6,trim:0xe3f3ff,gown:'ice'},
 {id:'gown-gold',slot:'dress',name:'Champagne cape gown',price:850,color:0xd9b680,trim:0xf5cd8b,gown:'gold'},
 {id:'gown-amethyst',slot:'dress',name:'Amethyst orchid gown',price:900,color:0x55244e,trim:0xb778a9,gown:'amethyst'},
 {id:'gown-black',slot:'dress',name:'Midnight bow gown',price:800,color:0x0c0a11,trim:0x524c5b,gown:'black'},
 {id:'dress-ruby',slot:'dress',name:'Ruby satin dress',price:500,color:0xa21f40,trim:0xf0be78,cut:'satin',length:.466},
 {id:'dress-meadow',slot:'dress',name:'Meadow floral dress',price:450,color:0x277c75,trim:0xffedcc,cut:'flower',length:.424},
 {id:'dress-lilac',slot:'dress',name:'Lilac tiered dress',price:500,color:0x9274be,trim:0xf7deef,cut:'tier',length:.52},
 {id:'dress-night',slot:'dress',name:'Midnight star dress',price:550,color:0x273564,trim:0xfbd589,cut:'star',length:.485},
 {id:'starter-shoes',slot:'shoes',name:'Original sneakers',price:0,color:null},
 {id:'shoes',slot:'shoes',name:'Everyday blue sneakers',price:300,color:0x4e7796},
 {id:'shoes-white',slot:'shoes',name:'Cloud white sneakers',price:300,color:0xe5e1d8},
 {id:'shoes-coral',slot:'shoes',name:'Coral sneakers',price:300,color:0xbe705b},
 {id:'shoes-forest',slot:'shoes',name:'Forest sneakers',price:300,color:0x42624c},
 {id:'shoes-black',slot:'shoes',name:'Black sneakers',price:300,color:0x292e32},
 {id:'heels-cherry',slot:'shoes',department:'heels',name:'Cherry Mary Jane heels',price:350,color:0x9a2336,heel:'strap'},
 {id:'heels-onyx',slot:'shoes',department:'heels',name:'Onyx heeled boots',price:450,color:0x28212c,heel:'boot'},
 {id:'heels-pearl',slot:'shoes',department:'heels',name:'Pearl high heels',price:400,color:0xeee0c7,heel:'pump'},
 {id:'none-hat',slot:'hat',name:'No hat',price:0,color:null},
 {id:'hat',slot:'hat',name:'Sun hat',price:200,color:0xe0b957},
 {id:'hat-cream',slot:'hat',name:'Cream sun hat',price:250,color:0xe7d9b9},
 {id:'hat-navy',slot:'hat',name:'Navy sun hat',price:250,color:0x334a61},
 {id:'hat-sage',slot:'hat',name:'Sage sun hat',price:250,color:0x7d9377},
 {id:'hat-rose',slot:'hat',name:'Rose sun hat',price:250,color:0xb77e89},
 // Gifts have no price, so the shop never lists them.
 {id:'ribbon-rose',slot:'hat',name:'Rose satin hair ribbon',price:0,color:0xf08fae,gift:true},
 {id:'none-backpack',slot:'backpack',name:'No bag',price:0,color:null},
 {id:'backpack',slot:'backpack',name:'Canvas backpack',price:400,color:0x657e92},
 {id:'backpack-olive',slot:'backpack',name:'Olive backpack',price:400,color:0x66734a},
 {id:'backpack-clay',slot:'backpack',name:'Clay backpack',price:400,color:0xb16d50},
 {id:'backpack-plum',slot:'backpack',name:'Plum backpack',price:400,color:0x76577f},
 {id:'backpack-sand',slot:'backpack',name:'Sand backpack',price:400,color:0xb9a487},
]);
const starters={top:'starter-top',bottom:'starter-bottom',shoes:'starter-shoes',hat:'none-hat',backpack:'none-backpack'};
export function freshWardrobe(colors={}){return {owned:Object.values(starters),equipped:{...starters},starter:{shirt:colors.shirt??0x496d84,shoes:colors.shoes??0x303f52},receipts:[],spent:0};}
export function restoreWardrobe(saved,legacy={},colors={}){
 const s=freshWardrobe({shirt:legacy.shirt?0x496d84:colors.shirt,shoes:legacy.shoes?0x303f52:colors.shoes});
 if(saved&&typeof saved==='object'){
  s.owned=[...new Set([...s.owned,...(Array.isArray(saved.owned)?saved.owned.filter(id=>CLOTHES.some(i=>i.id===id)):[])])];
  for(const slot of Object.keys(starters)){const id=saved.equipped?.[slot];if(s.owned.includes(id)&&CLOTHES.some(i=>i.id===id&&i.slot===slot))s.equipped[slot]=id;}
  const dress=saved.equipped?.dress;
  if(s.owned.includes(dress)&&CLOTHES.some(i=>i.id===dress&&i.slot==='dress'))s.equipped.dress=dress;
  for(const key of ['shirt','shoes'])if(Number.isInteger(saved.starter?.[key])&&saved.starter[key]>=0&&saved.starter[key]<=0xffffff)s.starter[key]=saved.starter[key];
  s.receipts=Array.isArray(saved.receipts)?saved.receipts.filter(r=>r&&Number.isSafeInteger(r.total)&&r.total>0&&Array.isArray(r.items)&&r.items.every(id=>CLOTHES.some(i=>i.id===id))).slice(-30):[];
  s.spent=Number.isSafeInteger(saved.spent)&&saved.spent>=0?saved.spent:0;
 }else for(const id of ['shirt','shoes','hat','backpack'])if(legacy[id]===true){s.owned.push(id);s.equipped[CLOTHES.find(i=>i.id===id).slot]=id;}
 return s;
}
// A dress covers the last pair of separates. Keep their IDs so changing
// either piece brings back the other. Preview and checkout use the same order.
export function outfitWith(previous,items){
 const equipped={...previous};
 for(const item of items){
  if(item.slot==='top'||item.slot==='bottom')delete equipped.dress;
  equipped[item.slot]=item.id;
 }
 return equipped;
}
export function isWorn(equipped,item){
 return equipped[item.slot]===item.id&&!(equipped.dress&&(item.slot==='top'||item.slot==='bottom'));
}
export function buyClothes(state,wallet,ids,day=1){
 if(!Array.isArray(ids)||!ids.length||ids.some(id=>!CLOTHES.some(i=>i.id===id)))return {ok:false,state,wallet,reason:'Choose an item from the shop.'};
 const items=[...new Set(ids)].map(id=>CLOTHES.find(i=>i.id===id)).filter(i=>i.price>0&&!state.owned.includes(i.id)),total=items.reduce((n,i)=>n+clothingPrice(i),0);
 if(!items.length||!Number.isSafeInteger(wallet)||wallet<total)return {ok:false,state,wallet,reason:items.length?'Your wallet does not cover this basket.':'These clothes are already yours.'};
 const equipped=outfitWith(state.equipped,items);
 return {ok:true,items,total,wallet:wallet-total,state:{...state,owned:[...state.owned,...items.map(i=>i.id)],equipped,spent:state.spent+total,receipts:[...state.receipts,{items:items.map(i=>i.id),total,day}].slice(-30)}};
}
export function wearClothing(state,id){const item=CLOTHES.find(i=>i.id===id);if(!item||!state.owned.includes(id))return {ok:false,state};return {ok:true,state:{...state,equipped:outfitWith(state.equipped,[item])}};}
// Adds a gift once and puts it on, unless she is already wearing something in its place.
export function ownedGift(state,id){
 const item=CLOTHES.find(i=>i.id===id);if(!item?.gift||state.owned.includes(id))return state;
 return {...state,owned:[...state.owned,id],equipped:state.equipped[item.slot]===starters[item.slot]?{...state.equipped,[item.slot]:id}:state.equipped};
}
export function wardrobeAppearance(state){
 const item=slot=>CLOTHES.find(i=>i.id===state.equipped[slot]),dress=item('dress'),top=dress??item('top'),pants=item('bottom'),shoes=item('shoes'),hat=item('hat'),bag=item('backpack');
 const garment=dress??(pants.department==='skirt'?pants:null);
 return {garment,ribbon:hat.gift?hat.color:null,heel:shoes.heel??null,shirt:top.color??state.starter.shirt,topPattern:top.pattern||0,pants:garment?0x363041:pants.color,shoes:shoes.color??state.starter.shoes,hatColor:hat.color??0xe0b957,backpackColor:bag.color??0x657e92,wardrobe:{hat:hat.price>0,backpack:bag.price>0}};
}
