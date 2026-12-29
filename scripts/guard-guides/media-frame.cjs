/* eslint-disable @typescript-eslint/no-require-imports -- Local recording workspace. */
'use strict';
const path = require('node:path');
const fs = require('node:fs');

module.exports = function prepare(site,html) {
  const dash = path.join(site,'app/guard/dashboard');
  const sections = require(path.join(dash,'generated/media.json'));
  const route = fs.readFileSync(path.join(dash,'workspace/route.ts'),'utf8');
  // Keep the production media panels inert until the first visit so the actual
  // dashboard loads its shared media controls and mobile Add media layout.
  for (const panel of Object.values(sections)) {
    if (!html.includes(panel)) throw Error('Review media form markup');
    html = html.replace(panel,()=>panel.replace(/^<section[^>]*>/,tag=>tag+'<template data-dashboard-panel>')
      .replace(/<\/section>\s*$/,'</template></section>'));
  }
  // Render the hosted game cards from the route's static data. No playable links.
  const template = route.match(/<template id="family-browser-games">[\s\S]*?<\/template>/)?.[0];
  const entries = template?.match(/\["[^"\r\n]+", "[^\r\n]+\]/g)?.map(row=>JSON.parse(row));
  if (!entries?.length) throw Error('Review family game cards');
  const cards = entries.map(([key,,image,name,detail])=>
    '<article data-game-key="'+key+'"><a href="#"><img src="/guard-admin/family-games/v1/'+image+'" alt="" width="320" height="144">'+
    '<span><strong>'+name+'</strong><small>'+detail+'</small></span><i data-lucide="chevron-right"></i></a></article>').join('');
  const games = template.replace(/\$\{\[[\s\S]*?\.join\(""\)\}/,()=>cards);
  return html.replace(/<section class="tab-content" id="tab-family-games"[\s\S]*?<\/section>/,
    ()=>'<section class="tab-content" id="tab-family-games" aria-label="Family Games">'+games+'<div id="cloud-family-games"></div></section>');
};
