import test from 'node:test';import assert from 'node:assert/strict';
import {autoEngineeringForKit} from '../technical-analysis/auto-engineering.mjs';
import {buildWiringDiagramModel} from '../technical-analysis/wiring-diagram-model.mjs';
const row={payload:{placas:127,moduloWp:620,moduloFabricante:'SOLAR N PLUS',quantidadeInversores:1,inversor:'Solplanet ASW 60 kW (LTG3), trifásico 380 V, 5 MPPT, AFCI',fixacao:'Solo PRATYC',componentesIncluidos:['127 × módulo Solar N Plus 620 W N-Type bifacial, frame de fibra de vidro','1 × inversor Solplanet ASW 60 kW (LTG3)','2 × string box Clamper 6E/6S DC 1040 V','16 × kit estrutura de solo PRATYC para 8 módulos']}};
test('drawing derives 7 strings / 127 modules from computed five-MPPT layout',()=>{const e=autoEngineeringForKit(row),d=buildWiringDiagramModel(e.layout);assert.equal(d.totalModules,127);assert.equal(d.totalStrings,7);assert.deepEqual(d.rows.map(r=>[r.mppt,r.strings.length,r.modules]),[[1,1,18],[2,1,18],[3,1,19],[4,2,36],[5,2,36]]);});
test('drawing cannot hide an inconsistent or duplicate electrical arrangement',()=>{const x=autoEngineeringForKit(row).layout;assert.throws(()=>buildWiringDiagramModel({...x,totalModules:128}),/não corresponde/);assert.throws(()=>buildWiringDiagramModel({...x,strings:8}),/não corresponde/);assert.throws(()=>buildWiringDiagramModel({...x,mppts:[x.mppts[0],x.mppts[0]]}),/inválido/);});

import {mpptRowLabel} from '../technical-analysis/wiring-visual.mjs';
test('SVG labels use numeric string counts, never object stringification',()=>{const layout=autoEngineeringForKit(row).layout;const d=buildWiringDiagramModel(layout);assert.equal(mpptRowLabel(d.rows[0]),'1 string · 18 módulos');assert.equal(mpptRowLabel(d.rows[4]),'2 strings · 36 módulos');assert.equal(mpptRowLabel(d.rows[0]).includes('[object Object]'),false);});

test('127 módulos e dois GoodWe SDT-C30 mantêm MPPTs e strings por inversor',()=>{
 const kit={payload:{placas:127,moduloWp:620,moduloFabricante:'Solar N Plus',quantidadeInversores:2,
  inversor:'INVERSOR GOODWE GW30KW (SDT-C30) TRIFÁSICO 380V (2 MPPT) C/ AFCI',
  componentesIncluidos:['127 × SOLAR N PLUS | 620W N-TYPE BIFACIAL | FRAME DE FIBRA DE VIDRO',
   '2 × INVERSOR GOODWE GW30KW (SDT-C30) TRIFÁSICO 380V (2 MPPT) C/ AFCI']}};
 const result=autoEngineeringForKit(kit);
 assert.equal(result.inverter.model,'GW30K-SDT-C30');
 assert.equal(result.status,'preliminary_unvalidated');
 assert.throws(()=>buildWiringDiagramModel(result.layout),/cada inversor/);
 assert.deepEqual(result.layout.units.map(u=>u.layout.totalModules),[64,63]);
 for(const unit of result.layout.units){
  const diagram=buildWiringDiagramModel(unit.layout);
  assert.equal(diagram.rows.length,2);
  assert.deepEqual(diagram.rows.map(r=>r.mppt),[1,2]);
  assert.equal(diagram.rows.reduce((n,r)=>n+r.modules,0),unit.layout.totalModules);
  for(const m of unit.layout.mppts){
   assert.ok(m.strings<=2);
   assert.ok(m.vocCold<=1100&&m.impTotal<=m.maxImp&&m.iscTotal<=m.maxIsc);
  }
 }
 const other=structuredClone(kit);
 other.payload.inversor='INVERSOR GOODWE GW30KW (SDT-30) TRIFÁSICO 380V (3 MPPT)';
 assert.notEqual(autoEngineeringForKit(other)?.inverter?.model,'GW30K-SDT-C30');
});

test('kits de dois inversores de 30 kW mostram unidades e limites da variante',()=>{
 const cases=[
  ['Auxsol','ASN-30TL-G2','preliminary_unvalidated'],
  ['Solplanet','ASW30K-LT-G3','constraint_exceeded'],
  ['Sungrow','SG30CX-P2','constraint_exceeded']
 ];
 for(const [brand,model,status] of cases){
  for(const elite of [false,true]){
   const module=elite?'PAINEL ELITE 620W (ET-NR66TBH620GL)':'SOLAR N PLUS | 620W N-TYPE BIFACIAL | FRAME DE FIBRA DE VIDRO';
   const result=autoEngineeringForKit({payload:{placas:127,moduloWp:620,moduloFabricante:elite?'Elite':'Solar N Plus',
    inversor:brand+' | '+model+' | 2 × 30 kW | Trifásico 380 V',
    componentesIncluidos:['127 × '+module,'2 × '+brand+' | '+model+' | 2 × 30 kW | Trifásico 380 V']}});
   assert.equal(result.inverter.model,model);assert.equal(result.status,status);
   assert.deepEqual(result.layout.units.map(u=>u.layout.totalModules),[64,63]);
   for(const u of result.layout.units)assert.equal(buildWiringDiagramModel(u.layout).rows.length,3);
   if(status==='constraint_exceeded')assert.ok(result.layout.alerts.some(a=>a.includes(brand==='Solplanet'?'Potência':'corrente')));
   if(elite)assert.equal(result.moduleCandidates.length,2);
  }
 }
});

test('Auxsol comercial de 3 MPPT não confunde outra geração',()=>{
 const kit={payload:{placas:127,moduloWp:620,moduloFabricante:'Solar N Plus',
  inversor:'INVERSOR AUXSOL 30KW (TL-G2) TRIFÁSICO 380V (3 MPPT) C/ AFCI',
  componentesIncluidos:['127 × SOLAR N PLUS 620W N-TYPE BIFACIAL FRAME DE FIBRA DE VIDRO',
   '2 × INVERSOR AUXSOL 30KW (TL-G2) TRIFÁSICO 380V (3 MPPT) C/ AFCI']}};
 assert.equal(autoEngineeringForKit(kit).inverter.model,'ASN-30TL-G2');
 kit.payload.inversor=kit.payload.inversor.replace('3 MPPT','2 MPPT');
 assert.notEqual(autoEngineeringForKit(kit)?.inverter?.model,'ASN-30TL-G2');
});

const kit3600 = (inversor) => ({payload:{
 placas:6,moduloWp:600,potenciaKwp:3.6,moduloFabricante:'PULLING ENERGY',
 tipoModulo:'N-Type bifacial 600 W',quantidadeInversores:1,inversor,
 componentesIncluidos:['6 módulos PULLING ENERGY 600 W','1 inversor(es)']
}});

test('6-module Fotus variants build diagrams using their own inverter and documentary limits',()=>{
 const cases=[
  ['Deye 3 kW (G05P1-EU-CM1)','SUN-3K-G05P1-EU-CM1',20,'preliminary_unvalidated'],
  ['Auxsol 3 kW (SL)','ASN-3SL',18,'preliminary_unvalidated'],
  ['Solis 3 kW (S6-GR1P-M)','S6-GR1P3K-M',14,'constraint_exceeded']
 ];
 for(const [description,model,curr,status] of cases){
  const result=autoEngineeringForKit(kit3600(description));
  assert.equal(result.status,status);
  assert.equal(result.inverter.model,model);
  assert.equal(result.layout.mppts[0].maxImp,curr);
  assert.equal(result.moduleCandidates.length,3);
  const diagram=buildWiringDiagramModel(result.layout);
  assert.deepEqual(diagram.rows.map(r=>[r.mppt,r.strings.length,r.modules]),[[1,1,6]]);
 }
 const deye=autoEngineeringForKit(kit3600(cases[0][0]));
 assert.match(deye.inverter.document,/datasheet BR de 13\/11\/2026/);
 assert.deepEqual(deye.layout.alerts,[]);
 const solis=autoEngineeringForKit(kit3600(cases[2][0]));
 assert.ok(solis.layout.alerts.some(a=>a.includes('corrente de operação acima')));
});

test('a two-MPPT kit uses its own inputs and a restricted scenario retains its limits',()=>{
 const auxsol=autoEngineeringForKit(kit3600('Auxsol 5 kW (SL-G2)'));
 assert.deepEqual(buildWiringDiagramModel(auxsol.layout).rows.map(r=>r.modules),[3,3]);
 const solplanet=autoEngineeringForKit(kit3600('Solplanet ASW 5 kW (S-G2)'));
 assert.equal(solplanet.status,'constraint_exceeded');
 assert.deepEqual(buildWiringDiagramModel(solplanet.layout).rows.map(r=>r.modules),[3,3]);
 assert.ok(solplanet.layout.mppts.every(m=>m.impTotal>m.maxImp));
});

test('datasheet-only current comparison does not add invented bifacial or short-circuit factors',()=>{
 const ronma={payload:{placas:6,moduloWp:620,moduloFabricante:'RONMA SOLAR',tipoModulo:'N-Type bifacial frame compósito',quantidadeInversores:1,
  inversor:'Auxsol 3 kW (SL)',componentesIncluidos:['6 × módulo RONMA SOLAR 620 W bifacial frame compósito','1 × inversor Auxsol 3 kW (SL)']}};
 const r=autoEngineeringForKit(ronma);
 assert.equal(r.layout.mppts[0].impTotal,14.99);
 assert.equal(r.layout.mppts[0].iscTotal,15.91);
 assert.match(r.layout.bifacialScenario,/apenas pelos valores STC/);
 const pulling=autoEngineeringForKit(kit3600('Auxsol 3 kW (SL)'));
 assert.equal(pulling.layout.mppts[0].impTotal,16.05);
 assert.equal(pulling.layout.mppts[0].iscTotal,17.04);
 assert.equal(pulling.layout.designShortFactor,undefined);
});

test('other hardware variants do not inherit an inverter profile from the same power or model prefix',()=>{
 assert.equal(autoEngineeringForKit(kit3600('Deye 3 kW (G05P1-EU-AM1)')),null);
 assert.equal(autoEngineeringForKit(kit3600('Auxsol 3 kW (ASN-3SL-G2)')),null);
 assert.equal(autoEngineeringForKit(kit3600('Solis 3 kW (S6-GR1P3K-M 16 A)')),null);
});

test('microinverter diagrams allocate physical ports per unit, including free and unconfirmed inputs',()=>{
 const deye=kit3600('2 × Deye 2,25 kW (SUN-M225G4-EU-Q0-I)');
 deye.payload.quantidadeInversores=2;
 const study=autoEngineeringForKit(deye);
 assert.equal(study.layout,undefined);
 assert.deepEqual(study.microLayout.units,[{unit:1,modules:3},{unit:2,modules:3}]);
 assert.equal(study.microLayout.freeInputs,2);
 assert.equal(study.status,'micro_preliminary');
 assert.ok(study.microLayout.ranges.isc[1]<=study.micro.maxIsc);
 const rockcore=autoEngineeringForKit(kit3600('Rockcore 2,5 kW (MI2S-2500Q)'));
 assert.equal(rockcore.micro.mppts,null);
 assert.equal(rockcore.micro.maxIsc,null);
 assert.equal(rockcore.microLayout.unassignedModules,2);
 assert.ok(rockcore.microLayout.pending.some(note=>note.includes('curto-circuito')));
 assert.ok(rockcore.microLayout.pending.some(note=>note.includes('agrupamento das entradas por MPPT')));
 const tsun=kit3600('TSUNESS 3 kW (TSOL-MX3000D)');
 tsun.payload.placas=4;
 const tsunStudy=autoEngineeringForKit(tsun);
 assert.equal(tsunStudy.micro.mppts,3);
 assert.equal(tsunStudy.microLayout.inputsPerUnit,6);
 assert.equal(tsunStudy.microLayout.freeInputs,2);
});

test('generic Deye 7.3 kW requires its exact datasheet before distributing strings',()=>{
 const kit=kit3600('Deye 7,3 kW, on-grid monofásico 220 V, 2 MPPT');
 assert.equal(autoEngineeringForKit(kit),null);
 kit.payload.componentesIncluidos[1]='1 inversor Deye 7,3 kW [SOO-665373]';
 const study=autoEngineeringForKit(kit);
 assert.equal(study.inverter.model,'SUN-7.3K-G05P1-EU-CM2');
 assert.equal(study.inverter.mppts,2);
 assert.equal(study.layout,null);
 assert.match(study.reason,/Vincular o datasheet/);
});

test('múltiplos inversores mantêm estudos e diagramas independentes por unidade',()=>{
 const multi={payload:{placas:10,moduloWp:620,moduloFabricante:'SOLAR N PLUS',quantidadeInversores:2,
  inversor:'INVERSOR GOODWE GW6KW (DNS-G40) MONOFASICO 220V (2 MPPT)',
  componentesIncluidos:['10 × SOLAR N PLUS 620W FRAME DE FIBRA DE VIDRO','2 × INVERSOR GOODWE GW6KW (DNS-G40) MONOFASICO 220V (2 MPPT)']}};
 const e=autoEngineeringForKit(multi);
 assert.equal(e.status,'preliminary_unvalidated');
 assert.equal(e.layout.units.length,2);
 assert.equal(e.layout.totalModules,10);
 assert.equal(e.layout.mppts.reduce((n,x)=>n+x.modules,0),10);
 for(const unit of e.layout.units){
  const diagram=buildWiringDiagramModel(unit.layout);
  assert.equal(diagram.totalModules,5);
  assert.ok(unit.layout.mppts.every(x=>x.impTotal<=x.maxImp&&x.iscTotal<=x.maxIsc));
 }
 assert.deepEqual(e.layout.mppts.map(x=>x.mppt),[1,2,3,4]);
});
test('divisão entre inversores sem distribuição válida fica pendente',()=>{
 const multi={payload:{placas:60,moduloWp:620,moduloFabricante:'SOLAR N PLUS',quantidadeInversores:2,
  inversor:'GoodWe 6 kW (DNS-G40)',componentesIncluidos:['60 × SOLAR N PLUS 620W FRAME DE FIBRA DE VIDRO','2 × inversores']}};
 const e=autoEngineeringForKit(multi);
 assert.equal(e.layout,null);assert.equal(e.status,'needs_configuration');
 assert.match(e.reason,/inversores/);
});
