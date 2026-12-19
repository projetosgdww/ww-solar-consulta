'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../economia-solar-tarifas.js');
test('referência Enel CE respeita a vigência em horário de Brasília',()=>{
 const ref=T.referenceAt(new Date('2026-12-19T15:00:00Z'));
 assert.equal(ref.period.fioB,.283714420722);
 assert.equal(ref.white.reh,'3324/2026');
 assert.equal(T.lookupMonth('2026-12').flag,'verde');
 assert.equal(T.referenceAt(new Date('2027-04-22T15:00:00Z')).period,null);
 assert.equal(T.referenceAt(new Date('2027-04-22T15:00:00Z')).white,null);
 assert.ok(T.referenceAt(new Date('2027-04-22T02:00:00Z')).period);
});
test('tarifa branca de comparação mantém TE e TUSD separadas',()=>{
 assert.equal(T.white.posts.length,3);
 for(const p of T.white.posts)assert.ok(p.te>0&&p.tusd>0);
 assert.ok(Math.abs(T.white.posts[2].te+T.white.posts[2].tusd-1.56663)<1e-9);
});
