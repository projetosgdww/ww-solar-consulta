'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('Auditoria de Fatura permanece fora da vitrine e do build autorizado',()=>{
 for(const p of ['cliente-dev.html','economia-solar.html'])assert.doesNotMatch(read(p),/href="\.\/auditoria-fatura/);
 const allowlist=read('scripts/build-cliente-dev.mjs').split('const allowed=[')[1].split('];')[0];
 for(const p of ['auditoria-fatura.html','auditoria.css','auditoria.js'])assert.ok(!allowlist.includes(p));
});
test('gateways da auditoria falham fechados sem consultar tarifas externas',async()=>{
 const original=global.fetch;let calls=0;
 try{
 global.fetch=async()=>{calls++;throw Error('Consulta externa proibida');};
 for(const p of ['functions/api/auditoria-referencia.js','functions/api/auditoria-referencia-dev.js']){
  const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(read(p)).toString('base64'));
  for(const host of ['catalogo.wwplatform.com.br','feat-auditoria-catalogo-dev.ww-solar.pages.dev','feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev']){
   for(const method of ['GET','POST']){
    const res=await onRequest({request:new Request('https://'+host+'/api/auditoria-referencia?competencia=2026-12',{method})});
    assert.equal(res.status,404);assert.deepEqual(await res.json(),{ok:false,code:'FEATURE_DISABLED'});
   }
  }
 }
 assert.equal(calls,0);
 }finally{global.fetch=original;}
});
