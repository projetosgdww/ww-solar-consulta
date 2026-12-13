'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('auditoria usa marca oficial e navegacao comum',()=>{
 const page=read('auditoria-fatura.html'),catalog=read('cliente-dev.html'),eco=read('economia-solar.html');
 const brand=h=>h.match(/<a class="brand"[\s\S]*?<\/a>/)[0];
 assert.equal(brand(page),brand(catalog));assert.equal(brand(eco),brand(catalog));
 for(const h of [page,catalog,eco])assert.match(h,/href="\.\/auditoria-fatura"(?: aria-current="page")?>Auditoria de Fatura/);
 assert.match(page,/id="standard"/);assert.match(page,/id="confirmTariff"/);assert.doesNotMatch(page,/<details/);
 assert.match(page,/noindex,nofollow/);assert.match(page,/id="tariff-details" hidden/);
 assert.match(read('auditoria.js'),/fetch\('\/api\/auditoria-referencia(?:-dev)?\?competencia='/);
});
test('proxy DEV recusa dominio oficial e parametros indevidos',async()=>{
 const source=read('functions/api/auditoria-referencia-dev.js');
 const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 for(const [url,method,status] of [['https://catalogo.wwplatform.com.br/api/auditoria-referencia-dev?competencia=2026-12','GET',404],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-13','GET',400],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-12&valor=123','GET',400],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-12','POST',405]]){
 assert.equal((await onRequest({request:new Request(url,{method})})).status,status);
 }
});

test('gateway isolates production and validates DEV contract',async()=>{
 const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(read('functions/api/auditoria-referencia.js')).toString('base64'));
 const dev='https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia?competencia=2026-12';
 const prod='https://catalogo.wwplatform.com.br/api/auditoria-referencia?competencia=2026-12';
 const original=global.fetch;let calls=0;
 try{
 global.fetch=async url=>{calls++;assert.equal(url.hostname,'ww-tarifas-api-dev.wwplataform.workers.dev');return Response.json({ok:true,environment:'DEV',billingReady:false,month:'2026-12',periods:[]});};
 assert.equal((await onRequest({request:new Request(prod)})).status,503);
 assert.equal((await onRequest({request:new Request(prod),env:{AUDITORIA_TARIFAS_PROD_URL:'https://ww-tarifas-api-dev.wwplataform.workers.dev/v1/referencia-b1'}})).status,503);
 assert.equal(calls,0);
 assert.equal((await onRequest({request:new Request(dev)})).status,200);
 assert.equal(calls,1);
 assert.equal((await onRequest({request:new Request(dev+'&valor=123')})).status,400);
 global.fetch=async()=>Response.json({ok:true,environment:'PROD',billingReady:false,month:'2026-12',periods:[]});
 assert.equal((await onRequest({request:new Request(dev)})).status,503);
 }finally{global.fetch=original;}
});
