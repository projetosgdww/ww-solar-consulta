'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8');
const app=fs.readFileSync('cliente-dev.js','utf8');
const brand=fs.readFileSync('cliente-brand-filters.js','utf8');
const logos=fs.readFileSync('cliente-brand-logos.js','utf8');
const css=fs.readFileSync('catalogo-filtros-unificados.css','utf8');
const priceCss=fs.readFileSync('catalogo-precos-mobile.css','utf8');
const start=html.indexOf('<section class="catalog-filter-workspace catalog-filter-compact"');
const end=html.indexOf('<div class="kit-grid client-product-grid"',start);
const block=html.slice(start,end);

test('painel compacto abre com geração e CTA e não oferece campo de busca visível',()=>{
  assert.ok(start>0&&end>start);
  const order=['id="client-finder"','id="client-target"','id="client-target-apply"','id="client-target-slider"','id="client-search"','id="catalog-price-dropdown"','id="client-price-track"','id="client-brand-filters"','id="client-result-count"'];
  let last=-1;for(const id of order){const i=block.indexOf(id);assert.ok(i>last,id);last=i;}
  assert.match(block,/<input type="search" id="client-search" hidden aria-hidden="true" tabindex="-1"/);
  assert.doesNotMatch(block,/Pesquisar kit por potência/);
  assert.doesNotMatch(block,/catalog-search-bar/);
  for(const id of ['client-target','client-target-slider','client-target-apply','client-target-clear','client-search','client-price-min','client-price-max','client-brand-filters','client-result-count']){
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
});
test('geração e botão ficam compactos no topo e se adaptam ao mobile',()=>{
  assert.match(css,/\.catalog-finder-head \{[\s\S]*?display:flex;align-items:center;justify-content:space-between/);
  assert.match(css,/\.catalog-filter-workspace \.client-finder \{[\s\S]*?gap:12px/);
  assert.match(css,/@media\(max-width:620px\)/);
  assert.match(css,/\.catalog-finder-head \{display:flex;flex-wrap:wrap/);
  assert.match(css,/#client-target-apply \{flex:1 0 auto/);
  assert.match(block,/id="client-finder-help"/);
});
test('preço é expansível e usa laranja nos dois controles, sem desmontar navegação mobile',()=>{
  assert.match(block,/<details id="catalog-price-dropdown"/);
  assert.match(block,/<summary class="catalog-price-toggle">/);
  assert.match(css,/\.catalog-price-dropdown \{/);
  assert.match(css,/\.catalog-price-dropdown \.catalog-price-filter \{[\s\S]*?position:absolute/);
  assert.match(css,/\.catalog-price-slider-active \{background:var\(--filter-accent\)/);
  assert.match(css,/#client-target-slider \{[\s\S]*?var\(--filter-accent\)/);
  assert.match(css,/--filter-accent:#FA4100/);
  assert.ok(!css.includes('#c21d20'));
  assert.ok(priceCss.includes('/* Navegação inferior apenas em celulares.'));
  assert.match(app,/priceBoundsMin=Number\.isFinite\(lowest\)/);
  assert.match(app,/priceBoundsMax=Number\.isFinite\(highest\)/);
  assert.match(app,/activePrice\.hidden=priceMin===null&&priceMax===null/);
});
test('abas Todos Inversores Módulos mostram as logomarcas reais, não rótulos em texto',()=>{
  assert.match(brand,/activeTab='all'/);
  assert.match(brand,/tab\.textContent=group==='all'\?'Todos':group==='inverter'\?'Inversores':'Módulos'/);
  assert.match(brand,/group==='all'\|\|row\.dataset\.brandPanel===group/);
  assert.match(brand,/img\.src=window\.WWSOLAR_BRAND_LOGOS\[id\]/);
  assert.match(brand,/tab\.setAttribute\('role','tab'\)/);
  assert.match(brand,/button\.setAttribute\('aria-pressed',String\(active\)\)/);
  assert.match(css,/\.catalog-brand-button\[aria-pressed="true"\]/);
  assert.match(css,/border-color:var\(--filter-accent\)/);
  for(const id of ['auxsol','deye','goodwe','solis','solplanet','sungrow','saj','tsuness','ronma','solar-n-plus','tcl','tsun','renepv']){
    assert.ok(logos.includes('"'+id+'":"data:image/webp;base64,'),'logo ausente: '+id);
  }
});
test('resultado e filtro alternativo preservam as regras técnicas e kits SAJ não cotáveis',()=>{
  assert.match(app,/includeHomologationCandidates:true,includeSoollarCandidates:true/);
  assert.match(app,/if\(isSoollarDraft\(p\)\)top\.append/);
  assert.match(app,/quotableProduct\(p\)\)detailPanel\.append\(addButton\)/);
  assert.match(app,/if\(priceRangeSelected\)filtered\.sort\(compareKitPrices\)/);
  assert.match(app,/const filterDetails=\(S\.target!==null/);
  assert.match(app,/filterNote\.hidden=!filterDetails/);
  const data=JSON.parse(fs.readFileSync('dados/soollar-cc-dev.json','utf8'));
  assert.equal(data.items.filter(p=>String(p.payload?.inversor).startsWith('SAJ |')).length,13);
});
test('limpar filtros funciona com geração, preço e marcas sem buscar texto',()=>{
  const clear=app.slice(app.indexOf('  function clearAllCatalogFilters(){'),app.indexOf('  function renderProducts(){'));
  assert.match(clear,/S\.target=null;S\.query='';S\.page=0/);
  assert.match(clear,/priceMin=null;priceMax=null/);
  assert.match(clear,/window\.WWSolarBrandFilters\?\.clearAll\?\.\(false\)/);
  assert.match(clear,/syncTargetRange\(\)/);
  assert.match(clear,/renderProducts\(\)/);
  assert.match(app,/\$\('client-target-clear'\)\?\.addEventListener\('click',clearAllCatalogFilters\)/);
});
