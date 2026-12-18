'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const open=async()=>{const src=fs.readFileSync('functions/api/referencia-tarifaria.js','utf8').replace("'../../tarifas/referencia-b1-snapshot.mjs'","'"+require('node:url').pathToFileURL(require('node:path').resolve('tarifas/referencia-b1-snapshot.mjs')).href+"'");return import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));};
test('referência independente conserva precisão, vigência, fonte e lacunas',async()=>{
 const {reference,perKwh}=await open();
 assert.equal(perKwh('213,26'),'0.21326');assert.equal(perKwh('-28,02'),'-0.02802');assert.equal(perKwh('283,714420722'),'0.283714420722');
 const dec=reference('2026-12');assert.equal(dec.coverage,'complete');assert.equal(dec.billingReady,false);assert.equal(dec.periods.length,2);
 const p=dec.periods.find(x=>x.detail==='Não se aplica');
 assert.equal(p.te_rs_kwh,'0.21326');assert.equal(p.tusd_rs_kwh,'0.48849');assert.equal(p.fio_b_rs_kwh,'0.283714420722');assert.equal(p.provenance.row,3388);
 assert.equal(dec.flag.flag,'Verde');assert.equal(dec.flag.source_id,'C06');assert.ok(dec.taxes.every(t=>t.rate===null));
 assert.equal(reference('2026-01').periods[0].fio_b_rs_kwh,null);
 assert.equal(reference('2026-04').coverage,'split');assert.equal(reference('2026-08').coverage,'split');
 assert.equal(reference('2027-01').flag,null);assert.equal(reference('2027-04').coverage,'partial');assert.equal(reference('2027-05').coverage,'missing');
});
test('rota exige ambiente autorizado, competência única e GET, sem chamadas externas',async()=>{
 const {handle}=await open(),prod='https://catalogo.wwplatform.com.br/api/referencia-tarifaria',dev='https://3629e773.ww-solar.pages.dev/api/referencia-tarifaria';
 const original=global.fetch;let calls=0;global.fetch=async()=>{calls++;throw Error('rede proibida')};
 try{
  for(const [host,env] of [[prod,'PROD'],[dev,'DEV']]){
   const res=handle(new Request(host+'?competencia=2026-12'));assert.equal(res.status,200);
   const data=await res.json();assert.equal(data.environment,env);assert.equal(data.billingReady,false);
  }
  for(const [url,method,status] of [[prod+'?competencia=2026-13','GET',400],[prod+'?competencia=2026-12&valor=99','GET',400],[prod+'?competencia=2026-12&competencia=2026-12','GET',400],[prod+'?competencia=2026-12','POST',405],[prod+'?competencia=2027-05','GET',404],['https://ww-solar.pages.dev/api/referencia-tarifaria?competencia=2026-12','GET',404]])assert.equal(handle(new Request(url,{method})).status,status);
  assert.equal(calls,0);
 }finally{global.fetch=original;}
});
