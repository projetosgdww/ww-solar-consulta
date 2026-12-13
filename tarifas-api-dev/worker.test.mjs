import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{perKwh} from './worker.mjs';
test('exact decimals',()=>{assert.equal(perKwh('283,714420722'),'0.283714420722');assert.equal(perKwh('-28,02'),'-0.02802');assert.equal(perKwh('0'),'0');assert.equal(perKwh('291,70096807800002'),'0.29170096807800002');assert.throws(()=>perKwh(''));});
const env={TARIFF_DB:{prepare(){throw Error('unexpected database call')}}};
test('reject mutations and invalid date',async()=>{for(const [path,method,status] of [['/v1/tarifas','POST',405],['/v1/tarifas?data=2026-02-30&grupo=B1','GET',400],['/v1/referencia-b1?competencia=2026-13','GET',400],['/v1/tarifas?data=2026-12-13&grupo=B1&grupo=B2','GET',400]]){const r=await worker.fetch(new Request('https://example.com'+path,{method}),env);assert.equal(r.status,status);}});

test('panel read-only and static resources',async()=>{for(const path of ['/painel','/painel.css','/painel.js']){const r=await worker.fetch(new Request('https://example.com'+path),env);assert.equal(r.status,200);assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');assert.ok(r.headers.get('Content-Security-Policy'));}const r=await worker.fetch(new Request('https://example.com/painel',{method:'POST'}),env);assert.equal(r.status,405);});

import {evaluateAudit} from './audit.mjs';
test('scientific notation without float rounding',()=>{assert.equal(perKwh('2,0296367999999999E-2'),'0.000020296367999999999');assert.equal(perKwh('-2,9999999999999999E-2'),'-0.000029999999999999999');assert.equal(perKwh('1E+3'),'1');assert.throws(()=>perKwh('1E999'));});
const ref={ok:true,month:'2026-12',coverage:'complete',periods:[{detail:'Não se aplica',te_rs_kwh:'0.21326',tusd_rs_kwh:'0.48849',fio_b_rs_kwh:'0.283714420722',fio_b_status:'verified',provenance:{validation:'verified'},starts_on:'2026-08-26',ends_on:'2027-04-21'}],gdRules:[{regime:'GD II',year:2026,fio_b_fraction:'0.6'}],taxes:[{rate:null,status:'missing'}],flag:{amount_rs_kwh:'0'},ecr:[]};
const input={month:'2026-12',solar:'no',standard:true,consumption:300,total:250};
test('audit is partial, not bill verdict',()=>{const r=evaluateAudit(input,ref);assert.equal(r.status,'inconclusive');assert.ok(Math.abs(r.items[0].value-210.525)<1e-9);assert.equal(evaluateAudit(input,{...ref,coverage:'split'}).items.length,0);assert.equal(evaluateAudit({...input,standard:false},ref).items.length,0);});
test('GD II requires compensated energy and verified component',()=>{const i={...input,solar:'yes',gd:'GD II',compensated:200};assert.ok(Math.abs(evaluateAudit(i,ref).items[0].value-34.04573048664)<1e-9);assert.equal(evaluateAudit({...i,compensated:null},ref).items.length,0);assert.equal(evaluateAudit({...i,compensated:400},ref).items.length,0);});
test('only compare exact tariff when cycle and tax scope confirmed',()=>{const i={...input,confirmTariff:true,billedTe:0.21326,billedTusd:0.48849,start:'2026-11-12',end:'2026-12-12'};assert.equal(evaluateAudit(i,ref).tariffCheck.status,'compatible');assert.equal(evaluateAudit({...i,billedTe:0.3},ref).tariffCheck.status,'possible_difference');assert.equal(evaluateAudit({...i,start:'2026-07-01'},ref).tariffCheck,undefined);});
