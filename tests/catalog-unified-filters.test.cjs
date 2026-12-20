'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('cliente-dev.html','utf8');
const app=fs.readFileSync('cliente-dev.js','utf8');
const brand=fs.readFileSync('cliente-brand-filters.js','utf8');
const css=fs.readFileSync('catalogo-filtros-unificados.css','utf8');
const originalPriceCss=fs.readFileSync('catalogo-precos-mobile.css','utf8');

test('um painel reúne busca, geração, preço, marcas e ação nessa ordem',()=>{
  const block=html.slice(html.indexOf('<section class="catalog-filter-workspace"'),html.indexOf('<div class="result-count"',html.indexOf('<section class="catalog-filter-workspace"')));
  const steps=['id="client-search"','id="client-target"','id="client-price-track"','id="client-brand-filters"','id="client-target-apply"'];
  let last=-1;
  for(const step of steps){const pos=block.indexOf(step);assert.ok(pos>last,step);last=pos;}
  assert.match(block,/id="catalog-brand-details"/);
  assert.match(block,/Pesquisar kit por potência, fabricante ou modelo/);
  for(const id of ['client-search','client-target','client-target-slider','client-price-min','client-price-max','client-brand-filters','client-target-apply','client-target-clear']) {
    assert.equal((block.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
});
test('desktop organiza filtros 50/50 e mobile empilha e amplia CTA',()=>{
  assert.match(css,/\.catalog-filter-grid \{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css,/@media\(max-width:760px\)/);
  assert.match(css,/\.catalog-filter-grid \{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css,/\.catalog-filter-actions \.button \{width:100%;max-width:none/);
});
test('sliders usam laranja da WW Solar e mantêm valores dinâmicos',()=>{
  assert.match(css,/--filter-accent:#FA4100/);
  assert.match(css,/\.catalog-price-slider-active \{background:var\(--filter-accent\)/);
  assert.match(css,/#client-target-slider \{[\s\S]*?var\(--filter-accent\)/);
  assert.match(app,/priceBoundsMin=Number\.isFinite\(lowest\)/);
  assert.match(app,/priceBoundsMax=Number\.isFinite\(highest\)/);
  assert.match(html,/id="client-price-min-label"/);
  assert.match(html,/id="client-target-max"/);
  assert.ok(!css.includes('#c21d20'),'nenhuma regra vermelha no novo tema');
  assert.ok(originalPriceCss.includes('/* Navegação inferior apenas em celulares.'),'navegação mobile preexistente preservada');
});
test('marcas viraram abas acessíveis e pills com seleção laranja',()=>{
  assert.match(brand,/catalog-brand-tabs/);
  assert.match(brand,/setAttribute\('role','tablist'\)/);
  assert.match(brand,/setAttribute\('role','tab'\)/);
  assert.match(brand,/setAttribute\('aria-selected',String\(active\)\)/);
  assert.match(brand,/setAttribute\('aria-pressed',String\(active\)\)/);
  assert.match(css,/\.catalog-brand-button\[aria-pressed="true"\] \{/);
  assert.match(css,/border:2px solid var\(--filter-accent\)/);
  assert.match(css,/\.catalog-brand-button::after,[\s\S]*?content:none!important/);
});
test('filtros combinados e kits SAJ em revisão continuam disponíveis só para consulta',()=>{
  assert.match(app,/includeHomologationCandidates:true,includeSoollarCandidates:true/);
  assert.match(app,/if\(isSoollarDraft\(p\)\)top\.append/);
  assert.match(app,/if\(\(S\.user\|\|GUEST_QUOTE_MODE\)&&quotableProduct\(p\)\)/);
  assert.match(app,/const withinPriceAndSearch=kits/);
  assert.match(app,/window\.WWSolarBrandFilters\.matches\(p\)/);
  assert.match(app,/if\(priceRangeSelected\)filtered\.sort\(compareKitPrices\)/);
  const body=JSON.parse(fs.readFileSync('dados/soollar-cc-dev.json','utf8'));
  assert.equal(body.items.filter(x=>String(x.payload?.inversor).startsWith('SAJ |')).length,13);
});
test('Limpar filtros funciona para busca, preço, geração e marcas sem resetar o catálogo',()=>{
  const clear=app.slice(app.indexOf('  function clearAllCatalogFilters(){'),app.indexOf('  function renderProducts(){'));
  assert.match(clear,/S\.target=null;S\.query='';S\.page=0/);
  assert.match(clear,/priceMin=null;priceMax=null/);
  assert.match(clear,/window\.WWSolarBrandFilters\?\.clearAll\?\.\(false\)/);
  assert.match(clear,/syncTargetRange\(\)/);
  assert.match(clear,/renderProducts\(\)/);
  assert.match(app,/\$\('client-target-clear'\)\?\.addEventListener\('click',clearAllCatalogFilters\)/);
  assert.match(app,/Boolean\(window\.WWSolarBrandFilters\?\.hasSelection\?\.\(\)\)/);
  assert.match(app,/syncFilterActionsState\(\)/);
});
test('CTA busca todos os campos e contador avisa quantos kits aparecem',()=>{
  assert.match(app,/Mostrando '\+number\(products\.length\)\+' de '\+number\(filtered\.length\)/);
  assert.match(app,/client-target-apply'\)\.addEventListener\('click'/);
  assert.match(app,/client-search'\)\.addEventListener\('keydown'/);
  assert.match(app,/document\.getElementById\('client-product-grid'\)\?\.scrollIntoView/);
  assert.match(html,/id="client-result-count" aria-live="polite"/);
});
