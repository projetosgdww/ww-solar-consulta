import test from 'node:test';import assert from 'node:assert/strict';
import {resolveModuleModel} from '../technical-analysis/module-identification.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
const row=(manufacturer,wp,type,extra={})=>({id:'FOTUS-'+wp,kind:'kit',title:'Kit',price:1000,active:true,approved:true,payload:{
 placas:4,moduloWp:wp,potenciaKwp:4*wp/1000,moduloFabricante:manufacturer,tipoModulo:type,inversor:'Deye 3 kW (G05P1-EU-CM1)',quantidadeInversores:1,
 fixacao:'Telhado cerâmico CCM para 4 módulos',componentesIncluidos:['4 módulos '+manufacturer+' '+wp+' W N-Type bifacial, 72 células, moldura de fibra de vidro','1 inversor Deye 3 kW','1 kit telhado cerâmico CCM para 4 módulos'],...extra}});
test('Fotus 2.40 kWp 72-cell fiberglass module associates only the matching datasheet',()=>{
 const r=reviewImportedKit(row('PULLING ENERGY',600,'600 W N-Type bifacial'));
 assert.equal(r.suggestions.moduleModel,'PU600DNM101');
 assert.equal(r.moduleIdentity.confidence,'associated');
 assert.match(r.moduleIdentity.source,/860006158.*72×2/);
 assert.equal(r.engineering.module.document,'Pulling Energy · ficha 860006158 · p. 2');
 assert.equal(r.engineering.moduleCandidates,undefined);
 assert.equal(r.engineering.layout.strings,1);assert.equal(r.engineering.layout.totalModules,4);
});
test('without the 72-cell count a fiberglass commercial description retains both candidates',()=>{
 const kit=row('PULLING ENERGY',600,'600 W N-Type bifacial');
 kit.payload.componentesIncluidos[0]=kit.payload.componentesIncluidos[0].replace(', 72 células','');
 const r=reviewImportedKit(kit);
 assert.equal(r.moduleIdentity.confidence,'commercial');
 assert.deepEqual(r.engineering.moduleCandidates.map(x=>x.model),['PU600DNM101','PU600DNM102']);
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
