import test from 'node:test';
import assert from 'node:assert/strict';
import {autoEngineeringForKit,inferCommercialFields} from '../technical-analysis/auto-engineering.mjs';
import {analyzeKitStructure} from '../technical-analysis/structure-engineering.mjs';
import {equipmentFacts} from '../technical-analysis/customer-technical.mjs';
const kit=(inverter,n=17,count=1,structure='5 × GANCHO PARA MADEIRA COM PERFIL H1 EM PRFV 2,40m (30mm) P/ TELHADOS C/ TELHAS CERÂMICAS')=>({
 payload:{placas:n,moduloWp:615,moduloFabricante:'TCL',potenciaKwp:n*.615,inversor:inverter,fixacao:structure,
 componentesIncluidos:[n+' × PAINEL TCL 615W BIFACIAL N-TYPE TOPCON ALUMÍNIO (HSM-ND66-GR 30MM)',count+' × '+inverter,structure]}
});
for(const [brand,model,kw,mppts] of [
 ['Solplanet','ASW12K-LT-G2-PRO',12,2],['Solplanet','ASW20K-LT-G2-PRO',20,2],
 ['Sungrow','SG15RT-P2',15,2],['Sungrow','SG20RT-P2',20,2]]){
 test(model+' uses documented module and inverter profiles',()=>{
  const row=kit(brand+' | '+model+' | '+kw+' kW | Trifásico 380 V');
  const e=autoEngineeringForKit(row);
  assert.equal(e.module.model,'HSM-ND66-GR615');
  assert.equal(e.module.voc,48.72);assert.equal(e.inverter.model,model);
  assert.equal(e.inverter.mpptMaxImp.length,mppts);
  assert.ok(e.layout);assert.equal(e.layout.mppts.reduce((n,x)=>n+x.modules,0),17);
  assert.ok(e.documentSources.length>=2);
 });
}
test('two units are separated and commercial count is retained',()=>{
 const row=kit('Solplanet | ASW20K-LT-G2-PRO | 2 × 20 kW | Trifásico 380 V',60,2);
 assert.equal(inferCommercialFields(row).inverterCount,2);
 assert.equal(autoEngineeringForKit(row).layout.units.length,2);
});
test('ground table quantity is not mistaken for module count',()=>{
 const row=kit('Solplanet | ASW12K-LT-G2-PRO | 12 kW | Trifásico 380 V',127,1,'8 × MESA SOLO 16 PAINEIS 30MM - PRFV - 35m/s - SOU ENERGY');
 const a=analyzeKitStructure(row);
 assert.equal(a.installation,'Solo');assert.equal(a.suppliedSets,8);
 assert.equal(a.capacityPerSet,16);assert.equal(a.totalCapacity,128);assert.equal(a.remainingPositions,1);
 assert.equal(a.manual,null);
});
test('roof hooks do not imply capacity per set',()=>{
 const a=analyzeKitStructure(kit('Solplanet | ASW12K-LT-G2-PRO | 12 kW | Trifásico 380 V'));
 assert.equal(a.installation,'Cobertura');assert.equal(a.fixationItems[0].quantity,5);
 assert.equal(a.totalCapacity,null);assert.equal(a.moduleDimensions.lengthMm,2382);
});
test('unknown variants remain pending',()=>{
 const e=autoEngineeringForKit(kit('Solplanet | ASW12K-LT-G2.5 | 12 kW | Trifásico 380 V'));
 assert.ok(!e?.layout);
});
test('TCL 615 W and Solplanet 12 kW use independent MPPTs when feasible',()=>{
 const row=kit('Solplanet | ASW12K-LT-G2-PRO | 12 kW | Trifásico 380 V');
 const e=autoEngineeringForKit(row);
 assert.equal(e.status,'preliminary_unvalidated');
 assert.equal(e.layout.strings,2);
 assert.deepEqual(e.layout.mppts.map(x=>x.modulesPerString).sort((a,b)=>a-b),[8,9]);
 assert.ok(e.layout.mppts.every(x=>x.strings===1&&x.impTotal<=x.maxImp&&x.iscTotal<=x.maxIsc));
});
