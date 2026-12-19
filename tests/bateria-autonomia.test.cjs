'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),B=require('../bateria-autonomia.js');
const v={monthly:1000,days:2,nominal:4.8,dod:.8,batteryEfficiency:.95,inverterEfficiency:.9,agingFactor:1.3};
test('reproduz o exemplo com arredondamento somente no final',()=>{
 const r=B.calculate(v);assert.equal(r.count,27);assert.ok(Math.abs(r.usable-2.806153846)<1e-8);assert.ok(Math.abs(r.nominalBank-129.6)<1e-8);assert.ok(r.deliveredBank>=r.loadEnergy);
});
test('exemplo de 200 kWh e fatores inválidos',()=>{
 assert.equal(B.calculate({...v,monthly:200}).count,6);
 for(const x of [{monthly:0},{days:-1},{dod:1.1},{batteryEfficiency:NaN},{inverterEfficiency:0},{agingFactor:.9},{nominal:0}])assert.throws(()=>B.calculate({...v,...x}),RangeError);
});
test('menos eficiência aumenta a quantidade necessária',()=>{
 assert.ok(B.calculate({...v,inverterEfficiency:.7}).count>B.calculate(v).count);
});

