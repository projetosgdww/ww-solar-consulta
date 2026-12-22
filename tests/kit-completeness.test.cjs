'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {missingComponents}=require('../scripts/kit-completeness.cjs');
const kit=lines=>({payload:{fixacao:'Cerâmico',componentesIncluidos:lines}});
const complete=['1 × conector tipo MC4','1 × cabo solar vermelho','1 × cabo solar preto','1 × kit telhado cerâmico','2 × trilho alumínio'];
test('exige os componentes na composição',()=>{
 assert.deepEqual(missingComponents(kit(complete)),[]);
 for(const [index,reason] of [[0,'MC4'],[1,'cabos CC'],[2,'cabos CC'],[4,'trilhos']])
  assert.ok(missingComponents(kit(complete.filter((_,i)=>i!==index))).includes(reason));
 assert.ok(missingComponents({payload:{fixacao:'Sem estrutura',componentesIncluidos:complete}}).includes('estrutura'));
});
test('perfil de suporte do microinversor não comprova trilhos dos módulos',()=>{
 assert.ok(missingComponents(kit([...complete.slice(0,4),'1 × suporte microinversor perfil alumínio'])).includes('trilhos'));
});
