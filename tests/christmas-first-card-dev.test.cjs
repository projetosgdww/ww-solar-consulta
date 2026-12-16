'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const client=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const fotus=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));

function seasonalPredicate(){
  const expression=client.match(/const DEV_CHRISTMAS_CARD_TEST=\(\(\)=>\{const now=new Date\(\);return ([^;]+);/);
  assert.ok(expression,'janela da decoração natalina deve existir');
  return new Function('now','return '+expression[1]);
}

test('layout simplificado fica só no primeiro produto e os demais preservam o tema atual',()=>{
  assert.match(client,/const DEV_FIRST_CARD_REFRESH=true/);
  assert.match(client,/for\(const \[index,p\] of products\.entries\(\)\)/);
  assert.match(client,/DEV_FIRST_CARD_REFRESH&&index===0/);
  assert.match(client,/const christmasCard=DEV_CHRISTMAS_CARD_TEST/);
  assert.match(client,/firstCard\?' ww-first-card-refresh':''/);
  assert.match(client,/christmasCard\?' ww-christmas-card':''/);
  assert.match(client,/if\(christmasCard&&!firstCard\)card\.append\(el\('span','Especial de Natal','ww-christmas-seal'\)\)/);
  assert.match(client,/card\.setAttribute\('aria-label',firstCard\?p\.title:p\.title\+' · SKU: '\+displaySku\(p\.id\)\)/);
  assert.match(client,/firstCard\?'Geração estimada: '\+number\(Math\.round\(monthly\|\|0\)\)\+' kWh\/mês'/);
  assert.match(client,/if\(!firstCard\)card\.append\(el\('p','SKU: '\+displaySku\(p\.id\),'ww-kit-sku'\)\)/);
  assert.match(client,/if\(!firstCard\)freightText\.append\(el\('small','Confirme condições de entrega no atendimento'\)\)/);
  assert.match(client,/if\(!firstCard\)commercial\.append\(hint\)/);
  assert.match(client,/if\(firstCard\)\{\s*if\(p\.approved===true\)top\.append\(el\('span','Disponível para cotação'/);
  assert.match(client,/Candidato em avaliação técnica e comercial[\s\S]*não representa homologação final/);
  assert.equal(fotus.items.length,2672);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,2672);
});

test('tema natalino geral desativa automaticamente em 26 de dezembro',()=>{
  const active=seasonalPredicate();
  const date=(month,day)=>({getMonth:()=>month,getDate:()=>day});
  assert.equal(active(date(11,15)),false);
  assert.equal(active(date(11,16)),true);
  assert.equal(active(date(11,25)),true);
  assert.equal(active(date(11,26)),false);
  assert.equal(active(date(0,1)),false);
});

test('layout permanente e decoração sazonal estão isolados',()=>{
  assert.match(css,/\.ww-kit-card-v2\.ww-christmas-card\{[\s\S]*?background-color:#fff/);
  assert.match(css,/\.ww-christmas-seal\{/);
  assert.match(css,/\.ww-kit-card-v2\.ww-first-card-refresh\{[\s\S]*?background:#fff;background-image:none/);
  assert.match(css,/\.ww-first-card-refresh h3\.ww-kit-title\{margin:8px 0 4px;color:var\(--first-green\)\}/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-price-value\{color:var\(--first-orange\)\}/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-cta\{\s*border:0;background:var\(--first-orange\)/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-freight\{[\s\S]*?background:transparent/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-freight-icon\{[\s\S]*?background:transparent;color:var\(--first-lime\)/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-stats\{gap:0;margin:12px 0 8px;border:0\}/);
  assert.match(css,/\.ww-first-card-refresh \.ww-kit-stat:nth-child\(even\)[\s\S]*?border-left:1px solid #e3e9e3/);
  assert.match(css,/\.ww-first-card-refresh\.ww-christmas-card::before\{\s*content:""[\s\S]*?height:1px;background:var\(--first-gold\)/);
  assert.match(css,/\.ww-first-card-refresh\.ww-christmas-card::after\{[\s\S]*?background-image:/);
  assert.match(css,/@media\(max-width:480px\)[\s\S]*ww-first-card-refresh/);
  assert.doesNotMatch(css,/canvas|snowfall|@keyframes/i);
  assert.match(client,/modalContext=el\('p','Kit Solar '\+decimal\(kwp\)\+' kWp · SKU: '\+displaySku\(p\.id\)/);
  assert.match(client,/action=btn\('Ver Detalhes do Kit/);
  assert.match(client,/euro\(p\.price\)\.replace/);
});
