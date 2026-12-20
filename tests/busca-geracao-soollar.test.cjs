'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../cliente-core.js');
const fs=require('node:fs');
const kits=JSON.parse(fs.readFileSync('dados/soollar-cc-dev.json','utf8')).items;
test('busca de 200 inclui candidatos Soollar para consulta',()=>{
 const matches=C.matchingKits(kits,200,{includeHomologationCandidates:true});
 const cheapest=matches.sort((a,b)=>Number(a.price)-Number(b.price))[0];
 assert.equal(cheapest.id,'WW-SOO-FOR-07');
 assert.equal(cheapest.price,3750.88);
 assert.equal(C.estimatedGeneration(cheapest),224.64);
 assert.equal(cheapest.approved,false);
 assert.equal(C.matchingKits(kits,200).length,0);
});
test('geração acima da maior não retorna kits insuficientes',()=>{
 assert.equal(C.matchingKits(kits,100000,{includeHomologationCandidates:true}).length,0);
});
