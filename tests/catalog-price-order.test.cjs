'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('cliente-dev.js','utf8');

test('faixa de preço ordena numericamente antes de paginar',()=>{
 const comparator=source.match(/function compareKitPrices\(a,b\)\{[^\n]+\}/);
 assert.ok(comparator);
 const compare=vm.runInNewContext('('+comparator[0]+')');
 const kits=[{price:6326.71},{price:7274.35},{price:5204.13}];
 assert.deepEqual(kits.sort(compare).map(k=>k.price),[5204.13,6326.71,7274.35]);
 const sort=source.indexOf('if(priceRangeSelected)filtered.sort(compareKitPrices)');
 const page=source.indexOf('const products=filtered.slice');
 assert.ok(sort>=0&&page>sort);
 assert.ok(source.includes('const priceRangeSelected=priceMin!==null||priceMax!==null'));
});
