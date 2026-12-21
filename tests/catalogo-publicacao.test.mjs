import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PUBLICATION_SOURCES,DATABASE_ID_PATTERN,publicSnapshotGroup} from '../scripts/catalogo-publicacao.mjs';

test('publicação inclui todos os snapshots atuais e preserva a identidade',async()=>{
 const groups=[];
 for(const source of PUBLICATION_SOURCES){
  const body=JSON.parse(await readFile(source.file,'utf8'));
  const group=publicSnapshotGroup(body,source.type);
  assert.equal(group.items.length,body.items.length);
  assert.deepEqual(group.items.map(p=>[p.id,p.price]),body.items.map(p=>[p.id,p.price]));
  groups.push(group);
 }
 const ids=groups.flatMap(g=>g.items.map(p=>p.id));
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(groups.find(g=>g.type==='soollar').items.some(p=>p.id==='WW-SOO-FOR-07'));
 assert.ok(new RegExp(DATABASE_ID_PATTERN).test('WW-CAT-NOVO-001'));
 assert.ok(new RegExp(DATABASE_ID_PATTERN).test('WW-FOTUS-30-40-CERAMICA-01'));
});
test('campos comerciais privados nunca entram no manifesto',()=>{
 const body={count:1,status:'HOMOLOGACAO',items:[{id:'WW-CAT-TEST',kind:'kit',active:true,approved:false,title:'Kit teste',price:100,
  payload:{placas:2,moduloWp:500,potenciaKwp:1,moduloFabricante:'A',inversor:'B',tipoRede:'220 V',fixacao:'Solo',
   componentesIncluidos:['2 módulos'],custo:80,margem:20}}]};
 const p=publicSnapshotGroup(body,'fotus').items[0];
 assert.equal(p.price,100);assert.equal(p.payload.custo,undefined);assert.equal(p.payload.margem,undefined);
});
