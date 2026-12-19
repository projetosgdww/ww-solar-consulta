'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../economia-solar-hora-certa.js');
const flat={te:.2,tusd:.4,fioB:.2};
const base={consumo:600,geracao:600,sim:30,gd:2,gridShares:[50,20,30],exportShares:[100,0,0],rates:[flat,flat,flat],flat};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('tarifas iguais reproduzem comparacao convencional sem tributos',()=>{
 const r=H.calculate(base);near(r.after,r.flatAfter);near(r.saving,r.flatSaving);near(r.self,180);near(r.grid,420);
});
test('credito em outro posto convertido pela relacao TE',()=>{
 const r=H.calculate({...base,consumo:100,geracao:100,sim:0,gd:1,gridShares:[0,0,100],rates:[flat,flat,{...flat,te:.4}]});
 near(r.used[2],50);near(r.remaining[0],0);near(r.wire,0);near(r.after,40);
});
test('consumo sem geracao e entradas invalidas',()=>{
 const r=H.calculate({...base,geracao:0});near(r.after,r.before);near(r.flatAfter,r.flatBefore);
 for(const patch of [{gridShares:[50,20,20]},{exportShares:[-1,0,101]},{rates:[{...flat,te:0},flat,flat]},{gd:3}])assert.throws(()=>H.calculate({...base,...patch}),RangeError);
});
