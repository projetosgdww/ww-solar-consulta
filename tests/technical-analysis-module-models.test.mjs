import test from 'node:test';import assert from 'node:assert/strict';
import {resolveModuleModel} from '../technical-analysis/module-identification.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
const row=(manufacturer,wp,type,extra={})=>({id:'FOTUS-'+wp,kind:'kit',title:'Kit',price:1000,active:true,approved:true,payload:{
 placas:4,moduloWp:wp,potenciaKwp:4*wp/1000,moduloFabricante:manufacturer,tipoModulo:type,inversor:'Deye 3 kW (G05P1-EU-CM1)',quantidadeInversores:1,
 fixacao:'Telhado cerâmico CCM para 4 módulos',componentesIncluidos:['4 módulos '+manufacturer+' '+wp+' W N-Type bifacial, 72 células, moldura de fibra de vidro','1 inversor Deye 3 kW','1 kit telhado cerâmico CCM para 4 módulos'],...extra}});
test('PULLING ENERGY 600 W bifacial auto-fills registered candidate but never certifies variant',()=>{
 const r=reviewImportedKit(row('PULLING ENERGY',600,'600 W N-Type bifacial'));
 assert.match(r.suggestions.moduleModel,/PU600DNM101/);assert.match(r.suggestions.moduleModel,/confirmar/);
 assert.equal(r.moduleIdentity.confidence,'candidate');assert.match(r.moduleIdentity.url,/registro.inmetro.gov.br/);
 assert.equal(r.engineering,null);assert.equal(r.readiness.status,'missing_documents');
});
test('a declared supplier part number always overrides any inferred candidate',()=>{
 const r=reviewImportedKit(row('PULLING ENERGY',600,'600 W N-Type bifacial',{modeloModulo:'PU600DNM101-V2'}));
 assert.equal(r.suggestions.moduleModel,'PU600DNM101-V2');assert.equal(r.moduleIdentity.confidence,'declared');
});
test('unverified other brand and 630W do not get false PU600 code',()=>{
 const a=resolveModuleModel(row('PULLING ENERGY',630,'630 W N-Type bifacial').payload);
 assert.equal(a.code,null);assert.match(a.model,/código pendente/);
 const b=resolveModuleModel(row('ZNSHINE',600,'N-Type monofacial').payload);
 assert.equal(b.code,null);assert.ok(!b.model.includes('PU600DNM101'));
});
test('existing document-backed Solar N Plus 620 W model association remains',()=>{
 const r=resolveModuleModel({...row('SOLAR N PLUS',620,'620 W N-Type bifacial').payload,
 componentesIncluidos:['4 × módulo Solar N Plus 620 W N-Type bifacial, frame de fibra de vidro']});
 assert.equal(r.model,'SP-N16B/132HG620W');assert.equal(r.confidence,'associated');
});
test('partial kit names are not silently treated as certified model codes',()=>{
 const a=resolveModuleModel({moduloFabricante:'PULLING ENERGY',moduloWp:600,tipoModulo:'N-Type bifacial'});
 assert.equal(a.confidence,'candidate');
 const b=resolveModuleModel({moduloFabricante:'PULLING ENERGY',moduloWp:600,tipoModulo:'monofacial'});
 assert.equal(b.confidence,'commercial');assert.equal(b.code,null);
});
