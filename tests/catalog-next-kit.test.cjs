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
test('faixa de preço é respeitada antes de buscar a próxima potência',()=>{
 const underBudget=options.filter(p=>p.price<=5500);
 const result=selectNextKits(underBudget,3428,match,p=>p.payload.moduloFabricante==='TCL Solar');
 assert.equal(result.items.length,0);
 assert.equal(result.brandFallback,false);
 assert.ok(app.indexOf('const withinPriceAndSearch=kits')<app.indexOf('selectNextKits(withinPriceAndSearch,S.target'));
 assert.ok(app.indexOf('if(priceRangeSelected)filtered.sort(compareKitPrices)')>app.indexOf('selectNextKits(withinPriceAndSearch,S.target'));
});

test('SAJ em revisão técnica aparece com filtro TSUN e meta de 300 kWh/mês',()=>{
 const saj={id:'WW-SOO-FOR-09',kind:'kit',active:true,approved:false,price:5956.53,
   payload:{potenciaKwp:2.4,moduloFabricante:'TSUN',inversor:'SAJ | R5-3K-S1-15 | 3 kW',statusHomologacao:'CANDIDATO_SOO_CC'}};
 const ordinary=kit('FOTUS-TEST',3,'Solar N Plus',6600);
 const select=selectNextKits([ordinary,saj],300,
   (items,target)=>C.matchingKits(items,target,{includeHomologationCandidates:true,includeSoollarCandidates:true}),
   p=>p.payload.moduloFabricante==='TSUN'&&p.payload.inversor.startsWith('SAJ'));
 assert.deepEqual(Array.from(select.items,p=>p.id),['WW-SOO-FOR-09']);
 assert.equal(select.brandFallback,false);
 assert.equal(saj.approved,false,'status de homologação não é alterado');
});
test('kits SAJ não passam a estar liberados para cotação por causa da pesquisa',()=>{
 const saj={id:'WW-SOO-FOR-09',kind:'kit',active:true,approved:false,price:5956.53,
   payload:{potenciaKwp:2.4,moduloFabricante:'TSUN',inversor:'SAJ',statusHomologacao:'CANDIDATO_SOO_CC'}};
 assert.equal(C.matchingKits([saj],300).length,0,'core mantém bloqueio por padrão');
 assert.equal(C.matchingKits([saj],300,{includeHomologationCandidates:true}).length,0,
   'opção de candidatos FOTUS não libera SAJ');
 assert.equal(C.matchingKits([saj],300,{includeSoollarCandidates:true}).length,1,
   'só a vitrine explicitamente autorizada permite localizar a composição SAJ');
 assert.ok(app.includes("if(isSoollarDraft(p))top.append(el('span','Soollar · revisão técnica pendente'"));
 assert.ok(app.includes('if((S.user||GUEST_QUOTE_MODE)&&quotableProduct(p))detailPanel.append(addButton)'));
});
test('a base pública contém os kits SAJ com módulos TSUN',()=>{
 const body=JSON.parse(fs.readFileSync('dados/soollar-cc-dev.json','utf8'));
 const saj=body.items.filter(p=>p.payload?.inversor?.startsWith('SAJ |'));
 assert.ok(saj.length>0);
 assert.ok(saj.every(p=>p.payload.moduloFabricante==='TSUN'&&p.payload.statusHomologacao==='CANDIDATO_SOO_CC'));
});
