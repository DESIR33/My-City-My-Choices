// The light of the Maple Bakery room; see shop-light.js.
import {createShopLight} from './shop-light.js';
export const BAKERY_LIGHT=createShopLight({id:'bakery',name:'Bakery',lamps:'bakery',
 grid:Object.freeze({lo:[-49,.1,-100],size:[14,4.1,20.1],cells:[56,17,80],lampMax:14,dayMax:6,lampFloor:3,dayFloor:3}),
 // The two display cases.
 glows:Object.freeze([[-40.3,1.82,-96.9,.14],[-39.2,1.82,-96.9,.14],[-37.05,1.82,-96.9,.12]]),
 inside:f=>f.z<-80,walls:{x:[-48.9,-35.1],back:-99.9,front:-80.02,sill:-79.7,top:4}});
