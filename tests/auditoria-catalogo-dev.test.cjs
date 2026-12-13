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
 assert.match(read('auditoria.js'),/fetch\('\/api\/auditoria-referencia-dev\?competencia='/);
});
test('proxy DEV recusa dominio oficial e parametros indevidos',async()=>{
 const source=read('functions/api/auditoria-referencia-dev.js');
 const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 for(const [url,method,status] of [['https://catalogo.wwplatform.com.br/api/auditoria-referencia-dev?competencia=2026-12','GET',404],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-13','GET',400],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-12&valor=123','GET',400],['https://feat-auditoria-catalogo-dev.ww-solar-economia-dev.pages.dev/api/auditoria-referencia-dev?competencia=2026-12','POST',405]]){
 assert.equal((await onRequest({request:new Request(url,{method})})).status,status);
 }
});
