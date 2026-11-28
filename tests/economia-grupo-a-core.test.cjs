'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../economia-grupo-a-core.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);
const base={consumoPonta:4912,consumoFora:47782,tePonta:.530,teFora:.337,produtividade:125.205,relacaoCCCA:1.25,moduloWp:660,limiteCA:700};
test('exemplo do artigo recalculado sem arredondamentos intermediários',()=>{
 const x=C.dimensionar(base);near(x.fator,.530/.337);near(x.geracao,47782+4912*.530/.337);
 near(x.potenciaCC,x.geracao/125.205);assert.equal(x.quantidade,672);near(x.ccModulos,443.52);assert.equal(x.excedeLimite,false);
});
test('produtividade, limite CA de estudo e unidades',()=>{
 near(C.produtividadeSolar({hsp:4.91,dias:30,pr:.85}),125.205);
 const x=C.dimensionar({...base,limiteCA:200});assert.equal(x.excedeLimite,true);near(x.geracaoNoLimite,31301.25);
 assert.equal(C.dimensionar({...base,limiteCA:null}).excedeLimite,null);
});
test('mesmo posto antes da conversão fora de ponta para ponta',()=>{
 const x=C.balanco({tePonta:.5,teFora:.25,ponta:{consumo:100,geracao:0,direto:0},fora:{consumo:300,geracao:500,direto:200}});
 near(x.fora.mesmo,100);near(x.fora.utilizadoOutroPosto,200);near(x.ponta.recebidoOutroPosto,100);near(x.ponta.residual,0);near(x.fora.saldo,0);
});
test('conversão inversa e saldo remanescente na origem',()=>{
 const x=C.balanco({tePonta:.5,teFora:.25,ponta:{consumo:100,geracao:300,direto:50},fora:{consumo:100,geracao:0,direto:0}});
 near(x.ponta.mesmo,50);near(x.ponta.utilizadoOutroPosto,50);near(x.fora.recebidoOutroPosto,100);near(x.ponta.saldo,150);
});
test('sem geração e com autoconsumo direto integral',()=>{
 const x=C.balanco({tePonta:.5,teFora:.25,ponta:{consumo:100,geracao:0,direto:0},fora:{consumo:100,geracao:100,direto:100}});
 near(x.ponta.residual,100);near(x.fora.rede,0);near(x.fora.injetado,0);
});
test('rejeita entrada não numérica, TE zero e autoconsumo impossível',()=>{
 assert.throws(()=>C.dimensionar({...base,teFora:0}),RangeError);
 assert.throws(()=>C.dimensionar({...base,consumoPonta:-1}),RangeError);
 assert.throws(()=>C.dimensionar({...base,produtividade:NaN}),RangeError);
 assert.throws(()=>C.produtividadeSolar({hsp:5,dias:30,pr:1.1}),RangeError);
 assert.throws(()=>C.balanco({tePonta:.5,teFora:.25,ponta:{consumo:100,geracao:0,direto:1},fora:{consumo:0,geracao:0,direto:0}}),RangeError);
});
