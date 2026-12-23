import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';
const row=(fixacao)=>({payload:{placas:18,moduloWp:615,moduloFabricante:'TCL',
 fixacao,componentesIncluidos:['18 × PAINEL TCL 615W BIFACIAL (HSM-ND66-GR 30MM)','5 × '+fixacao]}});
test('H1 reference remains separate from supplied hooks and actual capacity',()=>{
 const a=analyzeKitStructure(row('GANCHO PARA MADEIRA COM PERFIL H1 EM PRFV 2,40m (30mm) P/ TELHADOS C/ TELHAS CERÂMICAS - 40m/s'));
 assert.equal(a.reference.capacityPerSet,4);assert.equal(a.reference.referenceSets,5);
 assert.equal(a.reference.widthExceedsReference,true);assert.equal(a.reference.windMs,35);
 assert.equal(a.totalCapacity,null);assert.equal(a.suppliedSets,null);
 assert.equal(a.fixationItems[0].quantity,5);assert.equal(a.nominalStatus,'unknown');
});
test('unrelated hooks do not inherit H1 reference',()=>{
 assert.equal(analyzeKitStructure(row('GANCHO PARA TELHADO METÁLICO 2,40m')).reference,null);
});
test('PRATYC prisioneiro usa referência de quatro módulos sem presumir conjuntos completos',()=>{
 const a=analyzeKitStructure(row('PRISIONEIRO PARA METAL COM PERFIL EM ALUMINIO 2,40m P/ TELHADOS C/ TELHAS CERÂMICAS|METÁLICAS|FIBROCIMENTO - 50m/s - PRATYC'));
 assert.equal(a.brand,'PRATYC');assert.equal(a.reference.capacityPerSet,4);
 assert.equal(a.reference.referenceSets,5);assert.equal(a.reference.referencePositions,20);
 assert.equal(a.fixationItems[0].quantity,5);assert.equal(a.suppliedSets,null);
 assert.equal(a.reference.windMs,null);
 assert.ok(a.warnings.some(x=>x.includes('classe de vento')));
});
test('não aplica referência PRATYC a outro fabricante ou outro comprimento',()=>{
 assert.equal(analyzeKitStructure(row('PRISIONEIRO PARA METAL COM PERFIL EM ALUMINIO 3,00m - PRATYC')).reference,null);
 assert.equal(analyzeKitStructure(row('PRISIONEIRO PARA METAL COM PERFIL EM ALUMINIO 2,40m - OUTRA MARCA')).reference,null);
});
test('PRATYC gancho madeira usa referência colonial sem atribuir classe de vento',()=>{
 const a=analyzeKitStructure(row('GANCHO PARA MADEIRA COM PERFIL EM ALUMINIO 2,40m P/ TELHADOS C/ TELHAS CERÂMICAS - 45m/s - PRATYC'));
 assert.equal(a.reference.capacityPerSet,4);assert.equal(a.reference.referenceSets,5);
 assert.equal(a.reference.windMs,null);assert.equal(a.fixationItems[0].quantity,5);
});

import {structureCapacitySummary} from '../technical-analysis/structure-engineering.mjs';
test('barra mostra vagas nominais de referência sem confirmar conjuntos fornecidos',()=>{
 const a=analyzeKitStructure(row('PRISIONEIRO PARA METAL COM PERFIL EM ALUMINIO 2,40m P/ TELHADOS C/ TELHAS METÁLICAS - 50m/s - PRATYC'));
 a.modules=17;
 assert.deepEqual(structureCapacitySummary(a),{capacity:20,occupied:17,free:3,missing:0,percent:85,reference:true});
 assert.equal(a.totalCapacity,null);
});
test('barra diferencia lotação, déficit e capacidade desconhecida',()=>{
 assert.equal(structureCapacitySummary({modules:20,totalCapacity:20}).free,0);
 const over=structureCapacitySummary({modules:21,totalCapacity:20});
 assert.equal(over.missing,1);assert.equal(over.percent,100);assert.equal(over.reference,false);
 assert.equal(structureCapacitySummary({modules:17,totalCapacity:null}),null);
});

import {resolveSnapshotStructure} from '../technical-analysis/structure-engineering.mjs';
test('proposta antiga de 17 módulos recupera referência PRATYC e três vagas',()=>{
 const model='PRISIONEIRO PARA METAL COM PERFIL EM ALUMINIO 2,40m P/ TELHADOS C/ TELHAS CERÂMICAS|METÁLICAS|FIBROCIMENTO - 45m/s - PRATYC';
 const snapshot={project:{dcKwp:10.455},quote:{structure:{manufacturer:'PRATYC',model},
  equipment:[{kind:'Módulo',quantity:17,manufacturer:'TCL'}],composition:['5 × '+model]}};
 const result=resolveSnapshotStructure(snapshot);
 assert.equal(result.modules,17);
 assert.deepEqual(structureCapacitySummary(result),{capacity:20,occupied:17,free:3,missing:0,percent:85,reference:true});
 assert.equal(snapshot.structureAnalysis,undefined);
});
test('PRATYC prisioneiro madeira identifica estimativa sem contar peças como conjuntos',()=>{
 const a=analyzeKitStructure(row('PRISIONEIRO PARA MADEIRA COM PERFIL EM ALUMINIO 2,40m P/ TELHADOS C/ TELHAS CERÂMICAS - 45m/s - PRATYC'));
 assert.equal(a.reference.estimated,true);
 assert.equal(a.totalCapacity,null);
 assert.equal(structureCapacitySummary(a).capacity,20);
});

test('capacidade declarada de fixação não confunde prisioneiros com conjuntos',()=>{
 const a=analyzeKitStructure({payload:{placas:26,fixacao:'Madeira · perfil PRFV H1',componentesIncluidos:[
  '7 × Prisioneiro para estrutura de madeira com perfil PRFV H1 2,40 m (descrição sob kit de fixação para 4 painéis)'
 ]}});
 assert.equal(a.capacityPerSet,4);
 assert.equal(a.requiredSets,7);
 assert.equal(a.suppliedSets,null);
 assert.equal(a.totalCapacity,null);
 assert.equal(a.nominalStatus,'unknown');
 assert.deepEqual(structureCapacitySummary(a),{capacity:28,occupied:26,free:2,missing:0,percent:100*26/28,reference:true});
});
