const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../cliente-core.js');
const data=JSON.parse(fs.readFileSync('dados/ww-kits-sou-20261219.json','utf8'));
test('snapshot público preserva composição e preços comerciais',()=>{
  const items=core.souSnapshotItems(data);
  assert.equal(items.length,256);
  assert.equal(new Set(items.map(p=>p.id)).size,256);
  for(const p of items){
    assert.deepEqual(Object.keys(p).sort(),['active','approved','id','kind','payload','price','title'].sort());
    assert.deepEqual(Object.keys(p.payload).sort(),['potenciaKwp','geracaoMensalKwh','faixaGeracaoKwh','placas','moduloWp','moduloFabricante','inversor','tipoRede','fixacao','componentesIncluidos','statusHomologacao'].sort());
    assert.ok(Math.abs(p.payload.potenciaKwp-p.payload.placas*p.payload.moduloWp/1000)<0.00001);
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

test('kits de solo Sou com 127 módulos e geração estimada superior a 10.000 kWh',()=>{
 const solo=data.items.filter(p=>p.payload.placas===127);
 assert.equal(solo.length,4);
 for(const p of solo){
  assert.equal(p.payload.moduloWp,620);assert.equal(p.payload.potenciaKwp,78.74);
  assert.equal(p.payload.geracaoMensalKwh,10079);assert.ok(p.payload.fixacao.includes('MESA SOLO'));
  assert.ok(p.payload.componentesIncluidos.some(c=>c.startsWith('8 × MESA SOLO')));
 }
 assert.deepEqual(solo.map(p=>p.price).sort((a,b)=>a-b),[134362.83,136519.51,141951.98,142136.69]);
});
