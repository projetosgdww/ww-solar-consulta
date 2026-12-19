'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {calculate,calculateCosts,convertCredit}=require('../tarifa-hora-certa.js');
const base={consumption:[200,50,100],totals:[.60,.95,1.40],flat:.70,injected:100,source:0,target:2,teEnergia:[.228055,.228055,.392254]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, a+' != '+b);
test('custos antes dos créditos continuam usando TE + TUSD',()=>{
 const r=calculate(base);near(r.hourly,307.5);near(r.conventional,245);
 assert.deepEqual(calculateCosts(base),calculateCosts({...base,teEnergia:[1,2,3]}));
});
test('crédito usa apenas TE Energia da unidade recebedora',()=>{
 const r=convertCredit(base);near(r.equivalent,100*.228055/.392254);assert.equal(r.equivalent.toFixed(2),'58.14');
 near(convertCredit({...base,source:2,target:0}).equivalent,100*.392254/.228055);
 near(convertCredit({...base,target:0}).equivalent,100);
 near(calculate({...base,totals:[9,9,9]}).equivalent,r.equivalent);
});
test('rejeita componentes ausentes ou inválidos',()=>{
 for(const teEnergia of [undefined,[0,.228055,.392254],[NaN,1,2],[-1,1,2]])
  assert.throws(()=>convertCredit({...base,teEnergia}),RangeError);
 assert.throws(()=>convertCredit({...base,target:3}),RangeError);
 assert.throws(()=>calculateCosts({...base,flat:NaN}),RangeError);
});
