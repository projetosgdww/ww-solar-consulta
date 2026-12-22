'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {missingComponents}=require('../cliente-core.js');
const complete=['1 × conector MC4','1 × cabo solar vermelho','1 × cabo solar preto','1 × estrutura solo','2 × trilho alumínio'];
const kit=lines=>({payload:{fixacao:'Solo',componentesIncluidos:lines}});
test('kits comerciais exigem todos os componentes antes de aparecer na vitrine',()=>{
 assert.deepEqual(missingComponents(kit(complete)),[]);
 assert.deepEqual(missingComponents(kit(complete.slice(0,4))),['trilhos']);
 for(const [index,reason] of [[0,'MC4'],[1,'cabos CC'],[2,'cabos CC'],[3,'estrutura']]){
  const lines=complete.filter((_,i)=>i!==index);
  const item=kit(lines);if(index===3)item.payload.fixacao='Sem estrutura';
  assert.ok(missingComponents(item).includes(reason));
 }
 assert.deepEqual(missingComponents(kit([...complete.slice(0,4),'1 × suporte microinversor perfil alumínio'])),['trilhos']);
});
test('vitrine filtra kits comerciais após carregar detalhes técnicos',()=>{
 const js=fs.readFileSync('cliente-dev.js','utf8');
 assert.match(js,/const enriched=await enrichDevKitDetails\(merged\)/);
 assert.match(js,/!publishedIds\.has\(item\.id\)\|\|C\.missingComponents\(item\)\.length===0/);
});
