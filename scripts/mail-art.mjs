// Rebuild the decorative artwork for email clients that cannot display SVG.
import sharp from "sharp";
import fs from "node:fs";
const target = "public/mail";
fs.mkdirSync(target,{recursive:true});
function png(name,svg,width) {
  return sharp(Buffer.from(svg),{density:288}).resize({width})
    .png({palette:true, colours:128, effort:9}).toFile(target+"/"+name+".png");
}
function pine(x,y,h,c) {
  return `<path transform="translate(${x},${y}) scale(${h/100})" fill="${c}"
    d="M-2 1v-13l-25 3 15-20-12 2 15-21-10 2 13-20-7 2 13-36 12 35-7-1 14 21-10-3 14 21-11-2 15 20-25-3V1z"/>`;
}
function ridge(n,base,scale,fill) {
  return Array.from({length:n},(_,i)=>{
    const x=i*280/n;
    const y=base-0.0006*(x-62)**2-.0000011*x**3-3*Math.cos(i*.88);
    return pine(x+Math.sin(i*3)*3,y,scale*(.61+.35*Math.sin(i*7.85+i*.81)),fill);
  }).join("");
}
const forest=`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="112" viewBox="0 0 280 112">
<defs>
  <linearGradient id="mist" x2="0" y2="1"><stop stop-color="#11443c"/><stop offset=".72" stop-color="#85c39e"/><stop offset="1" stop-color="#c4dfb0"/></linearGradient>
  <linearGradient id="edge"><stop stop-color="#113e36"/><stop offset="1" stop-color="#113e36" stop-opacity="0"/></linearGradient>
  <radialGradient id="light"><stop stop-color="#f8da87" stop-opacity=".9"/><stop offset="1" stop-color="#f8da87" stop-opacity="0"/></radialGradient>
</defs>
<path fill="url(#mist)" d="M0 0h280v112H0z"/>
<ellipse cx="186" cy="65" rx="115" ry="63" fill="url(#light)"/>
<circle cx="182" cy="56" r="24" fill="#ffebac"/>
<path d="M40 61L59 52 79 57 92 49 103 54 132 40 142 45 150 46 174 60 190 56 201 60 230 43 258 48 280 42V112H40Z" fill="#5a987e"/>
<path d="M43 61Q70 58 94 66T144 69Q166 62 191 65T232 61L280 55V112H43Z" fill="#80b99a"/>
<path d="M0 68Q35 52 67 57T120 66L147 73 181 78 280 87V112H0Z" fill="#347864"/>
<path d="M0 88Q75 75 124 80T210 71Q239 63 280 47V112H0Z" fill="#286451"/>
${ridge(66,103,24,"#235a4b")}
<path d="M0 100L80 90Q111 94 149 93T280 66V112H0Z" fill="#235a4b"/>
${pine(241,106,79,"#1b5345")}${pine(220,104,62,"#1b5345")}${pine(103,112,46,"#1b5345")}
${ridge(35,118,34,"#113e36")}
<path d="M0 93Q82 80 143 102L170 108Q250 93 280 75V112H0Z" fill="#113e36"/>
${pine(252,100,92,"#113e36")}${pine(274,98,78,"#113e36")}${pine(231,105,49,"#113e36")}${pine(86,103,54,"#113e36")}${pine(116,107,37,"#113e36")}
<path d="M0 0H118V112H0Z" fill="url(#edge)"/>
<path d="M0 0H82V112H0Z" fill="url(#edge)"/>
<path d="M129 24q5 -1 8 3 3 -6 9-6m-39 13q4 -1 7 2 1-3 5-4m31 -17q3 0 5 2 2-3 5-3" fill="none" stroke="#f4f8da" stroke-linecap="round" stroke-width="1.6"/>
</svg>`;
const calendar=`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="#216750" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
<rect x="3" y="6" width="26" height="23" rx="4"/><path d="M10 3v6m12-6v6M3 13h26m-18 8 3.5 3.5 7-7"/></svg>`;
Promise.all([png("hills",forest,560),png("calendar",calendar,64),
  png("books",fs.readFileSync("app/icon.svg","utf8"),96)]).catch(e=>{console.error(e);process.exitCode=1;});
