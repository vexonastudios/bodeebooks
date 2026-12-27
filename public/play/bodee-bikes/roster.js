// Keep a normal solo grid at four. Network rooms grow when a fifth
// rider joins. Seat numbers stay stable across trips back to the lobby.
export const maxRiders=12;
export const hasSpace=slots=>slots.length<maxRiders||slots.includes(null);
export const colours=['#ffb13c','#7ee8ff','#e3a2ff','#bbf665','#ff88ac','#fff176',
 '#57f5dd','#c7b7ff','#ff9f80','#b1d5ff','#efefef','#c8d38c'];
export const jerseys=[0xeb5327,0x2072ce,0xa039ad,0x149277,0xda265f,0xefaa10,
 0x00b6b0,0x6750d9,0xb93f24,0x667fc2,0xdee8e8,0x91a936];
export const plate=i=>String(i+1).padStart(2,'0');
export function parkLane(i){
 // Jam riders may overlap. Keep all twelve inside the rails at equal distance.
 return [0,1.5,-1.5,2.9,-2.9,.75,-.75,2.2,-2.2,.375,-.375,1.875][i];
}
