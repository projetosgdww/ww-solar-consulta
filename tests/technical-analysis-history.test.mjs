import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {handleShare,DAY_MS} from '../technical-analysis/share-service.mjs';
import {sealHistoryName,openHistoryName,sealHistoryToken,openHistoryToken,sealShareName} from '../technical-analysis/share-core.mjs';

const uid='12345678-1234-1234-1234-123456789abc',other='87654321-4321-4321-4321-cba987654321';
const id='a1b2c3d4-1234-4567-89ab-cdef01234567',now=1700000000000,key='f'.repeat(64);
const request=(action,auth=true)=>new Request('https://test.example/api/technical-share',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+'a'.repeat(64)}:{})},body:JSON.stringify(action)});

test('history names are encrypted independently of link tokens and bound to the report',async()=>{
 const sealed=await sealHistoryName(id,'Érica Cliente',key,webcrypto);
 assert.doesNotMatch(sealed,/Érica|Cliente/);
 assert.equal(await openHistoryName(id,sealed,key,webcrypto),'Érica Cliente');
 await assert.rejects(()=>openHistoryName(other,sealed,key,webcrypto));
 const link=await sealShareName('a'.repeat(64),'Érica Cliente',key,webcrypto);
 const encrypted=await sealHistoryToken(id,link,key,webcrypto);
 assert.notEqual(encrypted,link);
 assert.equal(await openHistoryToken(id,encrypted,key,webcrypto),link);
 await assert.rejects(()=>openHistoryToken(other,encrypted,key,webcrypto));
});

test('history is unavailable to anonymous and ordinary proposal administrators',async()=>{
 let historyRead=false;
 const db={prepare:sql=>({bind:()=>({first:async()=>sql.includes('technical_history_admins')?null:{user_id:uid}}),all:async()=>{historyRead=true;throw Error('must not read history');}})};
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test',PILOT_NAME_KEY:key,PILOT_KIT_APPROVALS:'{"KIT":[100,"2026-01-01T00:00:00Z"]}'};
 const fetcher=async()=>Response.json({id:uid,app_metadata:{wwsolar_role:'admin'}});
 assert.equal((await handleShare(request({action:'history'},false),env,{official:true,fetcher})).status,401);
 assert.equal((await handleShare(request({action:'history'}),env,{official:true,fetcher})).status,403);
 assert.equal(historyRead,false);
});

test('superadmin history returns the link only while active',async()=>{
 const sealed=await sealHistoryName(id,'Érica Cliente',key,webcrypto);
 const token=await sealShareName('a'.repeat(64),'Érica Cliente',key,webcrypto);
 const sealedToken=await sealHistoryToken(id,token,key,webcrypto);
 const records=[
  {id,customer_name_sealed:sealed,link_token_sealed:sealedToken,kit_id:'KIT-1',kit_title:'Kit 2,40 kWp',created_ms:now-500,expires_ms:now+DAY_MS,revoked_ms:null},
  {id:other,customer_name_sealed:null,link_token_sealed:sealedToken,kit_id:null,kit_title:'Kit antigo',created_ms:now-DAY_MS*2,expires_ms:now-DAY_MS,revoked_ms:null},
  {id:'cccccccc-cccc-cccc-cccc-cccccccccccc',customer_name_sealed:null,link_token_sealed:sealedToken,kit_id:null,kit_title:'Kit revogado',created_ms:now-1000,expires_ms:now+DAY_MS,revoked_ms:now-100},
  {id:'dddddddd-dddd-dddd-dddd-dddddddddddd',customer_name_sealed:null,link_token_sealed:null,kit_id:null,kit_title:'Kit antigo ativo',created_ms:now-1000,expires_ms:now+DAY_MS,revoked_ms:null}
 ];
 const db={prepare:sql=>({bind:(...args)=>({first:async()=>({user_id:uid}),all:async()=>{assert.match(sql,/technical_report_history/);assert.deepEqual(args,[0]);return {results:records};}})})};
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test',PILOT_NAME_KEY:key,PILOT_KIT_APPROVALS:'{"KIT":[100,"2026-01-01T00:00:00Z"]}'};
 const fetcher=async()=>Response.json({id:uid,app_metadata:{wwsolar_role:'admin'}});
 const response=await handleShare(request({action:'history'}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.deepEqual(data.items.map(x=>x.status),['ativo','expirado','revogado','ativo']);
 assert.equal(data.items[0].customerName,'Érica Cliente');
 assert.equal(data.items[0].token,token);
 assert.equal(data.items[1].token,null);
 assert.equal(data.items[2].token,null);
 assert.equal(data.items[3].token,null);
 assert.equal(data.items[1].customerName,null);
 assert.equal(data.items[0].kitId,'KIT-1');
 assert.equal(data.items[2].revokedAt,new Date(now-100).toISOString());
 assert.doesNotMatch(JSON.stringify(data),/customer_name_sealed|link_token_sealed|token_hash/);
});
