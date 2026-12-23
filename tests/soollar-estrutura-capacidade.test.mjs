import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';
const configs=['Fixação cerâmica com prolongador para 4 módulos','Fixação metálica mini trilho 42 cm para 4 módulos','Fixação fibrocimento/madeira para 4 módulos'];
for (const descricao of configs) test(descricao,()=>{
 const mk=(n,q)=>analyzeKitStructure({payload:{placas:n,fixacao:descricao,componentesIncluidos:[`${q} × ${descricao}`]}});
 const a=mk(9,3);assert.equal(a.suppliedSets,3);assert.equal(a.capacityPerSet,4);assert.equal(a.totalCapacity,12);assert.equal(a.remainingPositions,3);assert.equal(a.nominalStatus,'sufficient');assert.ok(a.warnings.some(x=>/Compatibilidade mecânica/.test(x)));
 const b=mk(9,2);assert.equal(b.nominalStatus,'deficit');assert.equal(b.totalCapacity,8);
});
test('não supõe capacidade quando a descrição não a informa',()=>{
 const a=analyzeKitStructure({payload:{placas:4,fixacao:'Cerâmica',componentesIncluidos:['1 × Fixação cerâmica sem capacidade informada']}});
 assert.equal(a.nominalStatus,'unknown');
});
