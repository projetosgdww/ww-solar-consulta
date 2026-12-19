const test=require('node:test');
const assert=require('node:assert/strict');
const {calculate}=require('../tarifa-hora-certa.js');
const base={consumption:[200,50,100],totals:[.60,.95,1.40],te:[.30,.38,.48],flat:.70,injected:100,source:0,target:2};
test('custo e equivalência pela TE',()=>{
 const r=calculate(base);
 assert.ok(Math.abs(r.hourly-307.5)<1e-9);
 assert.ok(Math.abs(r.conventional-245)<1e-9);
 assert.equal(r.equivalent,62.5);
});
test('mesmo posto e entradas inválidas',()=>{
 assert.equal(calculate({...base,target:0}).equivalent,100);
 assert.throws(()=>calculate({...base,te:[0,.38,.48]}),RangeError);
 assert.throws(()=>calculate({...base,target:3}),RangeError);
 assert.throws(()=>calculate({...base,flat:NaN}),RangeError);
});
