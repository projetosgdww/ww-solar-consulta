import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
function kit(id,n,wp,inversor,qtd=1){return {id,kind:'kit',title:'Kit de teste',price:10000,active:true,approved:true,payload:{placas:n,moduloWp:wp,potenciaKwp:n*wp/1000,moduloFabricante:'TSUN',tipoModulo:`Módulo TSUN ${wp} W N-Type bifacial`,inversor,tipoRede:'Monofásica 220 V',fixacao:'Cerâmica',componentesIncluidos:[`${n} × Módulo TSUN ${wp} W N-Type bifacial`,`${qtd} × ${inversor}`,'1 × fixação cerâmica para 4 módulos','4 × perfil','2 × par MC4','1 × cabo preto','1 × cabo vermelho']}}}
test('SOOLLAR 600 e micro Deye usam as fichas corretas',()=>{
 const r=reviewImportedKit(kit('WW-SOO-001',4,600,'Microinversor Deye S2.25K-G4 220 V'));
 assert.equal(r.engineering.module.model,'RIO600W-144BIF-2278');
 assert.equal(r.engineering.micro.model,'SUN-S225G4-EU-Q0');
 assert.equal(r.engineering.micro.mppts,2);assert.equal(r.engineering.micro.maxImp,16);assert.equal(r.engineering.micro.maxIsc,24);
 assert.equal(r.engineering.microLayout.ranges.vocCold[1],53.3*1.05);
 assert.equal(r.engineering.microLayout.status,'micro_preliminary');
});
test('mesma descrição fora do lote autorizado não recebe associação específica',()=>{
 const r=reviewImportedKit(kit('OUTRO-001',4,600,'Microinversor Deye S2.25K-G4 220 V'));
 assert.equal(r.engineering,null);
});
test('SAJ de 3 kW utiliza limite conservador das versões divergentes',()=>{
 const r=reviewImportedKit(kit('WW-SOO-025',4,600,'Inversor SAJ 3K-R5 mono 220 V'));
 assert.equal(r.engineering.inverter.model,'R5-3K-S1-15');assert.equal(r.engineering.inverter.maxDcW,4500);
 assert.equal(r.engineering.layout.totalModules,4);assert.equal(r.engineering.layout.strings,1);
});
test('microinversor com excesso de módulos apresenta limite excedido',()=>{
 const r=reviewImportedKit(kit('WW-SOO-001',5,600,'Microinversor Deye S2.25K-G4 220 V'));
 assert.equal(r.engineering.status,'micro_constraint_exceeded');assert.equal(r.engineering.microLayout.unassignedModules,1);
});
