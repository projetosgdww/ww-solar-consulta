'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('cliente-dev.js','utf8');
const html=fs.readFileSync('cliente-dev.html','utf8');
const brands=fs.readFileSync('cliente-brand-filters.js','utf8');

test('kits são ordenados numericamente por menor preço se geração ou marca é selecionada',()=>{
 const comparator=source.match(/function compareKitPrices\(a,b\)\{[^\n]+\}/);
 assert.ok(comparator);
 const compare=vm.runInNewContext('('+comparator[0]+')');
 const kits=[{price:6326.71},{price:7274.35},{price:5204.13}];
 assert.deepEqual(kits.sort(compare).map(k=>k.price),[5204.13,6326.71,7274.35]);
 assert.match(source,/const sortingByPrice=S\.target!==null\|\|Boolean\(window\.WWSolarBrandFilters\?\.hasSelection\?\.\(\)\)/);
 assert.match(brands,/hasSelection:\(\)=>Object\.values\(selected\)\.some\(Boolean\)/);
 const sort=source.indexOf('if(sortingByPrice)filtered.sort(compareKitPrices)');
 const page=source.indexOf('const products=filtered.slice');
 assert.ok(sort>=0&&page>sort);
});
test('busca digitada e faixa de preço não são exibidas no catálogo oficial',()=>{
 assert.doesNotMatch(html,/class="filterbar catalog-search-bar"/);
 assert.doesNotMatch(html,/<fieldset class="catalog-price-filter"/);
 assert.match(html,/<input type="hidden" id="client-search" value=""/);
 assert.ok(!source.includes('priceMin')&&!source.includes('priceMax'));
});
