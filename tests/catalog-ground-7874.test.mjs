import test from 'node:test';
import assert from 'node:assert/strict';
import {autoEngineeringForKit} from '../technical-analysis/auto-engineering.mjs';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';
import {buildWiringDiagramModel} from '../technical-analysis/wiring-diagram-model.mjs';

const kit=inversor=>({payload:{
 placas:127,moduloWp:620,moduloFabricante:'Ronma Solar',inversor,
 fixacao:'CCM solo monoposte, 8 módulos (860007410)',
 componentesIncluidos:[
  '127 × módulo Ronma Solar 620 W N-type bifacial, frame compósito V1',
  '2 × inversor '+inversor,
  '16 × kit estrutura solo CCM monoposte para 8 módulos, ERP 860007410 (inclui trilhos CCM-H3)'
 ]
}});
test('AUXSOL comercial gera dois diagramas completos e mantém os limites',()=>{
 const e=autoEngineeringForKit(kit('2 × AUXSOL 30 kW TL-G2'));
 assert.equal(e.inverter.model,'ASN-30TL-G2');
 assert.equal(e.status,'preliminary_unvalidated');
 assert.deepEqual(e.layout.units.map(u=>u.layout.totalModules),[64,63]);
 assert.equal(e.layout.units.reduce((n,u)=>n+buildWiringDiagramModel(u.layout).totalModules,0),127);
});
test('Solplanet comercial mostra o cenário e a divergência de potência da ficha',()=>{
 const e=autoEngineeringForKit(kit('2 × Solplanet ASW 30 kW LT-G3'));
 assert.equal(e.inverter.model,'ASW30K-LT-G3');
 assert.equal(e.status,'constraint_exceeded');
 assert.ok(e.layout.alerts.some(x=>x.includes('Potência')));
 assert.equal(e.layout.units.reduce((n,u)=>n+buildWiringDiagramModel(u.layout).totalModules,0),127);
});
test('CCM 860007410 compara dimensões e conserva a ressalva de montagem',()=>{
 const a=analyzeKitStructure(kit('2 × AUXSOL 30 kW TL-G2'));
 assert.equal(a.reference.capacityPerSet,8);
 assert.equal(a.totalCapacity,128);
 assert.equal(a.withinNominalEnvelope,true);
 assert.ok(a.warnings.some(x=>x.includes('fixação')));
});
test('outro ERP não herda referência CCM',()=>{
 const r=kit('2 × AUXSOL 30 kW TL-G2');
 r.payload.fixacao=r.payload.fixacao.replace('860007410','860007411');
 r.payload.componentesIncluidos[2]=r.payload.componentesIncluidos[2].replace('860007410','860007411');
 assert.equal(analyzeKitStructure(r).reference,null);
});
