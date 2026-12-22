'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {missingComponents}=require('../scripts/kit-completeness.cjs');
const data=JSON.parse(fs.readFileSync('dados/ww-kits-sou-20261219.json','utf8'));
test('snapshot Sou contém somente kits completos',()=>{
 assert.equal(data.count,data.items.length);
 assert.equal(new Set(data.items.map(p=>p.id)).size,data.count);
 for(const p of data.items)assert.deepEqual(missingComponents(p),[]);
});
