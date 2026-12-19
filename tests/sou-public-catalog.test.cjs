const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../cliente-core.js');
const data=JSON.parse(fs.readFileSync('dados/ww-kits-sou-20261219.json','utf8'));
test('snapshot público preserva composição e preços comerciais',()=>{
  const items=core.souSnapshotItems(data);
  assert.equal(items.length,252);
  assert.equal(new Set(items.map(p=>p.id)).size,252);
  for(const p of items){
    assert.deepEqual(Object.keys(p).sort(),['active','approved','id','kind','payload','price','title'].sort());
    assert.deepEqual(Object.keys(p.payload).sort(),['potenciaKwp','geracaoMensalKwh','faixaGeracaoKwh','placas','moduloWp','moduloFabricante','inversor','tipoRede','fixacao','componentesIncluidos','statusHomologacao'].sort());
    assert.ok(Math.abs(p.payload.potenciaKwp-p.payload.placas*0.615)<0.00001);
    assert.ok(p.price>0);
    assert.ok(p.payload.componentesIncluidos.length===4);
  }
});
test('rejeita registros indevidos e duplicados',()=>{
  const clone=()=>structuredClone(data);
  let bad=clone();bad.items[0].id='FOTUS-INVALID';assert.throws(()=>core.souSnapshotItems(bad));
  bad=clone();bad.items[1].id=bad.items[0].id;assert.throws(()=>core.souSnapshotItems(bad));
  bad=clone();bad.items[0].approved=true;assert.throws(()=>core.souSnapshotItems(bad));
  bad=clone();bad.count--;assert.throws(()=>core.souSnapshotItems(bad));
});
