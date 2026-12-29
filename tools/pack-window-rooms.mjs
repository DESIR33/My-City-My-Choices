#!/usr/bin/env node
// Packs the pictures from tools/bake-window-rooms.py into KTX2 layers for assets/city/window-rooms/.
//   npm install --no-save sharp@0.35.5 ktx2-encoder@0.6.0
//   node tools/pack-window-rooms.mjs BAKE_FOLDER
// Shop layers fill 2048 x 512. Homes share a layer in pairs, in ROOM_KINDS order.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';
import {encodeToKTX2} from 'ktx2-encoder';
import {ROOM_LAYERS} from '../assets/room-windows.js';
const from=process.argv[2],out='assets/city/window-rooms',W=2048,H=512;if(!from){console.error('Name the folder of baked pictures.');process.exit(1);}
const imageDecoder=async b=>{const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data:new Uint8Array(data),width:info.width,height:info.height};};
// Colour spreads a little way into the empty part of a card, or edges pick up black.
function spread(data,w,h){
 let solid=new Uint8Array(w*h);for(let i=0;i<w*h;i++)solid[i]=data[i*4+3]>8?1:0;
 for(let pass=0;pass<24;pass++){const next=solid.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(solid[i])continue;let r=0,g=0,b=0,n=0;for(const [a,c] of [[-1,0],[1,0],[0,-1],[0,1]]){const p=x+a,q=y+c;if(p<0||q<0||p>=w||q>=h)continue;const j=q*w+p;if(solid[j]){r+=data[j*4];g+=data[j*4+1];b+=data[j*4+2];n++;}}if(n){data[i*4]=r/n;data[i*4+1]=g/n;data[i*4+2]=b/n;next[i]=1;}}solid=next;}
 return data;
}
await mkdir(out,{recursive:true});let total=0;
for(const [set,layers] of Object.entries(ROOM_LAYERS))for(const [i,parts] of layers.entries()){
 const each=W/parts.length,data=Buffer.alloc(W*H*4);
 for(const [k,name] of parts.entries()){const raw=spread(await sharp(await readFile(join(from,name+'.png'))).resize(each,H,{fit:'fill'}).ensureAlpha().raw().toBuffer(),each,H);for(let y=0;y<H;y++)raw.copy(data,(y*W+k*each)*4,y*each*4,(y+1)*each*4);}
 if(set==='backs')for(let p=3;p<data.length;p+=4)data[p]=255;
 const png=await sharp(data,{raw:{width:W,height:H,channels:4}}).png().toBuffer();
 const ktx=await encodeToKTX2(new Uint8Array(png),{imageDecoder,isUASTC:false,generateMipmap:true,isKTX2File:true,isPerceptual:true,isSetKTX2SRGBTransferFunc:true,isYFlip:false,qualityLevel:220,compressionLevel:2});
 await writeFile(join(out,`${set}-${i}.ktx2`),ktx);total+=ktx.length;console.log(set,i,parts.join(' + '),ktx.length);
}
console.log('Total',(total/1e6).toFixed(2),'MB');
