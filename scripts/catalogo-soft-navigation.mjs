import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {join} from 'node:path';

export const SOFT_BRANCH='feat/nav-sem-recarga-dev-20261222';
export const OFFICIAL_BRANCH='release/wwsolar-pecas-v1';
export function viewFor(path,hash=''){
  const p=path.replace(/\/$/,'')||'/';
  if(p==='/')return hash==='#catalogo'?'kits':'home';
  return ({'/cliente':'home','/cliente.html':'home','/index.html':'home',
    '/simular':'simular','/artigos':'artigos','/economia-solar':'economia',
    '/projetos':'projetos','/consumo':'consumo'})[p]||null;
}
export function fragmentFor(html,view){
  const main=html.match(/<main\b[\s\S]*?<\/main>/i)?.[0];
  if(!main)throw Error('Conteúdo ausente em '+view);
  const styles=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]);
  const scripts=[...html.matchAll(/<script\b[^>]*src="([^"]+)"/gi)].map(m=>m[1]);
  const allowed=view==='artigos'?['economia-solar-tarifas.js','artigos-gd.js']:
    ['economia-solar-tarifas.js','economia-solar-core.js','economia-solar-ecr.js',
     'economia-solar-hora-certa.js','economia-solar-hora-ui.js','economia-solar.js'];
  const ordered=allowed.map(name=>{
    const src=scripts.find(s=>s.split('?')[0].replace(/^\.\//,'')===name);
    if(!src)throw Error('Script ausente em '+view+': '+name);
    return src;
  });
  return {main,styles,scripts:ordered,css:view==='artigos'?['/artigos-gd.css']:[]};
}
export function shellFor(home){
  let html=home.replace(/ style="display:none!important" inert hidden(?=>)/g,'');
  const sections=[[/<section class="hero">/,'home'],
    [/<section\b[^>]*\bid="catalogo"[^>]*>/,'catalogo'],
    [/<section\b[^>]*\bid="consumo"[^>]*>/,'consumo'],
    [/<section\b[^>]*\bid="projetos"[^>]*>/,'projetos'],
    [/<section\b[^>]*\bid="informacoes"[^>]*>/,'info']];
  for(const [pattern,name] of sections){
    if(!pattern.test(html))throw Error('Seção ausente: '+name);
    html=html.replace(pattern,tag=>tag.slice(0,-1)+' data-ww-section="'+name+'">');
  }
  const bootstrap='<script>document.documentElement.dataset.wwView=('+viewFor.toString()+')(location.pathname,location.hash)||"home";</script>';
  html=html.replace('</head>',bootstrap+'<link rel="stylesheet" href="/catalogo-soft-nav.css?v=3"></head>');
  html=html.replace('</main>','</main><div id="ww-extra-views"></div><p id="ww-view-error" role="alert" hidden>Não foi possível abrir esta página. <button type="button" id="ww-view-retry">Tentar novamente</button></p>');
  html=html.replace('</body>','<script src="/catalogo-soft-nav.js?v=1" defer></script></body>');
  return html;
}
export const softCss=`
html[data-ww-view="home"] [data-ww-section]:not([data-ww-section="home"]):not([data-ww-section="catalogo"]):not([data-ww-section="info"]),
html[data-ww-view="kits"] [data-ww-section]:not([data-ww-section="catalogo"]):not([data-ww-section="info"]),
html[data-ww-view="simular"] [data-ww-section]:not([data-ww-section="catalogo"]),
html[data-ww-view="projetos"] [data-ww-section]:not([data-ww-section="projetos"]),
html[data-ww-view="consumo"] [data-ww-section]:not([data-ww-section="consumo"]),
html[data-ww-view="artigos"] [data-ww-section],
html[data-ww-view="economia"] [data-ww-section],
#ww-extra-views > [hidden],#ww-view-error[hidden]{display:none!important}
/* As páginas de conteúdo ficam logo abaixo do cabeçalho em qualquer tela. */
html:is([data-ww-view="artigos"],[data-ww-view="economia"]) #client-main{
  min-height:0!important;padding:0!important
}
html:is([data-ww-view="artigos"],[data-ww-view="economia"]) #client-app{
  min-height:0!important
}
html:is([data-ww-view="artigos"],[data-ww-view="economia"]) #client-welcome{
  display:none!important
}
`;
export function preserveMetadata(shell,original){
  const head=original.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
  const metadata=[...head.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0])
    .filter(tag=>/\bname=["'](?:description|robots)["']/i.test(tag));
  const canonical=head.match(/<link\b[^>]*\brel=["']canonical["'][^>]*>/i)?.[0];
  const structured=[...head.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi)].map(m=>m[0]);
  let html=shell.replace(/<meta\b[^>]*>/gi,tag=>/\bname=["'](?:description|robots)["']/i.test(tag)?'':tag)
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi,'')
    .replace(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi,'');
  if(!metadata.some(tag=>/\bname=["']robots["']/i.test(tag)))metadata.push('<meta name="robots" content="index,follow">');
  return html.replace('</head>',[...metadata,canonical||'',...structured].join('')+'</head>');
}
export function withInitialView(shell,view,data){
  const styles=data.styles.map(css=>'<style data-ww-style="'+view+'">'+css+'</style>').join('');
  const links=data.css.map(src=>'<link rel="stylesheet" data-ww-style="'+view+'" href="'+src+'">').join('');
  return shell.replace('</head>',links+styles+'</head>')
    .replace('<div id="ww-extra-views"></div>','<div id="ww-extra-views"><div data-ww-extra="'+view+'">'+data.main+'</div></div>');
}
export async function applySoftNavigation(out,branch){
  if(![SOFT_BRANCH,OFFICIAL_BRANCH].includes(branch))return;
  const home=await readFile(join(out,'index.html'),'utf8');
  const pages={artigos:'artigos','economia-solar':'economia'};
  const fragments={};
  await mkdir(join(out,'ww-views'),{recursive:true});
  for(const [page,view] of Object.entries(pages)){
    const source=await readFile(join(out,page+'.html'),'utf8');
    fragments[view]=fragmentFor(source,view);
    await writeFile(join(out,'ww-views',view+'.json'),JSON.stringify(fragments[view]));
  }
  const shell=shellFor(home).replace('<html lang="pt-BR"','<html lang="pt-BR" data-ww-home-title="'+(home.match(/<title>([^<]*)<\/title>/)?.[1]||'WW Solar').replaceAll('"','&quot;')+'"');
  for(const page of ['index','cliente','simular','artigos','economia-solar','projetos','consumo']){
    const original=await readFile(join(out,page+'.html'),'utf8');
    const title=original.match(/<title>[\s\S]*?<\/title>/i)?.[0];
    let html=page==='index'?shell:preserveMetadata(shell,original);
    if(title)html=html.replace(/<title>[\s\S]*?<\/title>/i,title);
    if(pages[page])html=withInitialView(html,pages[page],fragments[pages[page]]);
    await writeFile(join(out,page+'.html'),html);
  }
  await writeFile(join(out,'catalogo-soft-nav.css'),softCss);
  await copyFile(new URL('../catalogo-soft-nav.js',import.meta.url),join(out,'catalogo-soft-nav.js'));
}
