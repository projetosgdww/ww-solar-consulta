'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../cliente-core.js');
// Fixture isolada. Os kits reais são consultados no banco.
const kits=[{id:'WW-SOO-FOR-07',kind:'kit',active:true,approved:false,price:3750.88,
 payload:{potenciaKwp:1.755,statusHomologacao:'CANDIDATO_SOO_CC'}}];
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
