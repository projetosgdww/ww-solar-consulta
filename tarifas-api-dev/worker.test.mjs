import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{perKwh} from './worker.mjs';
test('exact decimals',()=>{assert.equal(perKwh('283,714420722'),'0.283714420722');assert.equal(perKwh('-28,02'),'-0.02802');assert.equal(perKwh('0'),'0');assert.equal(perKwh('291,70096807800002'),'0.29170096807800002');assert.throws(()=>perKwh(''));});
const env={TARIFF_DB:{prepare(){throw Error('unexpected database call')}}};
test('reject mutations and invalid date',async()=>{for(const [path,method,status] of [['/v1/tarifas','POST',405],['/v1/tarifas?data=2026-02-30&grupo=B1','GET',400],['/v1/referencia-b1?competencia=2026-13','GET',400],['/v1/tarifas?data=2026-12-13&grupo=B1&grupo=B2','GET',400]]){const r=await worker.fetch(new Request('https://example.com'+path,{method}),env);assert.equal(r.status,status);}});

test('panel read-only and static resources',async()=>{for(const path of ['/painel','/painel.css','/painel.js']){const r=await worker.fetch(new Request('https://example.com'+path),env);assert.equal(r.status,200);assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');assert.ok(r.headers.get('Content-Security-Policy'));}const r=await worker.fetch(new Request('https://example.com/painel',{method:'POST'}),env);assert.equal(r.status,405);});
