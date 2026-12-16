'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync('cliente-dev.js','utf8');
const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
const source=JSON.parse(fs.readFileSync('dados/fotus-candidatos-dev.json','utf8'));
test('snapshot Fotus DEV tem allowlist explícita sem campos privados',()=>{
 assert.equal(source.status,'HOMOLOGACAO');
 assert.equal(source.count,2672);
 assert.equal(source.items.length,2672);
 assert.equal(new Set(source.items.map(x=>x.id)).size,2672);
 for(const item of source.items){
  assert.deepEqual(Object.keys(item).sort(),['active','approved','id','kind','payload','price','title'].sort());
  assert.equal(item.kind,'kit');assert.equal(item.active,true);assert.equal(item.approved,false);
  assert.equal(item.payload.statusHomologacao,'CANDIDATO_STC');
  assert.ok(item.price>0);assert.ok(Array.isArray(item.payload.componentesIncluidos));
  assert.ok(item.payload.componentesIncluidos.every(x=>typeof x==='string'&&x.length<300));
  assert.deepEqual(Object.keys(item.payload).sort(),['componentesIncluidos','faixaGeracaoKwh','fixacao','geracaoMensalKwh','inversor','moduloFabricante','moduloWp','placas','potenciaKwp','statusHomologacao','tipoRede'].sort());
 }
 assert.doesNotMatch(JSON.stringify(source),/custo|margem|service_role|fornecedor|custo_total|preco_unitario/i);
});
test('preview Fotus carrega só no hostname DEV e trata cotação como simulação',()=>{
 assert.match(js,/FOTUS_DEV_PREVIEW_HOST/);
 assert.match(js,/fotus-candidatos-dev\.json/);
 assert.match(js,/if\(!FOTUS_DEV_PREVIEW_HOST\)return \[\]/);
 assert.doesNotMatch(js,/KIT FOTUS · HOMOLOGAÇÃO/);
 assert.match(js,/SIMULAÇÃO DE HOMOLOGAÇÃO/);
 assert.match(js,/candidateLines\.length/);
 assert.match(js,/allowHomologationCandidates/);
 assert.match(js,/Simular cotação \(sem registrar\)/);
 assert.match(js,/includeHomologationCandidates:true/);
});
test('build copia snapshot somente na branch DEV autorizada',()=>{
 assert.match(build,/CF_PAGES_BRANCH==='feat\/auditoria-catalogo-dev'/);
 assert.match(build,/dados\/fotus-candidatos-dev\.json/);
});
test('catálogo mostra candidatos em páginas de 60 e busca nos campos técnicos',()=>{
 assert.match(js,/pageSize=60/);
 assert.match(js,/client-pagination/);
 assert.match(js,/payload\?\.fixacao/);
 assert.match(js,/payload\?\.inversor/);
 assert.match(js,/pageCount/);
});
test('kits candidatos mantêm preço de homologação e não geram pedidos reais',()=>{
 assert.match(js,/CANDIDATO_STC/);
 assert.match(js,/SIMULAÇÃO DE HOMOLOGAÇÃO/);
 assert.match(js,/Nenhum pedido foi enviado ou registrado/);
});
