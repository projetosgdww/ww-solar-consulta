import test from 'node:test';
import assert from 'node:assert/strict';
import {readFotusCatalog,wwReference,WW_IDS,PUBLIC_FOTUS_COUNT,EXTRA_WW_CODES} from '../technical-analysis/fotus-catalog.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
const items=[...WW_IDS.slice(0,PUBLIC_FOTUS_COUNT-4),...Object.keys(EXTRA_WW_CODES)].map(id=>({id,kind:'kit',title:'Referência',active:true,approved:false,price:1000,payload:{statusHomologacao:'CANDIDATO_STC',placas:4,moduloWp:620,potenciaKwp:2.48,moduloFabricante:'Solar N Plus',inversor:'INVERSOR GOODWE GW5KW (DNS-G40)',tipoRede:'Monofásico',fixacao:'Cerâmico',componentesIncluidos:['4 × SOLAR N PLUS 620W','1 × INVERSOR GOODWE GW5KW (DNS-G40)','1 × KIT TELHADO CERAMICO']}}));
test('referências únicas e propostas preservam preço e composição',async()=>{
 const rows=await readFotusCatalog(async()=>Response.json({status:'HOMOLOGACAO',count:items.length,items}));
 assert.equal(rows.length,1637);assert.equal(new Set(rows.map(r=>wwReference(r.id))).size,1637);
 for(const row of rows){const review=reviewImportedKit(row);assert.equal(review.priceCents,100000);assert.equal(review.suggestions.inverterCount,1);assert.equal(review.suggestions.inverterKw,5);}
 assert.equal(items[0].approved,false);
});
test('rejeita catálogo incompleto ou duplicado',async()=>{
 await assert.rejects(()=>readFotusCatalog(async()=>Response.json({status:'HOMOLOGACAO',count:1,items:items.slice(0,1)})));
 const bad=items.slice();bad[1]=bad[0];
 await assert.rejects(()=>readFotusCatalog(async()=>Response.json({status:'HOMOLOGACAO',count:bad.length,items:bad})));
});

import {findInverterProfile} from '../technical-analysis/electrical-profiles.mjs';
import {autoEngineeringForKit} from '../technical-analysis/auto-engineering.mjs';
test('reconhece prefixo comercial do inversor Solplanet sem confundir variantes',()=>{
 const label='INVERSOR SOLPLANET ASW 5KW (S-G2) MONOFÁSICO 220V (2 MPPT) C/AFCI -';
 assert.equal(findInverterProfile(label,'SOLPLANET',5)?.model,'ASW5000-S-G2');
 assert.equal(findInverterProfile('INVERSOR SOLPLANET ASW 5KW (S-G3) MONOFÁSICO','SOLPLANET',5),null);
 const row={payload:{placas:10,moduloWp:620,potenciaKwp:6.2,moduloFabricante:'Solar N Plus',tipoModulo:'SP-N16B/132HG620W',modeloModulo:'SP-N16B/132HG620W',inversor:label,quantidadeInversores:1,componentesIncluidos:['1 × '+label]}};
 const study=autoEngineeringForKit(row);
 assert.equal(study?.inverter?.model,'ASW5000-S-G2');
 assert.ok(study.layout);
});
test('normaliza separadores e códigos comerciais preservando a variante',()=>{
 assert.equal(findInverterProfile('SOLPLANET | ASW 3KW (S-G2) | MONOFÁSICO','SOLPLANET',3)?.model,'ASW3000-S-G2');
 assert.equal(findInverterProfile('INVERSOR GOODWE GW6KW (DNS-G40) MONOFASICO','GOODWE',6)?.model,'GW6K-DNS-G40');
 assert.equal(findInverterProfile('INVERSOR GOODWE GW5KW (DNS-G40) MONOFASICO','GOODWE',5)?.model,'GW5K-DNS-G40');
 assert.equal(findInverterProfile('GOODWE | 3.3KW | GW3300 XS-30 | MONOFÁSICO','GOODWE',3.3)?.model,'GW3300-XS-30');
 assert.equal(findInverterProfile('INVERSOR SOLPLANET ASW 9.1KW (S) MONOFÁSICO','SOLPLANET',9.1)?.model,'ASW9100-S');
 assert.equal(findInverterProfile('INVERSOR GOODWE GW6KW (DNS-G30) MONOFASICO','GOODWE',6),null);
});
test('Sungrow L2 usa limites por MPPT e rejeita variante divergente',()=>{
 for(const [kw,mppts,dc] of [[5,2,7500],[6,2,9000],[7.5,3,11250],[10,3,15000]]){
  const label='INVERSOR SUNGROW '+kw+'KW (SG-RS-L2) MONOFÁSICO 220V ('+mppts+' MPPT) C/ AFCI -';
  const p=findInverterProfile(label,'SUNGROW',kw);
  assert.equal(p?.maxDcW,dc);assert.equal(p?.dcPowerRecommended,true);
  assert.deepEqual(p?.mpptMaxImp,Array(mppts).fill(20));
  assert.deepEqual(p?.mpptMaxIsc,Array(mppts).fill(25));
  assert.equal(findInverterProfile(label.replace('('+mppts+' MPPT)','(4 MPPT)'),'SUNGROW',kw),null);
  assert.equal(findInverterProfile(label.replace('SG-RS-L2','SG-RS-L3'),'SUNGROW',kw),null);
 }
});
test('Auxsol usa limites documentados por MPPT com revisão explícita',()=>{
 const label='INVERSOR AUXSOL 7.3KW (SL-G2-PRO) MONOFÁSICO 220V (2 MPPT) C/ AFCI -';
 const p=findInverterProfile(label,'AUXSOL',7.3);
 assert.equal(p?.model,'ASN-7.3SL-G2-PRO');assert.equal(p?.maxDcW,14600);
 assert.deepEqual(p?.mpptMaxImp,[32,18]);assert.deepEqual(p?.mpptMaxIsc,[40,23]);
 assert.deepEqual(p?.stringsByMppt,[2,1]);assert.ok(p.configurationNote);
 assert.ok(p.documentUrl.startsWith('https://www.auxsol.com/'));
 assert.equal(findInverterProfile(label.replace('SL-G2-PRO','SL-G2'),'AUXSOL',7.3),null);
 const q=findInverterProfile('INVERSOR AUXSOL 10.5KW (SL-G2) MONOFÁSICO 220V (2 MPPT)','AUXSOL',10.5);
 assert.equal(q?.maxDcW,21000);assert.equal(q?.mpptMaxV,520);
 assert.deepEqual(q?.mpptMaxImp,[32,20]);assert.deepEqual(q?.mpptMaxIsc,[40,25]);
 assert.equal(findInverterProfile(label.replace('(2 MPPT)','(3 MPPT)'),'AUXSOL',7.3),null);
 assert.equal(findInverterProfile('INVERSOR SOLPLANET ASW 4KW (S-G2) MONOFÁSICO','SOLPLANET',4)?.model,'ASW4000-S-G2');
 assert.equal(findInverterProfile('INVERSOR GOODWE 3.3KW (GW3300 XS-30) MONOFÁSICO','GOODWE',3.3)?.model,'GW3300-XS-30');
});

test('referências dos quatro kits de solo coincidem com o catálogo público',()=>{
 assert.equal(wwReference('FOTUS-7812-AUXSOL-30X2'),'WW-002335');
 assert.equal(wwReference('FOTUS-7812-SOLPLANET-60'),'WW-002336');
 assert.equal(wwReference('FOTUS-7812-GOODWE-30X2'),'WW-002337');
 assert.equal(wwReference('FOTUS-7812-SUNGROW-30X2'),'WW-002338');
});
