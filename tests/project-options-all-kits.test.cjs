'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const C=require('../cliente-core.js');
const js=fs.readFileSync(path.join(root,'cliente-dev.js'),'utf8');
const css=fs.readFileSync(path.join(root,'cliente-dev.css'),'utf8');
test('kit de fornecedor 4,20 kWp seleciona projeto Grupo B R$ 400',()=>{
  const kit={kind:'kit',id:'FOTUS-TESTE',payload:{placas:7,moduloWp:600}};
  assert.equal(C.kitKwp(kit),4.2);
  assert.deepEqual(C.projectForKwp(C.kitKwp(kit)),{upTo:10,id:'PRJ-B-010',price:400});
});
test('projeto incluído por potência CA aparece no carrinho sem opção de cobrança duplicada',()=>{
  assert.match(js,/selectedProduct\.projectPricing\.priceCents/);
  assert.match(js,/Projeto elétrico de homologação incluído/);
  const kit={kind:'kit',price:1000,payload:{inversor:'MICROINVERSOR DEYE 2.25KW',componentesIncluidos:['4 × MICROINVERSOR DEYE 2.25KW']}};
  const priced=C.includedProjectPrice(kit);
  assert.equal(priced.projectPricing.acKw,9);
  assert.equal(priced.price,1400);
  assert.deepEqual(C.includedProjectPrice(priced),priced);
});
test('serviços WW continuam com vínculo dedicado e carrinho cabeçalho extremo direito',()=>{
  assert.match(js,/const dedicated=available\(\)\.find\(p=>p\.id==='PRJ-'\+kit\.id/);
  assert.match(css,/@media\(min-width:931px\)/);
  assert.match(css,/\.header #client-cart-top\{margin-left:auto/);
});
