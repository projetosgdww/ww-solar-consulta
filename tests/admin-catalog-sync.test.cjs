'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const js=fs.readFileSync('admin-dev.js','utf8');
const core=require('../cliente-core.js');
test('painel usa a mesma composição mínima da vitrine nos kits de banco',()=>{
 assert.match(js,/completePublished=published\.map/);
 assert.match(js,/filter\(p=>core\.missingComponents\(p\)\.length===0\)/);
 assert.match(js,/\[\.\.\.groups\.flat\(\),\.\.\.completePublished\]/);
 const kit={payload:{fixacao:'Solo',componentesIncluidos:['1 × estrutura solo','1 × cabo solar vermelho','1 × cabo solar preto','1 × par MC4']}};
 assert.deepEqual(core.missingComponents(kit),['trilhos']);
 kit.payload.componentesIncluidos.push('1 × perfil de alumínio');
 assert.deepEqual(core.missingComponents(kit),[]);
});
test('seleção comercial no domínio oficial contém somente os kits públicos',()=>{
 assert.match(js,/!saleSnapshotHost\(\)\|\|byCandidate\.has\(p\.id\)/);
});
