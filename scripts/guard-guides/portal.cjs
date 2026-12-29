/* eslint-disable @typescript-eslint/no-require-imports -- Render the real setup controls with local test responses. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {buildSync} = require('esbuild');

// Account links normally take over the top window. Inside the recorder only,
// keep them inside the synthetic phone viewport. No Clerk or server actions.
module.exports = function portal(site, action) {
  const read = file => fs.readFileSync(path.join(site,'app/guard',file),'utf8');
  const component = file => read(file).replace(/^import .*$/gm,'').replace('export default function','function');
  const download = action === 'download';
  const panel = download
    ? read('account/page.tsx').match(/<p className=\{styles.channelExplanation\}>Family setup:.*?<\/p>/)?.[0]
    : read('activate/page.tsx').match(/<div className=\{styles.portalPage\}>[\s\S]*?<\/section>\s*<\/div>\s*<\/div>/)?.[0];
  if (!panel) throw Error('Review computer setup markup');
  const message = read('actions.ts').match(/message: "(Child computer approved\.[^"]+)"/)?.[1];
  if (!message) throw Error('Review approval confirmation');
  const code = `
    import React, {useState,useEffect,useActionState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {ChevronDown,Laptop,LoaderCircle,KeyRound,ShieldCheck,MonitorDown,ArrowLeft,CheckCircle2,Link2} from 'lucide-react';
    import {requestInstallerCode} from './public/guard-admin/cloud-installer-code.js';
    const styles = new Proxy({}, {get:(_,name)=>name}), accountStyles=styles;
    const Link='a', fromSetup=false, initialCode='';
    async function approveComputer(_state,data){
      const result=await fetch('/demo-approval',{method:'POST',body:data.get('userCode')});
      if(!result.ok)throw Error('Fixture rejected approval');
      return {...await result.json(),message:${JSON.stringify(message)}};
    }
    ${download ? component('account/InstallerShareLink.tsx')+component('account/ChildSetup.tsx') : component('activate/ActivationForm.tsx')}
    createRoot(document.querySelector('main')).render(
      ${download ? '<div className="portalPage"><div className="container"><ChildSetup initiallyCollapsed={false}>'+panel+'<InstallerShareLink/></ChildSetup></div></div>' : panel}
    );
  `;
  const bundle=buildSync({stdin:{loader:'tsx',contents:code,resolveDir:site},write:false,bundle:true,
    define:{'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text;
  const css=fs.readFileSync(path.join(site,'app/globals.css'),'utf8')+read('portal.module.css')+
    (download?read('account/account.module.css'):'')+
    ':root{--font-sans:"Segoe UI",sans-serif;--font-serif:Georgia,serif}';
  return {bundle,html:'<!doctype html><html lang="en"><head><meta charset="utf-8"><style>'+css+'</style></head><body><main></main><script src="/demo-portal.js"></script></body></html>'};
};
