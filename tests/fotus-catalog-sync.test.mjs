import test from 'node:test';
import assert from 'node:assert/strict';
import {readFotusCatalog,wwReference,WW_IDS} from '../technical-analysis/fotus-catalog.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
const items=WW_IDS.map(id=>({id,kind:'kit',title:'Referência',active:true,approved:false,price:1000,payload:{statusHomologacao:'CANDIDATO_STC',placas:4,moduloWp:620,potenciaKwp:2.48,moduloFabricante:'Solar N Plus',inversor:'INVERSOR GOODWE GW5KW (DNS-G40)',tipoRede:'Monofásico',fixacao:'Cerâmico',componentesIncluidos:['4 × SOLAR N PLUS 620W','1 × INVERSOR GOODWE GW5KW (DNS-G40)','1 × KIT TELHADO CERAMICO']}}));
test('referências únicas e propostas preservam preço e composição',async()=>{
 const rows=await readFotusCatalog(async()=>Response.json({status:'HOMOLOGACAO',count:items.length,items}));
 assert.equal(rows.length,2334);assert.equal(new Set(rows.map(r=>wwReference(r.id))).size,2334);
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
