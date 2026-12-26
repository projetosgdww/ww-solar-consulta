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

test('homologação entra uma única vez no preço de venda e preserva a faixa CA',async()=>{
 const server=await import('../supabase/functions/wwsolar-quote/project-pricing.mjs');
 const row={id:'WW-TESTE',kind:'kit',price:8924.48,payload:payload(4.8)};
 const priced=C.includedProjectPrice(row);
 assert.equal(priced.price,9324.48);
 assert.equal(priced.projectPricing.priceCents,40000);
 assert.deepEqual(C.includedProjectPrice(priced),priced);
 assert.deepEqual(server.includedProjectPrice(row),priced);
 assert.deepEqual(server.includedProjectPrice(priced),priced);
 const service={id:'PRJ-B-010',kind:'piece',title:'Projeto elétrico fotovoltaico Grupo B'};
 assert.equal(C.includedProjectPrice(service).title,'Projeto elétrico de homologação Grupo B');
 assert.equal(server.includedProjectPrice(service).title,C.includedProjectPrice(service).title);
});
test('contato e endereço comerciais atualizados sem duplicar política',()=>{
 const fs=require('node:fs');
 const html=fs.readFileSync('cliente-dev.html','utf8');
 const privacy=fs.readFileSync('privacidade.html','utf8');
 const terms=fs.readFileSync('termos.html','utf8');
 assert.match(html,/wa\.me\/5585991078023/);
 assert.match(html,/\(85\) 99107-8023/);
 for(const doc of [privacy,terms])assert.match(doc,/Rua Projetada 01, nº 1431, Conj\. Jardim das Oliveira, Bela Vista, Canindé\/CE, CEP 62700-000/);
 assert.equal((privacy.match(/<p>Os dados das simulações permanecem durante o uso da página, conforme a seção 6\./g)||[]).length,1);
});
