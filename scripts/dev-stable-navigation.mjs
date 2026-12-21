// Navegação compartilhada na prévia aprovada e na release oficial.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function applyStableNavigation(out,branch){
 if(!['feat/nav-estavel-dev-20261219','feat/performance-mobile-dev-20261219','feat/logo-rodape-dev-20261219','release/wwsolar-pecas-v1'].includes(branch))return;
 const home=await readFile(join(out,'index.html'),'utf8');
 const source=home.match(/<header class="header">[\s\S]*?<\/header>/)?.[0];
 if(!source)throw Error('Cabeçalho do catálogo ausente');
 const brand=source.match(/<a class="brand"[\s\S]*?<\/a>/)[0];
 const toggle=source.match(/<button id="client-mobile-nav-trigger"[\s\S]*?<\/button>/)[0].replace(' hidden>','>');
 const routes=[['/simular','Simular'],['/artigos','Artigos'],['/#catalogo','Ver kits'],['/economia-solar','Economia Solar'],['/projetos','Projetos'],['/consumo','Consumo']];
 const pages=['index','cliente','simular','projetos','consumo','economia-solar','artigos','tarifa-hora-certa'];
 for(const page of pages){
  const file=join(out,page+'.html');
  let html=await readFile(file,'utf8');
  const path=page==='index'||page==='cliente'?'/':'/'+page;
  const nav='<nav class="nav audit-nav" id="client-nav" aria-label="Navegação do catálogo">'+routes.map(([url,label])=>
   '<a href="'+url+'"'+({Simular:' id="client-nav-simulate"','Ver kits':' id="client-kits-link"',Projetos:' id="client-projects-link"',Consumo:' id="client-consumo-link"'}[label]||'')+((url==='/#catalogo'?path==='/':url===path)?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
  let tools;
  if(['index','cliente','simular','projetos','consumo'].includes(page)){
   tools=source.slice(source.indexOf('<div class="client-header-actions">'),source.lastIndexOf('</div></header>'));
   if(!tools.startsWith('<div class="client-header-actions">'))throw Error('Controles do catálogo ausentes');
  }else{
   tools='<div id="client-cart-top" class="client-cart-top"><a href="/#client-cart-trigger" class="client-cart-trigger" aria-label="Ir ao carrinho no catálogo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3h2l2.5 12.5h11L21 7H6M10 21h.01M18 21h.01"/></svg><span class="client-cart-top-info"><span class="client-cart-top-name">Carrinho</span><strong>Abrir</strong></span></a></div>';
  }
  const header='<header class="header ww-stable-header"><div class="shell header-inner">'+brand.replace('href="./index.html"','href="/"')+toggle+nav+'<div class="ww-header-tools">'+tools+'</div></div></header>';
  if(!/<header[\s>][\s\S]*?<\/header>/.test(html))throw Error('Cabeçalho ausente em '+page);
  html=html.replace(/<header[\s>][\s\S]*?<\/header>/,header)
   .replace('<html lang="pt-BR">','<html lang="pt-BR" data-ww-stable-navigation="1">')
   .replace('</head>','<link rel="stylesheet" href="/ww-stable-navigation.css?v=20261221-menu2"></head>');
  if(['feat/nav-estavel-dev-20261219','feat/performance-mobile-dev-20261219','feat/logo-rodape-dev-20261219'].includes(branch)&&['index','cliente','simular','projetos','consumo'].includes(page)){
   html=html.replace(/(<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+") defer>/,
    `$1 async onload="window.dispatchEvent(new Event('ww-supabase-ready'))">`);
   html=html.replace('<section id="client-app" hidden>','<section id="client-app">')
    .replace('id="client-cart-top" class="client-cart-top" hidden','id="client-cart-top" class="client-cart-top"')
    .replace('id="client-preview-disclaimer" hidden','id="client-preview-disclaimer"')
    .replace('Preços sujeitos à confirmação.','Preços sujeitos à confirmação.');
  }
  if(['artigos','tarifa-hora-certa'].includes(page)){
   html=html.replace('</body>','<script src="/public-header-nav.js" defer></script></body>');
  }
  if(!html.includes('/catalogo-precos-mobile.css')){
   html=html.replace('</head>','<link rel="stylesheet" href="/catalogo-precos-mobile.css?v=20261220-1"></head>');
  }
  if(!html.includes('/catalogo-mobile-nav.js')){
   html=html.replace('</body>','<script src="/catalogo-mobile-nav.js?v=20261220-1" defer></script></body>');
  }
  await writeFile(file,html);
 }
 await writeFile(join(out,'ww-stable-navigation.css'),await readFile(new URL('../ww-stable-navigation.css',import.meta.url),'utf8'));
}
