import {colours,jerseys,plate} from './roster.js';
// The studio, Free Ride and the race grid share the same paint and plate.
export const uniform=(bike,seat)=>({...bikes[bike],jersey:jerseys[seat],helmet:Number('0x'+colours[seat].slice(1)),number:plate(seat)});
export const validBike=id=>Number.isInteger(id)&&id>=0&&id<bikes.length;

// Indices are persisted in garages, room seats and Free Ride poses. Append only.
// Rise moves the complete rider triangle above the stock wheelbase (metres).
// Max and limit are seated gearing and absolute speed in m/s. The other
// coefficients are relative to the original Mint BMX, except response rates.
const standard={rise:0,limit:20,drag:1,brakes:1,slide:1,response:17,highGear:1,
 pump:1,damping:1,liftRate:8,liftAngle:.48,manual:.72,balance:1,cadence:1,spin:1};
export const bikes=[
 {name:'Mint BMX',hint:'All-round handling',bike:0x3ef7bd,jersey:0xe9532d,helmet:0xffce53,number:'07',drive:1,hop:1,agility:1,max:19,rise:0},
 {name:'Comet • sprint',hint:'Quick starts · wide turns',bike:0xff5431,jersey:0x3c86db,helmet:0xfff3db,number:'22',drive:1.15,hop:.93,agility:.88,max:19.75,rise:0},
 {name:'Grape • air',hint:'Extra airtime · tight turns',bike:0xb785ff,jersey:0x8145c4,helmet:0x6df1c4,number:'31',drive:.92,hop:1.17,agility:1.09,max:18.4,rise:0},
 {name:'Tall Bike',hint:'Double frame · high view · easy turns',bike:0xffac19,rim:0x177f96,jersey:0x11768e,helmet:0xffc23a,number:'88',
  drive:.84,hop:.81,agility:.79,max:17.8,rise:.88},
 {name:'Road Racer',style:'road',hint:'Top speed on long streets · slow off the line',bike:0xff3b50,rim:0x2c3545,jersey:0xd82248,helmet:0xfff4db,number:'54',
  drive:.79,highGear:1.58,hop:.72,agility:.84,max:21.8,limit:22.6,drag:.58,brakes:.92,slide:1.14,response:14,
  liftRate:5,liftAngle:.37,manual:.53,cadence:.84,spin:.90},
 {name:'Trail MTB',style:'trail',hint:'Stand through dips to build speed',bike:0x9ade34,rim:0x2a3944,jersey:0x569b37,helmet:0xcaff55,number:'27',
  drive:1.04,highGear:.94,hop:1.06,agility:1.02,max:18.7,drag:1.12,brakes:1.18,slide:.64,
  response:20,pump:1.68,damping:1.36,cadence:1.08},
 {name:'Beach Cruiser',style:'cruiser',hint:'Glide along the river with gentle steering',bike:0x41d6ca,rim:0xf9e5ae,jersey:0xff8052,helmet:0x40e6cf,number:'65',
  drive:.75,hop:.74,agility:.74,max:15.2,drag:.70,brakes:.85,slide:.80,response:8,
  liftRate:5.5,manual:.61,cadence:.93,spin:.84},
 {name:'Fat Bike',style:'fat',hint:'Brake hard and hold your line',bike:0xff7017,rim:0xff9226,jersey:0x284568,helmet:0xff761b,number:'46',
  drive:1.12,highGear:.65,hop:.86,agility:.9,max:16.1,drag:1.55,brakes:1.32,slide:.32,response:12,
  damping:1.5,liftRate:6,manual:.64,cadence:1.20,spin:.78},
 {name:'Wheelie Bike',style:'wheelie',hint:'Hold Wheelie to pop up and steer on one wheel',bike:0xe755be,rim:0xf9c549,jersey:0x692cc3,helmet:0xffc334,number:'77',
  drive:1.2,highGear:.76,hop:1.10,agility:1.14,max:17.3,drag:1.06,brakes:.98,slide:1.24,
  response:22,liftRate:17,liftAngle:.61,manual:.94,balance:1.32,cadence:1.11,spin:1.09}
].map(spec=>({...standard,...spec}));

// Race gearing keeps the field close enough to draft. Match each frame's
// strengths without making the Free Ride speed spread decide the race.
// Only the model index comes from a player. Both race engines use this table.
const raceHints={
 trail:'Strong brakes · smooth on stairs',
 wheelie:'Quick starts · sharp turns · higher hops',
 cruiser:'Easy steering · long coasts'
};
export const raceBikes=bikes.map(b=>{
 const scale=(key,amount)=>1+(b[key]-1)*amount;
 const tall=b.rise>0,cruiser=b.style==='cruiser';
 return {...b,hint:raceHints[b.style]??b.hint,
   max:19+(b.max-19)*.13,limit:20,
   drive:scale('drive',.48),highGear:scale('highGear',.34),
   agility:scale('agility',.42),response:17+(b.response-17)*.55,
   brakes:scale('brakes',.55),hop:scale('hop',.33),
   drag:cruiser?.76:scale('drag',.32),
   slide:tall?.78:scale('slide',.52)
 };
});
