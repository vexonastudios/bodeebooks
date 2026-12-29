/* eslint-disable @typescript-eslint/no-require-imports -- Node fixture. */
const path=require('node:path');
module.exports=function frame(site,recipe){
const web=(p)=>require(path.join(site,'app/guard/dashboard',p));
const css=web('workspace/styles.json');
const bundled=new Set(css.styles.map(p=>p.split('?')[0]));
const links=css.styles.map(p=>'<link rel="stylesheet" href="/guard-admin/'+p+'"'+(p==='parent-mobile.css'?' media="'+css.mobile+'"':'')+'>').join('');
const workspace=Object.entries(web('generated/media.json')).reduce((html,[id,panel])=>html.replace(new RegExp('<section class="tab-content" id="tab-'+id+'"[\\s\\S]*?<\\/section>'),()=>panel),web('generated/workspace.json').html)
  .replace(/<link [^>]*href="\/guard-admin\/([^"?]+\.css)[^"]*"[^>]*>/g,(tag,name)=>bundled.has(name)?'':tag)
  .replace('</head>',()=>links+'<script src="/guard-admin/media-defaults.js"></script></head>');
const framePage='<!doctype html><html lang="en"><head><meta charset="utf-8"><style>'+
'*{box-sizing:border-box}body{margin:0;color:#f3f7ff;background:radial-gradient(ellipse at 0% 0%,#153357,transparent 57%),radial-gradient(ellipse at 110% 70%,#302457,transparent 68%),#0c1226;font-family:"Segoe UI",sans-serif;width:450px;height:800px;overflow:hidden}'+
'header{position:absolute;top:20px;left:26px;right:26px;display:flex;align-items:center;justify-content:space-between;font-weight:700;letter-spacing:1.6px;font-size:12px;color:#90f8db}header b{color:#c3d0ef;font-weight:600;font-size:12px;letter-spacing:.3px}'+
'#text{position:absolute;left:25px;top:44px;line-height:1.14;letter-spacing:-.7px;font-weight:700;font-size:25px;width:405px}strong{color:#87f5d0;font-weight:700}'+
'#steps{position:absolute;left:25px;top:118px;display:flex;width:400px;gap:5px;height:3px}#steps i{flex:1;background:#3f506e;border-radius:4px;overflow:hidden}#steps u{display:block;width:100%;height:100%;background:#78eecb;transform-origin:0 50%;transform:scaleX(0)}'+
'.screen{position:absolute;top:134px;left:25px;width:400px;height:648px;overflow:hidden;border-radius:19px;box-shadow:0 0 0 1px #7182af88,0 8px 24px #03092069}iframe{display:block;width:400px;height:648px;border:0}'+
'#target{position:absolute;pointer-events:none;display:none;border:2.5px solid #86ffe0;border-radius:13px;box-shadow:0 0 0 2px #06152188,0 0 13px #23eeb866,0 0 0 1100px #04092060}'+
'#tap,#ring{width:20px;height:20px;position:absolute;pointer-events:none;display:none;background:white;box-shadow:0 0 0 3px #03102477;border-radius:100%}#ring{background:transparent;box-shadow:none;border:1.3px solid #82ffe4}'+
'</style></head><body><header><span id="label">GUIDE</span><b>Demo family</b></header><div id="text"></div><div id="steps">'+
'<i><u></u></i>'.repeat(recipe.steps.length+1)+'</div><div class="screen"><iframe src="/" title="Parent dashboard"></iframe><div id="target"></div><div id="ring"></div><div id="tap"></div></div></body></html>';
return {workspace,framePage};
};
