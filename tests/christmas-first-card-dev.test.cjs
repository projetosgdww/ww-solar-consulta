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

test('layout simplificado é aplicado uniformemente aos cards Fotus',()=>{
  assert.doesNotMatch(client,/DEV_FIRST_CARD_REFRESH/);
  assert.match(client,/for\(const p of products\)/);
  assert.match(client,/const christmasCard=DEV_CHRISTMAS_CARD_TEST/);
  assert.match(client,/ww-kit-simplified-card/);
  assert.match(client,/christmasCard\?' ww-christmas-card':''/);
  assert.match(client,/const cardTitle='Kit Solar '\+decimal\(kwp\)\+' kWp'/);
  assert.match(client,/card\.setAttribute\('aria-label',cardTitle\+'\. Módulos: '\+identity\.modules\+'\. Inversor: '\+identity\.inverter\)/);
  assert.match(client,/const advertised=Math\.floor\(Math\.max\(0,Number\(monthly\)\|\|0\)\/50\)\*50/);
  assert.match(client,/el\('span','Geração estimada:','ww-kit-generation-label'\),\s*el\('strong',number\(advertised\)\+' kWh\/mês','ww-kit-generation-value'\)/);
  assert.match(client,/if\(p\.approved===true\)top\.append\(el\('span','Disponível para cotação'/);
  assert.doesNotMatch(client,/KIT FOTUS · HOMOLOGAÇÃO/);
  assert.doesNotMatch(client,/Detalhes e cotação disponíveis sem cadastro/);
  assert.match(client,/MÉDIA TÉCNICA',value:new Intl\.NumberFormat\('pt-BR',\{maximumFractionDigits:2\}\)\.format\(Number\(monthly\)\|\|0\)/);
  assert.match(client,/Geração média técnica',new Intl\.NumberFormat\('pt-BR',\{maximumFractionDigits:2\}\)\.format\(Number\(monthly\)\|\|0\)/);
  assert.match(client,/modalIdentity\.append\(\s*el\('strong',cardTitle,'ww-kit-modal-product'\),\s*el\('span','SKU: '\+displaySku\(p\.id\),'ww-kit-modal-sku'\)/);
  assert.doesNotMatch(client,/Candidato em avaliação técnica e comercial|Em homologação técnica e comercial; indisponível para cotação|Composição informada no cadastro do kit/);
  assert.match(client,/Preços, disponibilidade, compatibilidade técnica e frete sujeitos à confirmação no momento da compra/);
  assert.match(client,/isProductionFotusCandidate\(p\)\?' Cotação online temporariamente indisponível para este kit\.'/);
  assert.match(client,/if\(\(S\.user\|\|GUEST_QUOTE_MODE\)&&!isProductionFotusCandidate\(p\)\)detailPanel\.append\(addButton\)/);
  assert.ok(client.includes('const FOTUS_DEV_PREVIEW_HOST=/^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\\.ww-solar\\.pages\\.dev$/'));
  assert.equal(fotus.items.length,2334);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,2334);
});

test('geração anunciada é arredondada para baixo sem tocar na geração técnica',()=>{
  const roundDown=value=>Math.floor(value/50)*50;
  for(const [real,shown] of [[317,300],[486,450],[714,700],[968,950],[1287,1250]])
    assert.equal(roundDown(real),shown);
  assert.match(client,/C\.matchingKits\(kits,S\.target,\{includeHomologationCandidates:true\}\)/);
  assert.match(client,/const monthly=C\.estimatedGeneration\(p\)/);
  assert.match(client,/const advertised=Math\.floor\(Math\.max\(0,Number\(monthly\)\|\|0\)\/50\)\*50/);
  assert.match(client,/MÉDIA TÉCNICA',value:new Intl\.NumberFormat\('pt-BR',\{maximumFractionDigits:2\}\)\.format\(Number\(monthly\)\|\|0\)/);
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
  assert.match(css,/\.ww-kit-card-v2\.ww-kit-simplified-card\{[\s\S]*?min-height:0;height:auto/);
  assert.match(css,/\.ww-kit-simplified-card h3\.ww-kit-title\s*\{[^}]*color:#172123;[^}]*margin:0 0 12px/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-price-value\s*\{[^}]*color:#a52d05/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-cta\s*\{\s*margin-top:13px;\s*min-height:48px/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-freight\{[\s\S]*?background:transparent/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-freight-icon\s*\{\s*color:#237341/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-stats\s*\{[^}]*margin:13px 0;[^}]*border-bottom:1px solid #e1e8e2/);
  assert.match(css,/\.ww-kit-simplified-card \.ww-kit-stat:nth-child\(even\)\s*\{[^}]*border-left:1px solid #dce4dc/);
  assert.match(css,/\.ww-kit-simplified-card\.ww-christmas-card::before\{\s*content:""[\s\S]*?height:1px;background:var\(--first-gold\)/);
  assert.match(css,/\.ww-kit-simplified-card\.ww-christmas-card::after\{[\s\S]*?background-image:/);
  assert.match(css,/@media\(max-width:480px\)[\s\S]*ww-kit-simplified-card/);
  assert.doesNotMatch(css,/canvas|snowfall|@keyframes/i);
  assert.match(client,/modalIdentity\.append\(\s*el\('strong',cardTitle,'ww-kit-modal-product'\),\s*el\('span','SKU: '\+displaySku\(p\.id\),'ww-kit-modal-sku'\)/);
  assert.match(client,/action=btn\('Ver Detalhes do Kit/);
  assert.match(client,/euro\(p\.price\)\.replace/);
});
