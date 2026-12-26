// Reserva o espaço da vitrine antes da consulta de preços e filtros.
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export const STABILITY_PREVIEW='feat/estabilidade-mobile-20261226';
export const STABILITY_RELEASE='release/wwsolar-pecas-v1';

const criticalCss = `
/* Espaços de carregamento seguem as medidas dos controles existentes. */
#catalogo .ww-load-placeholder:not(.ww-load-card){display:grid;gap:5px}
.ww-load-placeholder{pointer-events:none}
#catalogo .ww-load-choices{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 18px}
#catalogo .ww-load-brand{width:76px;height:42px;display:grid;place-items:center}
#catalogo .ww-load-brand::after,#catalogo .ww-load-structure::before{content:"";display:block;border-radius:5px;background:#e4eae4}
#catalogo .ww-load-brand::after{width:64px;height:23px}
#catalogo .ww-load-structure{width:65px;height:72px;display:grid;align-content:end;justify-items:center;gap:3px;padding-bottom:8px}
#catalogo .ww-load-structure::before{width:56px;height:36px}
#catalogo .ww-load-structure::after{content:"";width:45px;height:10px;background:#e4eae4;border-radius:3px}
#catalogo .ww-load-card{box-sizing:border-box;min-height:360px;border:1px solid #dce4dc;border-radius:16px;background:linear-gradient(#e4eae4,#e4eae4) 20px 25px / 72% 20px no-repeat,linear-gradient(#edf4e8,#edf4e8) 20px 62px / calc(100% - 40px) 72px no-repeat,linear-gradient(#e4eae4,#e4eae4) 20px 158px / 75% 16px no-repeat,linear-gradient(#e4eae4,#e4eae4) 20px 189px / 55% 16px no-repeat,linear-gradient(#eaf4e4,#eaf4e4) 20px 246px / calc(100% - 40px) 42px no-repeat,#fff}
@media(max-width:700px){
 #catalogo .ww-load-choices{gap:4px 12px}
 #catalogo .ww-load-brand{width:66px}
 #catalogo .ww-load-structure{width:58px;height:63px}
 #catalogo .ww-load-structure::before{height:30px}
}
`;
const repeat=(n,cls)=>Array.from({length:n},()=>'<span class="'+cls+'"></span>').join('');
function replaceOnce(html,from,to){
  if(html.split(from).length!==2)throw Error('Marcador de vitrine ausente ou duplicado: '+from);
  return html.replace(from,to);
}
export function stabilizeHtml(html){
  if(!html.includes('id="client-product-grid"')||!html.includes('id="client-app"'))throw Error('Vitrine ausente');
  html=replaceOnce(html,'<section id="client-app" hidden>','<section id="client-app">');
  html=html.replace('id="client-cart-top" class="client-cart-top" hidden','id="client-cart-top" class="client-cart-top"');
  html=html.replace('<html lang="pt-BR"','<html lang="pt-BR" data-ww-stable-shell="1"');
  html=replaceOnce(html,'</head>','<style id="ww-stable-shell-css">'+criticalCss+'</style></head>');
  const brands='<section id="client-brand-filters" class="catalog-brand-filters" aria-label="Filtrar kits por fabricante" hidden></section>';
  const structures='<section id="client-structure-filters" class="catalog-structure-filters" aria-label="Filtrar kits por estrutura" hidden></section>';
  html=replaceOnce(html,brands,'<section id="client-brand-filters" class="catalog-brand-filters" aria-label="Filtrar kits por fabricante"><div class="ww-load-placeholder" aria-hidden="true"><p class="catalog-brand-heading">Consulte por marca</p><span class="catalog-brand-caption">Inversores</span><div class="ww-load-choices">'+repeat(8,'ww-load-brand')+'</div><span class="catalog-brand-caption">Módulos</span><div class="ww-load-choices">'+repeat(5,'ww-load-brand')+'</div></div></section>');
  html=replaceOnce(html,structures,'<section id="client-structure-filters" class="catalog-structure-filters" aria-label="Filtrar kits por estrutura"><div class="ww-load-placeholder" aria-hidden="true"><p class="catalog-brand-heading">Filtrar por estrutura</p><div class="ww-load-choices">'+repeat(8,'ww-load-structure')+'</div></div></section>');
  const grid='<div class="kit-grid client-product-grid" id="client-product-grid"></div>';
  html=replaceOnce(html,grid,'<div class="kit-grid client-product-grid" id="client-product-grid" aria-busy="true">'+Array.from({length:60},()=>'<div class="ww-load-placeholder ww-load-card" aria-hidden="true"></div>').join('')+'</div>');
  return html;
}
export async function applyPublicStability(out,branch){
  if(![STABILITY_RELEASE,STABILITY_PREVIEW].includes(branch))return;
  for(const page of ['index','cliente','simular','artigos','economia-solar','projetos','consumo']){
    const file=join(out,page+'.html');
    await writeFile(file,stabilizeHtml(await readFile(file,'utf8')));
  }
}
