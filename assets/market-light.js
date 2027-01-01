// The light of the Maple Market room; see shop-light.js.
import {createShopLight} from './shop-light.js';
export const MARKET_LIGHT=createShopLight({id:'market',name:'Market',lamps:'market',
 grid:Object.freeze({lo:[-25,.1,-100],size:[14,4.1,20.1],cells:[56,17,80],lampMax:14,dayMax:6,lampFloor:3,dayFloor:3}),
 // Light inside the fridges.
 glows:Object.freeze([-94.2,-91.8,-89.4,-87].map(z=>Object.freeze([-12,2,z,.3]))),
 inside:()=>false,walls:{x:[-24.9,-11.1],back:-99.9,front:-80.02,sill:-79.7,top:4}});
