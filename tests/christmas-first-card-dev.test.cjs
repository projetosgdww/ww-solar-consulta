'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const client=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const fotus=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));

test('tema natalino sazonal DEV marca todos os produtos na janela de Natal',()=>{
  assert.match(client,/const DEV_CHRISTMAS_CARD_TEST=\(\(\)=>\{/);
  assert.match(client,/now\.getMonth\(\)===11&&now\.getDate\(\)>=16&&now\.getDate\(\)<=25/);
  assert.match(client,/for\(const \[index,p\] of products\.entries\(\)\)/);
  assert.match(client,/const christmasCard=DEV_CHRISTMAS_CARD_TEST;/);
  assert.match(client,/christmasCard\?' ww-christmas-card':''/);
  assert.match(client,/el\('span','Especial de Natal','ww-christmas-seal'\)/);
  assert.equal(fotus.items.length,2672);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,2672);
});

test('estilo natalino está isolado, responsivo e não altera dados nem funcionalidades',()=>{
  assert.match(css,/#client-app #client-product-grid \.ww-kit-card-v2\.ww-christmas-card/);
  assert.match(css,/--xmas-red:#C62828/);
  assert.match(css,/--xmas-dark:#991B1B/);
  assert.match(css,/--xmas-green:#165B33/);
  assert.match(css,/--xmas-gold:#D4AF37/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card::before\{\s*content:"";position:absolute;z-index:0;inset:0 0 auto;height:54px/);
  assert.match(css,/ww-christmas-seal\{\s*position:absolute;z-index:2;top:16px/);
  assert.match(css,/ww-christmas-seal\{[\s\S]*?border:0;border-radius:0;\s*background:transparent;color:#fff;font-size:12px/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-freight\{border:0;border-radius:0;background:transparent;box-shadow:none\}/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-stats\{border-top:0\}/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-stat\{border-bottom:0\}/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-stat:nth-child\(even\)\{border-left:1px solid #e3e9e3\}/);
  assert.match(css,/background-position:left 7px bottom 5px,right 7px bottom 5px/);
  assert.match(css,/data:image\/svg\+xml/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card h3\.ww-kit-title/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-price-value/);
  assert.match(css,/ww-kit-card-v2\.ww-christmas-card \.ww-kit-cta/);
  assert.match(css,/@media\(max-width:480px\)[\s\S]*ww-kit-card-v2\.ww-christmas-card\{padding-top:64px/);
  assert.doesNotMatch(css,/canvas|snowfall|@keyframes/i);
  assert.match(client,/action=btn\('Ver Detalhes do Kit/);
  assert.match(client,/card\.dataset\.productId=p\.id/);
  assert.match(client,/euro\(p\.price\)\.replace/);
});
