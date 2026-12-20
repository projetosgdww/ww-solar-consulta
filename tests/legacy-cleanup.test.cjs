'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const mobile=fs.readFileSync('catalogo-mobile-bottom-nav.css','utf8');
const builder=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');

test('o menu inferior continua separado e publicado sem o CSS do slider descontinuado',()=>{
 assert.ok(fs.existsSync('catalogo-mobile-bottom-nav.css'));
 assert.ok(!fs.existsSync('catalogo-precos-mobile.css'));
 assert.match(html,/catalogo-mobile-bottom-nav\.css/);
 assert.match(builder,/'catalogo-mobile-bottom-nav\.css'/);
 assert.match(mobile,/\.ww-mobile-bottom-nav/);
 assert.match(mobile,/ww-bottom-nav-ready/);
 assert.doesNotMatch(mobile,/catalog-price-filter|catalog-price-slider/);
});
test('busca digitada e categorias não deixam IDs ou handlers órfãos',()=>{
 for(const id of ['client-search','client-category-tabs'])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
 for(const forbidden of ['S.query','renderCategories','CATEGORY_LABELS','setCategory(','client-search','client-category-tabs'])assert.ok(!js.includes(forbidden),forbidden);
 assert.doesNotMatch(css,/#client-search|client-category-tabs|catalog-search-bar|catalog-price-filter|client-filter-tabs/);
});
test('geração, marcas, ordem de preço, cards e carrinho continuam presentes',()=>{
 for(const id of ['client-target','client-target-slider','client-target-apply','client-brand-filters','client-product-grid','client-cart-lines','client-cart-total','client-cart-drawer','client-drawer-checkout','client-projects-grid'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(js,/const sortingByPrice=S\.target!==null\|\|Boolean\(window\.WWSolarBrandFilters\?\.hasSelection\?\.\(\)\)/);
 assert.match(js,/if\(sortingByPrice\)filtered\.sort\(compareKitPrices\)/);
 assert.match(js,/function renderCart\(\)/);
 assert.match(js,/function renderStandaloneProjects\(\)/);
});
test('build continua gerando a home a partir do HTML ativo e sem publicar os arquivos antigos',()=>{
 assert.match(builder,/const home=customer/);
 assert.match(builder,/writeFile\(join\(out,'index\.html'\),home\)/);
 assert.doesNotMatch(builder,/'app\.js'/);
});
