'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const js=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');
const html=fs.readFileSync('cliente-dev.html','utf8');
const core=require('../cliente-core.js');

const card=js.slice(js.indexOf('function renderProducts(){'),js.indexOf('function showToast('));
test('cards de kits usam somente dados reais e identidade por SKU',()=>{
 assert.match(card,/selectNextKits\(kits,S\.target/);
 assert.match(card,/const x=p\.payload\|\|\{\}/);
 assert.match(card,/const identity=C\.kitCardIdentity\(p\)/);
 assert.match(card,/const kwp=C\.kitKwp\(p\)/);
 assert.match(card,/const monthly=C\.estimatedGeneration\(p\)/);
 assert.match(card,/const advertised=Math\.floor\(Math\.max\(0,Number\(monthly\)\|\|0\)\/50\)\*50/);
 assert.match(card,/card\.dataset\.productId=p\.id/);
 assert.match(card,/SKU: '\+displaySku\(p\.id\)/);
 assert.match(card,/C\.commercialKitName\(p,C\.publicKitCode\(p\.id\)\)/);
 assert.doesNotMatch(card,/Código WW: '\+C\.publicKitCode\(p\.id\)/);
 assert.match(card,/el\('span','SKU: '\+displaySku\(p\.id\),'ww-kit-modal-sku'\)/);
 assert.match(card,/el\('span','Geração estimada:','ww-kit-generation-label'\),\s*el\('strong',number\(advertised\)\+' kWh\/mês','ww-kit-generation-value'\)/);
 assert.match(card,/MÉDIA TÉCNICA',value:new Intl\.NumberFormat\('pt-BR',\{maximumFractionDigits:2\}\)\.format\(Number\(monthly\)\|\|0\)/);
 assert.doesNotMatch(card,/Geração média de '\+number\(advertised\)/);
 assert.match(card,/label:'MÉDIA TÉCNICA',value:new Intl\.NumberFormat\('pt-BR',\{maximumFractionDigits:2\}\)\.format\(Number\(monthly\)\|\|0\)/);
 assert.match(card,/label:'MÓDULOS',value:identity\.modules/);
 assert.match(card,/Inversor: '\+identity\.inverter/);
 assert.match(card,/Estrutura: '\+identity\.structure/);
 assert.doesNotMatch(card,/POTÊNCIA INSTALADA/);
});
test('modelo aprovado tem faixas visualmente separadas e ícones vetoriais',()=>{
 for(const name of [
  'ww-kit-card-v2','ww-kit-quote','ww-kit-freight','ww-kit-stats',
  'ww-kit-stat','ww-kit-price','ww-kit-cta','ww-kit-disclaimer'
 ])assert.ok(card.includes(name),name);
 for(const name of ['truck','power','chart'])
   assert.ok(js.includes("wwKitIcon('"+name+"')")||js.includes("icon:'"+name+"'"),name);
 assert.match(card,/C\.freightOnRequest\(p\)\?'Frete sob consulta':'Frete grátis'/);
 assert.doesNotMatch(card,/Confirme condições de entrega no atendimento/);
 assert.match(card,/MÓDULOS/);
 assert.match(card,/MÉDIA TÉCNICA/);
 assert.doesNotMatch(card,/Detalhes e cotação disponíveis sem cadastro/);
 assert.match(card,/Instalação não inclusa\. '\+freightLabel/);
 assert.match(card,/Valor do kit/);
 assert.match(card,/Valor com projeto elétrico de homologação/);
 assert.match(card,/Geração estimada; varia conforme local, instalação e clima/);
});
test('preço e ações originais de login e carrinho são preservados',()=>{
 assert.match(card,/euro\(p\.price\)/);
 assert.match(card,/Ver Detalhes do Kit →/);
 assert.match(card,/if\(!S\.user&&!GUEST_QUOTE_MODE\)\{requestLoginFor\(p\.id\);return;\}/);
 assert.match(card,/btn\('Adicionar à cotação \+',\(\)=>\{kitDialog\.close\(\);add\(p\.id\);\}/);
 assert.match(card,/kitDialog\.showModal\(\)/);assert.match(card,/card\.append\(commercial,kitDialog\)/);assert.match(card,/action\.setAttribute\('aria-haspopup','dialog'\)/);assert.doesNotMatch(card,/Ocultar detalhes do kit/);
 assert.match(js,/function add\(id\)/);
 assert.match(js,/function requestLoginFor\(id\)/);
 assert.match(js,/function checkout\(\)/);
 assert.match(js,/wwsolar-quote/);
 assert.match(js,/wwsolar_public_catalog/);
 assert.ok(!card.includes('document.write'));
 assert.ok(!card.includes("innerHTML="));
});
test('média e preço do kit de referência sem modificar cálculos originais',()=>{
 const sample={
   id:'FOTUS-3600-DEYE-3',kind:'kit',title:'Kit solar 450 kWh/mês · 3,60 kWp',
   price:8260.98,active:true,approved:true,payload:{
     potenciaKwp:3.6,faixaGeracaoKwh:450,geracaoMensalKwh:460.8,freteInclusoParaCaninde:true
   }
 };
 assert.equal(core.kitKwp(sample),3.6);
 assert.equal(Math.round(core.estimatedGeneration(sample)),461);
 assert.equal(sample.payload.faixaGeracaoKwh,450);
 assert.equal(core.money(sample.price),'R$ 8.260,98');
});
test('estilos seguem o card aprovado e permanecem isolados do restante do site',()=>{
 assert.match(css,/#client-app #client-product-grid \.ww-kit-card-v2/);
 assert.match(css,/\.ww-kit-card-v2\.ww-kit-simplified-card\{[\s\S]*?min-height:0;height:auto/);
 assert.match(css,/#client-app #client-product-grid \.ww-kit-quote/);
 assert.match(css,/\.ww-kit-simplified-card \.ww-kit-quote\s*\{[^}]*background:#edf7e7;[^}]*color:#165B33/);
 assert.match(css,/\.ww-kit-card-v2\.ww-kit-simplified-card\s*\{\s*padding:24px 20px 16px;\s*border:1px solid #dce4dc;\s*border-radius:16px/);
 assert.match(css,/background:transparent;[\s\S]*?color:var\(--first-green\)/);
 assert.match(css,/background:#ff6631;color:#172123/);
 assert.match(css,/\.ww-kit-simplified-card \.ww-kit-price-currency\s*\{\s*color:#a52d05;\s*font-size:16px/);
 assert.match(css,/#client-product-grid \.ww-kit-stats/);
 assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/#client-product-grid \.ww-kit-price/);
 assert.match(css,/#client-app #client-product-grid \.ww-kit-cta/);
 assert.match(css,/background:var\(--first-orange\);color:#172123;box-shadow:none/);
 assert.match(css,/@media\(max-width:360px\)/);
 assert.match(css, /prefers-reduced-motion:reduce/);
 assert.match(css,/ww-kit-identification/);
 assert.match(html,/cliente-dev\.css\?v=20261217-ux-v1/);
 assert.match(html,/cliente-dev\.js\?v=20261217-ux-v1/);
});
