import test from 'node:test';import assert from 'node:assert/strict';
import {resolveModuleModel} from '../technical-analysis/module-identification.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
const row=(manufacturer,wp,type,extra={})=>({id:'FOTUS-'+wp,kind:'kit',title:'Kit',price:1000,active:true,approved:true,payload:{
 placas:4,moduloWp:wp,potenciaKwp:4*wp/1000,moduloFabricante:manufacturer,tipoModulo:type,inversor:'Deye 3 kW (G05P1-EU-CM1)',quantidadeInversores:1,
 fixacao:'Telhado cerâmico CCM para 4 módulos',componentesIncluidos:['4 módulos '+manufacturer+' '+wp+' W N-Type bifacial, 72 células, moldura de fibra de vidro','1 inversor Deye 3 kW','1 kit telhado cerâmico CCM para 4 módulos'],...extra}});
test('Pulling Energy 600 W bifacial with a fiberglass frame still requires the exact variant',()=>{
 const r=reviewImportedKit(row('PULLING ENERGY',600,'600 W N-Type bifacial'));
 assert.match(r.suggestions.moduleModel,/código pendente/);
 assert.equal(r.moduleIdentity.code,null);
 assert.equal(r.moduleIdentity.confidence,'commercial');
 assert.match(r.moduleIdentity.source,/PU600DNM101.*PU600DNM102/);
 assert.equal(r.engineering.module,undefined);
 assert.deepEqual(r.engineering.moduleCandidates.map(x=>x.model),['PU600DNM101','PU600DNM102']);
 assert.equal(r.engineering.layout.strings,1);assert.equal(r.engineering.layout.totalModules,4);
});
test('a declared supplier part number always overrides any inferred candidate',()=>{
 const r=reviewImportedKit(row('PULLING ENERGY',600,'600 W N-Type bifacial',{modeloModulo:'PU600DNM101-V2'}));
 assert.equal(r.suggestions.moduleModel,'PU600DNM101-V2');assert.equal(r.moduleIdentity.confidence,'declared');
});
test('Pulling Energy 630 W lists its documentary options without defaulting to a code',()=>{
 const a=resolveModuleModel(row('PULLING ENERGY',630,'630 W N-Type bifacial').payload);
 assert.equal(a.code,null);assert.match(a.model,/código pendente/);
 assert.match(a.source,/PU630DNG12R.*PU630SNM102/);
});
test('Pulling Energy 630 W associates the bifacial fiberglass datasheet when the efficiency also matches',()=>{
 const kit=row('PULLING ENERGY',630,'630 W N-Type bifacial · fibra de vidro · 23,3%');
 kit.payload.componentesIncluidos.push('4 × trilho de alumínio');
 const exact=resolveModuleModel(kit.payload);
 assert.equal(exact.code,'PU630DNG12R');
 assert.equal(exact.confidence,'associated');
 assert.match(exact.source,/860006159/);
 const originalModuleLine=kit.payload.componentesIncluidos[0];
 kit.payload.componentesIncluidos[0]='4 × módulo Pulling Energy 630 W bifacial, moldura de alumínio';
 assert.equal(resolveModuleModel(kit.payload).code,null);
 kit.payload.componentesIncluidos[0]=originalModuleLine;
 kit.payload.tipoModulo='630 W N-Type bifacial · fibra de vidro · 23,0%';
 assert.equal(resolveModuleModel(kit.payload).code,null);
});
test('a full model code in the supplier composition retains its provenance',()=>{
 const a=resolveModuleModel(row('PULLING ENERGY',630,'630 W N-Type bifacial',{
  componentesIncluidos:['4 módulos Pulling Energy PU630DNG12R']
 }).payload);
 assert.equal(a.code,'PU630DNG12R');
 assert.equal(a.confidence,'description');
 assert.match(a.source,/variante ainda precisam ser conferidos/);
});
test('other brands do not inherit a Pulling code',()=>{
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
 assert.equal(a.confidence,'commercial');assert.equal(a.code,null);
 const b=resolveModuleModel({moduloFabricante:'PULLING ENERGY',moduloWp:600,tipoModulo:'monofacial'});
 assert.equal(b.confidence,'commercial');assert.equal(b.code,null);
});
