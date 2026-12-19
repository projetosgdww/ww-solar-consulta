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
const system={monthly:1000,days:2,watts:620,sunHours:5,pvYield:.75,chargeEfficiency:.95,batteryEfficiency:.95,inverterEfficiency:.9,recoveryDays:2,peakKw:6,margin:20,inverterKw:7.5};
test('estimativa isolada inclui recarga e perdas separadas',()=>{
 const r=B.calculateSystem(system);
 assert.equal(r.count,36);assert.ok(Math.abs(r.installedKwp-22.32)<1e-9);
 assert.ok(Math.abs(r.minimumInverter-7.2)<1e-9);assert.equal(r.inverterAdequate,true);
 assert.ok(r.installedKwp>=r.requiredKwp);assert.ok((r.count-1)*.62<r.requiredKwp);
});
test('recuperação mais rápida exige mais painéis e potência depende da demanda',()=>{
 assert.ok(B.calculateSystem({...system,recoveryDays:1}).count>B.calculateSystem(system).count);
 assert.equal(B.calculateSystem({...system,inverterKw:5}).inverterAdequate,false);
 assert.equal(B.calculateSystem({...system,monthly:200}).minimumInverter,B.calculateSystem(system).minimumInverter);
});
test('rejeita premissas solares inválidas',()=>{
 for(const x of [{watts:0},{sunHours:0},{pvYield:1.1},{chargeEfficiency:0},{recoveryDays:0},{peakKw:-1},{margin:-1},{inverterKw:NaN}])assert.throws(()=>B.calculateSystem({...system,...x}),RangeError);
});
