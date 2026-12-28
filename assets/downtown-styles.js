// What each downtown building looks like while New look is on, keyed by its position.
// wall: [surface, colour]; extras switch on the pieces described in maple-block.js.
const S=(wall,trim,front,awning,sign,extras={})=>({wall,trim,front,awning,sign,...extras});
export const BLOCK_STYLES=Object.freeze({
 // Facing 205 Maple Street
 '-102,30':S(['brick',0x94695a],0xb9ae99,0x26382f,[0x2f5a48,0xd9d2bf],'LINDEN BOOKS',{tank:true}),
 '-78,30':S(['brick',0xb09a7a],0xc9bfa9,0x2b2f36,[0x7c2f2a,0xddd3bd],'GREENLEAF MARKET',{pilasters:true}),
 '-42,30':S(['brick',0x7e5c50],0xa79c89,0x3a2a22,[0x8a6a2c,0xdcd2b8],'WILLOW FLOWERS',{keystones:true}),
 '-18,30':S(['stucco',0xc2b8a3],0xd4ccba,0x23404a,[0x2d4f6b,0xd8d3c4],'HEARTH & HOME',{escape:1}),
 // East of Main
 '18,30':S(['brick',0x8d5f4c],0xb5a994,0x2c3a33,[0x3d5c4a,0xd8d0ba],'NORTH STAR TOYS',{oriels:[1]}),
 '78,30':S(['brick',0xa88d6d],0xcabfa8,0x33291f,[0x6f4a28,0xddd2b6],'ROWAN HARDWARE',{pilasters:true,escape:-1}),
 '102,30':S(['brick',0x75564c],0xab9f8c,0x1f3440,[0x34536b,0xd6d1c2],'COPPER KETTLE',{tank:true,keystones:true}),
 '78,-38':S(['stucco',0xb9b4a8],0xd2ccbe,0x37423c,[0x4d5f50,0xd9d3c1],'STUDIO ELM',{oriels:[0,3]}),
 '102,-38':S(['brick',0x9a6d58],0xbdb29d,0x292d33,[0x7a3b30,0xdbd0ba],'HARBOR MUSIC',{pilasters:true,escape:1}),
 // South row
 '-42,90':S(['brick',0x82685a],0xb3a895,0x24382f,[0x355846,0xd9d2be],'PINE & NEEDLE',{keystones:true,escape:-1}),
 '-18,90':S(['stone',0xa9a08f],0xc7beab,0x2f2a26,[0x5b4630,0xd8cfb8],'LANTERN ART',{pilasters:true,tank:true}),
 '18,90':S(['brick',0x96543f],0xbcae97,0x2a3038,[0x7c2f2a,0xe0d6c0],'MAPLE DINER',{keystones:true}),
 '42,90':S(['brick',0xa3947f],0xc4bba8,0x213c44,[0x2d5560,0xd7d3c5],'BLUEBIRD TRAVEL',{oriels:[1,2]}),
 '76,102':S(['brick',0x8f7a62],0xbfb49e,0x2e2822,[0x6a4a2c,0xd9ceb5],'CEDAR HOUSE',{belts:true,tank:true}),
 '104,102':S(['stone',0x9da09c],0xbfc0b8,0x222b30,[0x3b4b55,0xd2d1c8],'MERIDIAN',{belts:true,pilasters:true}),
 '90,145':S(['brick',0x7c685c],0xb7ad9b,0x27352f,[0x41594a,0xd6cfbc],'THE ALDER',{belts:true,keystones:true,tank:true}),
 '-90,90':S(['brick',0xc4b49a],0xcfc6b2,0x2a3a40,[0x2c4c55,0xd3cfc2],'MAPLE MOTORS',{garage:true,pilasters:true}),
 '-145,90':S(['brick',0x98755c],0xbfb39c,0x2d3129,[0x55603c,0xd9d2ba],'ORCHARD OFFICES',{pilasters:true}),
 '143,90':S(['stucco',0xc0b49c],0xd8cfbb,0x2f4a45,[0x3e6a60,0xdfd8c6],'MAPLE HOMES',{keystones:true}),
 // North row
 '-18,-90':S(['brick',0x86594a],0xb4a793,0x26323a,[0x33506a,0xd8d3c4],'QUILL PAPER CO',{oriels:[0],escape:1}),
 '18,-90':S(['stucco',0xb7aa92],0xcfc6b2,0x3a2b24,[0x86592c,0xddd2b8],'GOLDEN CRUST',{pilasters:true}),
 '42,-90':S(['brick',0x7a6b60],0xafa594,0x233a30,[0x2f5a48,0xd6cfbd],'FERN & FIELD',{tank:true,escape:-1}),
 '78,-90':S(['brick',0x9c6a52],0xbeb29c,0x2b2f36,[0x6c3230,0xdcd1bb],'TINKER REPAIRS',{keystones:true}),
 '102,-90':S(['brick',0xab9878],0xccc2ac,0x2a2622,[0x5e4c2f,0xdbd1b8],'ATLAS OUTDOORS',{oriels:[1,2],escape:-1}),
});
export const isMapleBlock=(x,z)=>Object.hasOwn(BLOCK_STYLES,x+','+z);
// Buildings are merged by city block, so blocks out of view or shadow range cost nothing.
export const blockChunk=b=>Math.floor((b.x+120)/120)+','+Math.floor((b.z+120)/120);
