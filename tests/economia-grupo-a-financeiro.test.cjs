'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../economia-grupo-a-core.js'),F=require('../economia-grupo-a-financeiro.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('demanda de consumo mantém mínimo e tolerância de 5%',()=>{
 near(F.demanda({contratada:100,medida:80,tarifa:20}).total,2000);
 near(F.demanda({contratada:100,medida:105,tarifa:20}).total,2100);
 const x=F.demanda({contratada:100,medida:110,tarifa:20});near(x.regular,2200);near(x.ultrapassagem,400);near(x.total,2600);
});
test('modalidade azul separa postos e identifica maior demanda faturada',()=>{
 const x=F.demandaConsumo('azul',{ponta:{contratada:100,medida:90,tarifa:40},fora:{contratada:200,medida:205,tarifa:20}});
 near(x.total,8100);near(x.maiorFaturavel,205);
});
test('injeção regular diferencial e ultrapassagem de 1%',()=>{
 near(F.injecao({contratada:250,medida:240,tarifa:15},200).total,750);
 near(F.injecao({contratada:100,medida:100,tarifa:15},200).total,0);
 near(F.injecao({contratada:250,medida:260,tarifa:15},200).total,1050);
});
test('TUSDg usa o maior kW faturado no Azul e a ultrapassagem usa o contrato de injeção',()=>{
 const consumo=F.demandaConsumo('azul',{
  ponta:{contratada:100,medida:80,tarifa:41.65},
  fora:{contratada:90,medida:120,tarifa:20.82},
 });
 const noLimite=F.injecao({contratada:150,medida:151.5,tarifa:15.12},consumo.maiorFaturavel);
 near(noLimite.diferenca,30);
 near(noLimite.regular,453.60);
 near(noLimite.ultrapassagem,0);
 const acima=F.injecao({contratada:150,medida:151.51,tarifa:15.12},consumo.maiorFaturavel);
 near(acima.regular,453.60);
 near(acima.ultrapassagem,1.51*2*15.12);
 const semParcelaRegular=F.injecao({contratada:110,medida:113,tarifa:15.12},consumo.maiorFaturavel);
 near(semParcelaRegular.regular,0);
 near(semParcelaRegular.ultrapassagem,90.72);
});
const base={referenciaConfirmada:true,modalidade:'verde',ponta:{consumo:100,geracao:0,direto:0},fora:{consumo:300,geracao:500,direto:200},
 tarifas:{ponta:{te:.5,tusd:1,custoCompensado:.2},fora:{te:.25,tusd:.15,custoCompensado:.1}},
 demandaAntes:{unica:{contratada:100,medida:100,tarifa:20}},demandaDepois:{unica:{contratada:100,medida:80,tarifa:20}},
 injecao:{contratada:150,medida:140,tarifa:10},outrosAntes:0,outrosDepois:0,investimento:10000};
test('cenário sintético: energia, compensação e demanda separados, economia negativa sem payback',()=>{
 const x=F.simular(base,C);near(x.antes,2270);near(x.depois,2530);near(x.economia,-260);assert.equal(x.paybackAnos,null);
});
test('sem geração, sem mudança de demanda e sem injeção não gera economia artificial',()=>{
 const x=F.simular({...base,fora:{consumo:300,geracao:0,direto:0},injecao:{contratada:0,medida:0,tarifa:10}},C);
 near(x.economia,0);assert.equal(x.paybackAnos,null);
});
test('sem premissas explícitas ou custo compensado não calcula',()=>{
 assert.throws(()=>F.simular({...base,referenciaConfirmada:false},C));
 assert.throws(()=>F.simular({...base,tarifas:{...base.tarifas,fora:{te:.25,tusd:.15}}},C));
 assert.throws(()=>F.demandaConsumo('verde',{unica:{contratada:20,medida:20,tarifa:10}}));
});
