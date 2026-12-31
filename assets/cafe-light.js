// The light of the Maple Cafe room; see shop-light.js.
import {createShopLight} from './shop-light.js';
export const CAFE_LIGHT=createShopLight({id:'cafe',name:'Cafe',lamps:'cafe',
 grid:Object.freeze({lo:[-41,.1,-41],size:[22,4.2,14.1],cells:[88,17,56],lampMax:14,dayMax:6,lampFloor:3,dayFloor:3}),
 // Small lamps besides the pendants and the track: floor lamp, bulbs along the window, display case.
 glows:Object.freeze([[-38.37,1.8,-38.3,.55],[-38,3.5,-27.42,.16],[-34,3.5,-27.42,.16],[-26,3.5,-27.42,.16],[-22,3.5,-27.42,.16],[-23.9,1.83,-38.6,.14],[-23,1.83,-38.6,.14]]),
 inside:f=>f.z<-27&&f.z>-41,walls:{x:[-40.9,-19.1],back:-40.9,front:-27.02,sill:-26.7,top:4.12}});
