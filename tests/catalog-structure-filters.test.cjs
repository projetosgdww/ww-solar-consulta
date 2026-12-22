'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context={window:{}};
vm.runInNewContext(fs.readFileSync('cliente-brand-filters.js','utf8'),context);
const filters=context.window.WWSolarBrandFilters;
const kit=(inversor,moduloFabricante,fixacao)=>({payload:{inversor,moduloFabricante,fixacao}});
const kits=[
 kit('Deye 3 kW','TSUN','Cerâmico · CCM'),
 kit('Deye 5 kW','Solar N Plus','Solo · Pratyc'),
 kit('Sungrow 5 kW','TSUN','Fibrocimento · CCM'),
 kit('Solis 5 kW','TSUN','Gancho para telhas CERÂMICAS|METÁLICAS|FIBROCIMENTO')
];
const values=s=>Array.from(s).sort();
test('estrutura e marcas oferecem somente combinações compatíveis',()=>{
 let o=filters.options(kits,{inverter:'deye',module:'',structure:''});
 assert.deepEqual(values(o.structure),['ceramica','solo']);
 o=filters.options(kits,{inverter:'deye',module:'',structure:'solo'});
 assert.deepEqual(values(o.module),['solar-n-plus']);
 assert.deepEqual(values(o.inverter),['deye']);
 o=filters.options(kits,{inverter:'',module:'tsun',structure:'solo'});
 assert.equal(o.inverter.size,0);
 assert.equal(filters.matches(kits[0],'',{inverter:'deye',module:'tsun',structure:'solo'}),false);
});
test('estruturas múltiplas e tipos distintos são reconhecidos',()=>{
 assert.deepEqual(values(filters.attributes(kits[3]).structure),['ceramica','fibrocimento','metalica']);
 assert.deepEqual(values(filters.attributes(kit('Deye','TSUN','Fibrometal · SSM')).structure),['fibrometal']);
 assert.deepEqual(values(filters.attributes(kit('Deye','TSUN','Mini Trilho · Solar Group')).structure),['mini-trilho']);
});
test('catálogo oferece limpeza geral e preserva o filtro de geração',()=>{
 const html=fs.readFileSync('cliente-dev.html','utf8'),js=fs.readFileSync('cliente-dev.js','utf8');
 assert.match(html,/id="client-filters-clear"/);
 assert.match(js,/reason==='clear'\)\{clearTarget\(\)/);
 assert.match(js,/matches\(p\),false/);
});
