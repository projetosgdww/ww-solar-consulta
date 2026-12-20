'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const C=require('../cliente-core.js');
const app=fs.readFileSync('cliente-dev.js','utf8');
const start=app.indexOf('  function selectNextKits(');
const end=app.indexOf('  function renderProducts(){',start);
assert.ok(start>0&&end>start,'função de fallback de geração presente');
const selectNextKits=vm.runInNewContext(app.slice(start,end)+'\nselectNextKits;',{});
const match=(kits,target)=>C.matchingKits(kits,target,{includeHomologationCandidates:true});
const kit=(id,kwp,brand,price)=>({id,kind:'kit',active:true,approved:true,price,payload:{potenciaKwp:kwp,moduloFabricante:brand}});
const options=[
 kit('TCL-LOW',25,'TCL Solar',5000), // 3.200 kWh: insuficiente para 3.428
 kit('SOLAR-N-1',27,'Solar N Plus',6000), // 3.456 kWh: primeiro acima
 kit('TCL-HIGH',29,'TCL Solar',8500), // 3.712 kWh
 kit('SOLAR-N-2',28,'Solar N Plus',6500)
];
test('3428 kWh busca sempre o próximo kit acima, sem escolher potência inferior',()=>{
 const result=selectNextKits(options,3428,match,()=>true);
 assert.equal(result.brandFallback,false);
 assert.deepEqual(Array.from(result.items,p=>p.id),['SOLAR-N-1','SOLAR-N-2','TCL-HIGH']);
 assert.ok(result.items.every(p=>C.estimatedGeneration(p)>=3428));
});
test('se a marca selecionada não atingir a geração, propõe kits de outras marcas à frente',()=>{
 const withoutTclHigh=options.filter(p=>p.id!=='TCL-HIGH');
 const result=selectNextKits(withoutTclHigh,3428,match,p=>p.payload.moduloFabricante==='TCL Solar');
 assert.equal(result.brandFallback,true);
 assert.deepEqual(Array.from(result.items,p=>p.id),['SOLAR-N-1','SOLAR-N-2']);
});
test('mantém marca escolhida quando ela tem kits com geração suficiente',()=>{
 const result=selectNextKits(options,3428,match,p=>p.payload.moduloFabricante==='TCL Solar');
 assert.equal(result.brandFallback,false);
 assert.deepEqual(Array.from(result.items,p=>p.id),['TCL-HIGH']);
});
test('não cria kit inexistente e não exibe opções abaixo da geração',()=>{
 const result=selectNextKits(options,10000,match,p=>p.payload.moduloFabricante==='TCL Solar');
 assert.equal(result.brandFallback,false);
 assert.equal(result.items.length,0);
});
test('filtrar geração preserva somente kits suficientes e depois ordena por preço',()=>{
 const chosen=selectNextKits(options,3428,match,()=>true).items;
 const comparator=app.match(/function compareKitPrices\(a,b\)\{[^\n]+\}/);
 assert.ok(comparator,'comparador numérico');
 const compare=vm.runInNewContext('('+comparator[0]+')');
 assert.deepEqual(Array.from(chosen.sort(compare),p=>p.price),[6000,6500,8500]);
 assert.ok(chosen.every(p=>C.estimatedGeneration(p)>=3428));
 const sort=app.indexOf('if(sortingByPrice)filtered.sort(compareKitPrices)');
 const slice=app.indexOf('const products=filtered.slice');
 assert.ok(sort>app.indexOf('selectNextKits(kits,S.target')&&slice>sort);
});
