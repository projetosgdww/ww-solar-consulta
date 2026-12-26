'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync('cliente-dev.js','utf8')+'\n'+fs.readFileSync('catalogo-publico.js','utf8');
const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
const workflow=fs.readFileSync('.github/workflows/wwsolar-dev-security-preflight.yml','utf8');
const source=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
const {missingComponents}=require('../scripts/kit-completeness.cjs');
test('snapshot Fotus DEV tem allowlist explícita sem campos privados',()=>{
 assert.equal(source.status,'HOMOLOGACAO');
 assert.equal(source.count,1219);
 assert.equal(source.items.length,1219);
 assert.equal(new Set(source.items.map(x=>x.id)).size,1219);
 assert.ok(source.items.every(x=>x.payload.fixacao!=='Sem estrutura'));
 for(const item of source.items){
  assert.deepEqual(Object.keys(item).sort(),['active','approved','id','kind','payload','price','title'].sort());
  assert.equal(item.kind,'kit');assert.equal(item.active,true);assert.equal(item.approved,false);
  assert.equal(item.payload.statusHomologacao,'CANDIDATO_STC');
  assert.equal(item.payload.statusComercial,'APROVADO_PARA_COTACAO');
  assert.ok(item.price>0);assert.ok(Array.isArray(item.payload.componentesIncluidos));
  assert.ok(item.payload.componentesIncluidos.every(x=>typeof x==='string'&&x.length<300));
  assert.deepEqual(Object.keys(item.payload).sort(),['componentesIncluidos','faixaGeracaoKwh','fixacao','geracaoMensalKwh','inversor','moduloFabricante','moduloWp','placas','potenciaKwp','statusHomologacao','statusComercial','tipoRede'].sort());
 }
 assert.doesNotMatch(JSON.stringify(source),/custo|margem|service_role|fornecedor|custo_total|preco_unitario/i);
});
test('preview Fotus carrega só no hostname DEV e trata cotação como simulação',()=>{
 assert.match(js,/FOTUS_DEV_PREVIEW_HOST/);
 assert.match(js,/fotus-candidatos-dev\.json/);
 assert.match(js,/if\(!FOTUS_PUBLIC_CATALOG_HOST\)return \[\]/);
 assert.match(js,/const FOTUS_PRODUCTION_HOST=window\.location\.hostname==='catalogo\.wwplatform\.com\.br'/);
 assert.match(js,/function isProductionFotusCandidate\(p\)\{return FOTUS_PRODUCTION_HOST&&isFotusCandidate\(p\);\}/);
 assert.doesNotMatch(js,/KIT FOTUS · HOMOLOGAÇÃO/);
 assert.match(js,/SIMULAÇÃO DE HOMOLOGAÇÃO/);
 assert.match(js,/candidateLines\.length/);
 assert.match(js,/allowHomologationCandidates/);
 assert.match(js,/Simular cotação \(sem registrar\)/);
 assert.match(js,/includeHomologationCandidates:true/);
});
test('build copia snapshot somente nas branches DEV e release autorizadas',()=>{
 assert.match(build,/CF_PAGES_BRANCH==='feat\/auditoria-catalogo-dev'/);
 assert.match(build,/CF_PAGES_BRANCH==='release\/wwsolar-pecas-v1'/);
 assert.match(build,/dados\/fotus-candidatos-dev\.json/);
});
test('CI valida o snapshot DEV autorizado de 1.219 kits',()=>{
 assert.match(workflow,/--expected-count 1219/);
 assert.doesNotMatch(workflow,/--expected-count (?:2606|2672)/);
});
test('hostname oficial permite solicitar cotação mediante confirmação',()=>{
 const productionLine=js.split('\n').find(line=>line.trim().startsWith('const FOTUS_PRODUCTION_HOST='));
 const devLine=js.split('\n').find(line=>line.trim().startsWith('const FOTUS_DEV_PREVIEW_HOST='));
 const publicLine=js.split('\n').find(line=>line.trim().startsWith('const FOTUS_PUBLIC_CATALOG_HOST='));
 const isCandidateLine=js.split('\n').find(line=>line.trim().startsWith('function isFotusCandidate'));
 const candidateLine=js.split('\n').find(line=>line.trim().startsWith('function isProductionFotusCandidate'));
 const check=Function('window',devLine+productionLine+publicLine+isCandidateLine+candidateLine+';return [FOTUS_PUBLIC_CATALOG_HOST,isProductionFotusCandidate({payload:{statusHomologacao:"CANDIDATO_STC"}})];');
 assert.deepEqual(check({location:{hostname:'catalogo.wwplatform.com.br'}}),[true,true]);
 assert.deepEqual(check({location:{hostname:'ww-solar.pages.dev'}}),[false,false]);
 assert.deepEqual(check({location:{hostname:'example.com'}}),[false,false]);
 const checkout=js.slice(js.indexOf('async function checkoutGuest'),js.indexOf('async function checkout(){'));
 assert.ok(checkout.includes('FOTUS_PRODUCTION_HOST&&!window.confirm'));
});
test('catálogo mostra candidatos em páginas de 60 e mantém dados técnicos nos cards',()=>{
 assert.match(js,/pageSize=60/);
 assert.match(js,/client-pagination/);
 assert.match(js,/const identity=C\.kitCardIdentity\(p\)/);
 assert.match(js,/Inversor: '\+identity\.inverter/);
 assert.match(js,/pageCount/);
});
test('kits candidatos mantêm preço de homologação e não geram pedidos reais',()=>{
 assert.match(js,/CANDIDATO_STC/);
 assert.match(js,/SIMULAÇÃO DE HOMOLOGAÇÃO/);
 assert.match(js,/Nenhum pedido foi enviado ou registrado/);
});


 test('snapshot exclui inversores nominais de 10,5 kW e 9,1 kW',()=>{
  assert.ok(source.items.every(item=>!/(?:10[.,]5|9[.,]1)\s*kW\b/i.test(item.payload.inversor)));
 });

test('composição exige MC4, cabos CC, estrutura e trilhos',()=>{
 assert.ok(source.items.every(item=>missingComponents(item).length===0));
});
