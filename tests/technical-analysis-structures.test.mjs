import test from 'node:test';import assert from 'node:assert/strict';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';
import {inferCommercialFields} from '../technical-analysis/auto-engineering.mjs';
const kit=(n,sets,brand='PRATYC',capacity=8)=>({payload:{placas:n,moduloWp:620,moduloFabricante:'SOLAR N PLUS',fixacao:'Estrutura de solo '+brand+' para '+capacity+' módulos',componentesIncluidos:[n+' × módulo Solar N Plus 620 W N-Type bifacial, frame de fibra de vidro',sets+' × kit estrutura de solo '+brand+' para '+capacity+' módulos']}});
test('PRATYC 16 conjuntos de 8 para 127 módulos',()=>{const a=analyzeKitStructure(kit(127,16));assert.equal(a.totalCapacity,128);assert.equal(a.remainingPositions,1);assert.equal(a.requiredSets,16);assert.equal(a.manual,null);assert.equal(a.withinNominalEnvelope,null);assert.ok(a.warnings.some(x=>/parcial/.test(x)));});
test('CCM solo mantém compatibilidade mecânica pendente',()=>{const a=analyzeKitStructure(kit(127,16,'CCM'));assert.equal(a.totalCapacity,128);assert.equal(a.manual,null);assert.equal(a.moduleDimensions.lengthMm,2382);assert.equal(a.withinNominalEnvelope,null);assert.ok(a.warnings.some(x=>/Compatibilidade mecânica/.test(x)));});
test('CCM telhado 4 por kit não herda manual do monoposte',()=>{const a=analyzeKitStructure({payload:{placas:26,fixacao:'Telhado cerâmico CCM',componentesIncluidos:['7 × kit telhado cerâmico CCM para 4 módulos']}});assert.equal(a.totalCapacity,28);assert.equal(a.remainingPositions,2);assert.equal(a.manual,null);});
test('plural supplier descriptions reach both the quote and the nominal structure calculation',()=>{
 const row={payload:{placas:10,fixacao:'Telhado cerâmico',componentesIncluidos:[
  '3 kits de fixação para telhado cerâmico CCM para 4 módulos','10 trilhos de alumínio CCM'
 ]}};
 assert.equal(inferCommercialFields(row).structureCount,3);
 assert.equal(analyzeKitStructure(row).totalCapacity,12);
 assert.equal(analyzeKitStructure(row).remainingPositions,2);
 assert.equal(analyzeKitStructure(row).manual,null);
});
test('insuficiência nominal e ausência documental',()=>{assert.equal(analyzeKitStructure(kit(127,15)).remainingPositions,-7);const a=analyzeKitStructure({payload:{placas:127,fixacao:'PRATYC',componentesIncluidos:['16 × estrutura PRATYC']}});assert.equal(a.totalCapacity,null);});
test('não soma kits de diferentes modelos indiscriminadamente',()=>{const r=kit(127,16);r.payload.componentesIncluidos.push('2 × kit telhado cerâmico CCM para 4 módulos');const a=analyzeKitStructure(r);assert.equal(a.totalCapacity,null);assert.ok(a.warnings.some(x=>/diferentes itens/.test(x)));});

test('FOTUS microinverter roof kit identifies only its 4-module roof assembly',()=>{
 const p={placas:4,moduloWp:600,moduloFabricante:'PULLING ENERGY',fixacao:'Telhado cerâmico, fixação lateral; adequação à cobertura a confirmar',componentesIncluidos:[
 '4 módulos PULLING ENERGY 600 W N-Type bifacial (72 células, frame de fibra de vidro)',
 '1 microinversor Deye 2,25 kW (SUN-M225G4-EU-Q0-I), monofásico 220 V (4 MLPE)',
 '1 kit de telhado cerâmico, fixação lateral, 4 módulos (4,8 m)',
 '4 trilhos de alumínio 2,40 m, telhado cerâmico/fibrocimento, fixação lateral',
 '1 kit de fixação para microinversor RSD CCM/Sunfix']};
 const a=analyzeKitStructure({payload:p});
 assert.equal(a.suppliedSets,1);assert.equal(a.capacityPerSet,4);assert.equal(a.totalCapacity,4);assert.equal(a.remainingPositions,0);assert.equal(a.brand,null);
});
test('separa fixação de micro inversor e reconhece conjuntos explícitos de laje e mini trilho',()=>{
 for(const [description,sets,capacity] of [
  ['KIT TELHADO CERAMICO | CCM | 4 MÓDULOS',2,4],
  ['KIT LAJE | SOLAR GROUP | 1 MODULO',8,1],
  ['KIT MINI-TRILHO 400MM | PRATYC | 4 MÓDULOS',2,4],
  ['KIT ESTRUTURA SOLO PERSONALIZADA | CCM | 1MÓDULO',8,1]
 ]){
  const a=analyzeKitStructure({payload:{placas:8,componentesIncluidos:[
   sets+' × '+description,'2 × KIT FIXAÇÃO DE MICRO INVERSOR | CCM'
  ]}});
  assert.equal(a.capacityPerSet,capacity);assert.equal(a.totalCapacity,8);
  assert.ok(!a.warnings.some(x=>x.includes('diferentes itens')));
 }
 const a=analyzeKitStructure({payload:{placas:4,componentesIncluidos:['1 × KIT FIXAÇÃO DE MICRO INVERSOR | CCM']}});
 assert.equal(a.totalCapacity,null);
});
