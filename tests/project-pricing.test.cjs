'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../cliente-core.js');
const payload=(kw,count=1)=>({inversor:'INVERSOR TESTE '+kw+'KW',componentesIncluidos:[count+' × INVERSOR TESTE '+kw+'KW']});
test('faixas pelos watts CA totais respeitam os limites',()=>{
 for(const [kw,price] of [[0.5,30000],[3,30000],[3.01,40000],[9.99,40000],[10,50000],[19.99,50000],[20,60000],[30,70000],[40,80000],[50,90000],[60,90000]])
  assert.equal(C.projectPricingForPayload(payload(kw)).priceCents,price,String(kw));
 assert.equal(C.projectPricingForPayload(payload(60.01)),null);
 assert.equal(C.projectPricingForPayload(payload(2.25,4)).priceCents,40000);
});
test('dados ausentes ou conflitantes não geram valor inventado',()=>{
 assert.equal(C.projectPricingForPayload({inversor:'INVERSOR 3KW'}),null);
 assert.equal(C.projectPricingForPayload({...payload(3),quantidadeInversores:2}),null);
 assert.equal(C.includedProjectPrice({kind:'kit',price:100,payload:{}}).price,null);
});
test('carrinho legado remove apenas projetos vinculados já incluídos',()=>{
 assert.deepEqual(C.migrateIncludedProjects([{id:'WW-KIT',qty:2},{id:'PRJ-B-010',qty:2,standaloneQty:1,linkedKits:['WW-KIT']}]),
  [{id:'WW-KIT',qty:2},{id:'PRJ-B-010',qty:1}]);
});

test('kit retirado não recebe preço e não afeta os demais',()=>{
 const row={id:'WW-FOTUS-60-70-SOLO-40',kind:'kit',price:1000,payload:payload(33,2)};
 assert.equal(C.isExcludedKit(row),true);
 assert.equal(C.includedProjectPrice(row).price,null);
 assert.equal(C.isExcludedKit({...row,id:'WW-FOTUS-60-70-SOLO-39'}),false);
});
