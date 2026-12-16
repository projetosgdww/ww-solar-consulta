'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const client=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const fotus=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));

test('tema natalino DEV só marca o primeiro produto renderizado da lista filtrada',()=>{
  assert.match(client,/const DEV_CHRISTMAS_CARD_TEST=true/);
  assert.match(client,/for\(const \[index,p\] of products\.entries\(\)\)/);
  assert.match(client,/DEV_CHRISTMAS_CARD_TEST&&index===0/);
  assert.match(client,/christmasCard\?' ww-christmas-card':''/);
  assert.match(client,/el\('span','Especial de Natal','ww-christmas-seal'\)/);
  assert.equal(fotus.items.length,2672);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,2672);
});

test('estilo natalino está isolado, responsivo e não altera dados nem funcionalidades',()=>{
  assert.match(css,/#client-app #client-product-grid \.ww-kit-card-v2\.ww-christmas-card/);
  assert.match(css,/\.ww-christmas-card::after/);
  assert.match(css,/data:image\/svg\+xml/);
  assert.match(css,/\.ww-christmas-card h3\.ww-kit-title/);
  assert.match(css,/\.ww-christmas-card \.ww-kit-price-value/);
  assert.match(css,/\.ww-christmas-card \.ww-kit-cta/);
  assert.doesNotMatch(css,/canvas|snowfall|@keyframes/i);
  assert.match(client,/action=btn\('Ver Detalhes do Kit/);
  assert.match(client,/card\.dataset\.productId=p\.id/);
  assert.match(client,/euro\(p\.price\)\.replace/);
});
