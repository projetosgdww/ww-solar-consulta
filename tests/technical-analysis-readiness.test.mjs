import test from 'node:test';import assert from 'node:assert/strict';
import {assessCatalogKit,auditCatalogKits} from '../technical-analysis/kit-readiness.mjs';
const real={id:'SOLPLANET-60KW-78740-PRATYC',title:'Kit 78,74 kWp',kind:'kit',active:true,approved:true,
 payload:{placas:127,moduloWp:620,potenciaKwp:78.74,moduloFabricante:'SOLAR N PLUS',inversor:'Solplanet ASW 60 kW (LTG3), trifásico 380 V, 5 MPPT, AFCI',quantidadeInversores:1,somenteCotacao:true,fixacao:'Estrutura solo PRATYC para 8 módulos',componentesIncluidos:['127 × módulo Solar N Plus 620 W N-Type bifacial, frame de fibra de vidro','1 × inversor Solplanet ASW 60 kW (LTG3)','16 × kit estrutura de solo PRATYC para 8 módulos']}};
test('document-backed Solplanet classified preliminarily, never as approved',()=>{const a=assessCatalogKit(real);assert.equal(a.status,'preliminary');assert.equal(a.structure,'sufficient');assert.equal(a.quoteOnly,true);assert.match(a.requirements.join(' '),/montagem parcial/);});
test('future modules and inverters become pending rather than inherit unrelated specifications',()=>{const unknown=structuredClone(real);unknown.id='NEW';unknown.payload.moduloFabricante='NOVA MARCA';unknown.payload.inversor='Inversor NOVO 8 kW (X-01)';assert.equal(assessCatalogKit(unknown).status,'missing_documents');assert.match(assessCatalogKit(unknown).requirements.join(' '),/NOVA MARCA/);});
test('microinverters audit their documented capacity and missing limits',()=>{
 const x=structuredClone(real);
 x.payload.inversor='2 × Rockcore 2,5 kW (MI2S-2500Q), 2 MLPE';
 x.payload.quantidadeInversores=2;
 const audit=assessCatalogKit(x);
 assert.equal(audit.status,'mlpe');
 assert.equal(audit.layoutStatus,'micro');
 assert.match(audit.requirements.join(' '),/119 módulo\(s\) além das entradas/);
 assert.match(audit.requirements.join(' '),/curto-circuito admissível por entrada/);
});
test('invalid rated DC and missing data fail closed',()=>{const x=structuredClone(real);x.payload.potenciaKwp=99;assert.equal(assessCatalogKit(x).status,'invalid');});
test('audits all rows on each load, counts unique module family and quote-only separately',()=>{const x=structuredClone(real);x.payload.moduloFabricante='NOVA MARCA';x.payload.inversor='NOVO 8 kW';const a=auditCatalogKits([real,x]);assert.equal(a.counts.total,2);assert.equal(a.counts.quoteOnly,2);assert.equal(a.counts.preliminary,1);assert.equal(a.counts.missing_documents,1);assert.equal(a.moduleFamilies.length,2);});

test('readiness labels do not claim missing PDF when candidates are present but unvalidated',()=>{
 const ordinary=structuredClone(real);ordinary.payload.inversor='Auxsol 15 kW (TL-G3), trifásico 380 V';
 const x=assessCatalogKit(ordinary);
 assert.equal(x.status,'missing_documents');assert.equal(x.label,'Dados técnicos a validar');
 assert.ok(x.requirements.some(t=>t.includes('Vincular e validar')&&t.includes('Base Técnica WW')));
 const mlpe=structuredClone(real);mlpe.payload.inversor='Deye 2,25 kW SUN-M225G4 (4 MLPE)';
 assert.equal(assessCatalogKit(mlpe).label,'MLPE: validação técnica pendente');
});
