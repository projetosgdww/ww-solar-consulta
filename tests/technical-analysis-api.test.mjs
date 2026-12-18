import test from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import {handleShare as realHandleShare,DAY_MS} from '../technical-analysis/share-service.mjs';
const url='https://demo.example/api/technical-share',now=1700000000000,token='a'.repeat(64);
const req=(data,headers={})=>new Request(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
test('read route validates expiry on server and returns only snapshot',async()=>{let args;const db={prepare:sql=>({bind:(...a)=>{args=a;return {first:async()=>({snapshot_json:'{"schemaVersion":2}',expires_ms:now+DAY_MS})}}})};const r=await handleShare(req({action:'read',token}),{TECHNICAL_DB:db},{clock:()=>now,cryptoImpl:webcrypto});assert.equal(r.status,200);assert.equal(args[0].length,64);assert.notEqual(args[0],token);assert.equal(args[1],now);assert.match(r.headers.get('cache-control'),/no-store/);assert.deepEqual(await r.json(),{snapshot:{schemaVersion:2},expiresAt:new Date(now+DAY_MS).toISOString()});});
test('expired and revoked/unavailable links fail closed',async()=>{for(const row of [null,{snapshot_json:'{}',expires_ms:now}]){const db={prepare:()=>({bind:()=>({first:async()=>row})})};assert.equal((await handleShare(req({action:'read',token}),{TECHNICAL_DB:db},{clock:()=>now,cryptoImpl:webcrypto})).status,404);}});
test('anonymous issuance and cross origin blocked before mutation',async()=>{const db={prepare:()=>{throw Error('must not query')}};const env={TECHNICAL_DB:db};assert.equal((await handleShare(req({action:'create',draft:{}}),env)).status,401);assert.equal((await handleShare(req({action:'read',token},{Origin:'https://other.example'}),env)).status,403);});
test('authenticated client and unlisted admin cannot issue',async()=>{const db={prepare:()=>({bind:()=>({first:async()=>null})})},env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};for(const role of ['client','admin']){const fetcher=async()=>new Response(JSON.stringify({id:'12345678-1234-1234-1234-123456789abc',app_metadata:{wwsolar_role:role}}),{status:200});const r=await handleShare(req({action:'create',draft:{}},{Authorization:'Bearer '+token}),env,{fetcher});assert.equal(r.status,403);}});

import {shareRequest,reportUrl} from '../technical-analysis/share-client.mjs';
import {openHistoryToken} from '../technical-analysis/share-core.mjs';
test('client emits request with session and token fragment only',async()=>{let opts;const result=await shareRequest(async()=>token,{action:'create',draft:{}},async(url,o)=>{assert.equal(url,'/api/technical-share');opts=o;return new Response(JSON.stringify({token}),{status:201});});assert.equal(opts.headers.Authorization,'Bearer '+token);assert.equal(result.token,token);assert.equal(reportUrl('https://demo.example',token),'https://demo.example/report.html#'+token);await assert.rejects(()=>shareRequest(async()=>null,{}));assert.throws(()=>reportUrl('https://demo.example','invalid'));});

test('authorized kit listing excludes private payload properties',async()=>{const db={prepare:()=>({bind:()=>({first:async()=>({user_id:'12345678-1234-1234-1234-123456789abc'})})})};const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};const fetcher=async url=>new Response(JSON.stringify(url.includes('/auth/')?{id:'12345678-1234-1234-1234-123456789abc',app_metadata:{wwsolar_role:'admin'}}:[{id:'K1',kind:'kit',title:'Kit',price:100,active:true,approved:true,payload:{placas:20,moduloWp:500,secret_cost:999}},{id:'K2',kind:'kit',active:false,approved:true}]),{status:200});const r=await handleShare(req({action:'kits'},{Authorization:'Bearer '+token}),env,{fetcher});assert.equal(r.status,200);const {kits}=await r.json();assert.equal(kits.length,1);assert.equal(kits[0].payload.placas,20);assert.equal(kits[0].payload.secret_cost,undefined);});

test('auth transport failure has safe diagnostic code',async()=>{const env={TECHNICAL_DB:{},CATALOG_PUBLISHABLE_KEY:'test'};const r=await handleShare(req({action:'session'},{Authorization:'Bearer '+token}),env,{fetcher:async()=>{throw Error('private transport error');}});assert.equal(r.status,503);const data=await r.json();assert.match(data.error,/AUTH_NETWORK/);assert.doesNotMatch(data.error,/private transport/);});
test('authorized session verifies D1 allowlist',async()=>{const db={prepare:()=>({bind:()=>({first:async()=>({user_id:'12345678-1234-1234-1234-123456789abc'})})})};const r=await handleShare(req({action:'session'},{Authorization:'Bearer '+token}),{TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'},{fetcher:async()=>new Response(JSON.stringify({id:'12345678-1234-1234-1234-123456789abc',app_metadata:{wwsolar_role:'admin'}}),{status:200})});assert.equal(r.status,200);assert.deepEqual(await r.json(),{authorized:true});});

test('Cloudflare fetch uses supported manual redirect mode and rejects 302 without forwarding credentials',async()=>{
 const db={prepare:()=>({bind:()=>({first:async()=>({user_id:'12345678-1234-1234-1234-123456789abc'})})})};
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};
 let options;
 const authFetcher=async(_url,o)=>{options=o;return new Response(null,{status:302,headers:{Location:'https://unauthorized.example/'}});};
 const reply=await handleShare(req({action:'session'},{Authorization:'Bearer '+token}),env,{fetcher:authFetcher});
 assert.equal(options.redirect,'manual');
 assert.equal(reply.status,503);
 assert.match((await reply.json()).error,/AUTH_REDIRECT/);
});
test('catalog query redirect blocked even if admin authenticated',async()=>{
 const db={prepare:()=>({bind:()=>({first:async()=>({user_id:'12345678-1234-1234-1234-123456789abc'})})})};
 const fetcher=async(url,o)=>{assert.equal(o.redirect,'manual');return url.includes('/auth/v1/user')?new Response(JSON.stringify({id:'12345678-1234-1234-1234-123456789abc',app_metadata:{wwsolar_role:'admin'}}),{status:200}):new Response(null,{status:307,headers:{Location:'https://other.example/'}});};
 const r=await handleShare(req({action:'kits'},{Authorization:'Bearer '+token}),{TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'},{fetcher});
 assert.equal(r.status,503);assert.match((await r.json()).error,/KITS_REDIRECT/);
});

test('kit pagination reads all pages and strips private fields on each page',async()=>{
 const db={prepare:()=>({bind:()=>({first:async()=>({user_id:'12345678-1234-1234-1234-123456789abc'})})})};
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};
 const row=i=>({id:'K'+i,kind:'kit',title:'Kit '+i,price:100,active:true,approved:true,payload:{placas:20,moduloWp:500,secret_cost:999}});
 const pages=[];
 const fetcher=async url=>{
  if(url.includes('/auth/'))return new Response(JSON.stringify({id:'12345678-1234-1234-1234-123456789abc',app_metadata:{wwsolar_role:'admin'}}),{status:200});
  const offset=Number(new URL(url).searchParams.get('offset'));pages.push(offset);
  return new Response(JSON.stringify(offset===0?Array.from({length:200},(_,i)=>row(i)):Array.from({length:3},(_,i)=>row(i+200))),{status:200});
 };
 const r=await handleShare(req({action:'kits'},{Authorization:'Bearer '+token}),env,{fetcher});
 assert.equal(r.status,200);const data=await r.json();assert.equal(data.kits.length,203);assert.deepEqual(pages,[0,200]);assert.equal(data.kits[201].payload.secret_cost,undefined);
});

test('technical-knowledge search is Super Admin-only and always marked unvalidated',async()=>{
 const uid='12345678-1234-1234-1234-123456789abc';
 const db={prepare(sql){return {bind(){return this},first:async()=>({user_id:uid,n:345,sources:7,specifications:42,import_status:'partial'}),all:async()=>({results:[{id:123,manufacturer:'PULLING ENERGY',model:'PU600DNM101',status:'candidato_nao_validado'}]})};}};
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};
 const fetcher=async()=>new Response(JSON.stringify({id:uid,app_metadata:{wwsolar_role:'admin'}}),{status:200});
 const unauth=await handleShare(req({action:'knowledge',query:'Pulling'}),env,{fetcher});assert.equal(unauth.status,401);
 const ok=await handleShare(req({action:'knowledge',query:'Pulling'},{Authorization:'Bearer '+token}),env,{fetcher});
 assert.equal(ok.status,200);const body=await ok.json();assert.equal(body.total,345);assert.equal(body.coverage.complete,false);assert.equal(body.coverage.sources,7);assert.equal(body.candidates[0].approvedForCalculation,false);assert.equal(body.candidates[0].status,'candidato_nao_validado');
 const bad=await handleShare(req({action:'knowledge',query:'%'.repeat(81)},{Authorization:'Bearer '+token}),env,{fetcher});assert.equal(bad.status,400);
});
test('candidate detail cannot claim technical approval or disclose internal raw source JSON',async()=>{
 const uid='12345678-1234-1234-1234-123456789abc';
 const db={prepare(sql){
  return {bind(){return this},first:async()=>sql.includes('wwkb_equipment')?{id:123,manufacturer:'PULLING ENERGY',model:'PU600DNM101',status:'candidato_nao_validado'}:{user_id:uid},
  all:async()=>({results:sql.includes('FROM wwkb_sources')?[{id:8,source_type:'pvsyst',source_sha:'a'.repeat(64),source_page:null,status:'candidato_nao_validado'}]:[{parameter:'voc_v',value_raw:'52.16',normalization_method:'normalizado_pvsyst',source_sha:'a'.repeat(64),source_page:1,status:'candidato_nao_validado'}]})};}};
 const fetcher=async()=>new Response(JSON.stringify({id:uid,app_metadata:{wwsolar_role:'admin'}}),{status:200});
 const r=await handleShare(req({action:'knowledge_detail',id:123},{Authorization:'Bearer '+token}),{TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'},{fetcher});
 assert.equal(r.status,200);const j=await r.json();assert.equal(j.approvedForCalculation,false);assert.equal(j.specifications[0].value_raw,'52.16');assert.equal(JSON.stringify(j).includes('dados_originais'),false);
});

import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';
import {findCearaMunicipality} from '../technical-analysis/ceara-municipios.mjs';

test('commercial release uses the approved revision and keeps the customer name outside storage',async()=>{
 const uid='12345678-1234-1234-1234-123456789abc',revision='2026-11-19T19:55:35.114Z';
 const kit={id:'DEYE-7P5KW-9450',title:'Kit solar de teste',kind:'kit',price:19447.05,updated_at:revision,active:true,approved:true,payload:{
  placas:15,moduloWp:630,potenciaKwp:9.45,moduloFabricante:'PULLING ENERGY',tipoModulo:'630 W N-Type bifacial, frame de fibra de vidro',
  inversor:'Deye 7,5 kW (G05P1-EU-CM2), monofásico 220 V, 2 MPPT',quantidadeInversores:1,fixacao:'Telhado cerâmico CCM',somenteCotacao:true,
  componentesIncluidos:['15 × módulo PULLING ENERGY 630 W N-TYPE BIFACIAL FRAME DE FIBRA DE VIDRO','4 × kit telhado CCM para 4 módulos']
 }};
 const rows=new Map();let savedHistory;
 const db={prepare:sql=>({all:async()=>({results:[]}),bind:(...args)=>({args,first:async()=>sql.includes('technical_admins')?{user_id:uid}:rows.get(args[0])})}),
  batch:async ([report,link,history])=>{rows.set(link.args[0],{snapshot_json:report.args[2],expires_ms:now+DAY_MS});savedHistory=history.args;}};
 const fetcher=async endpoint=>Response.json(endpoint.includes('/auth/v1/user')?{id:uid,app_metadata:{wwsolar_role:'admin'}}:[kit]);
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test',PILOT_NAME_KEY:'f'.repeat(64),PILOT_KIT_APPROVALS:JSON.stringify({[kit.id]:[1944705,revision]})};
 const options={official:true,clock:()=>now,fetcher,cryptoImpl:webcrypto};
 const post=(payload,opts=options)=>handleShare(req(payload,{Authorization:'Bearer '+token}),env,opts);
 const draft={...reviewImportedKit(kit).suggestions,presentation:'proposal',officialConfirmed:true,
  quoteMode:'catalog',sourceKitId:kit.id,state:'CE',municipality:'Canindé',municipalityIbgeId:'2302800',
  year:2027,pr:.77,customerName:'Érica Exemplo',catalogPriceCents:1};
 const issued=await post({action:'create',draft});
 assert.equal(issued.status,201,await issued.clone().text());
 const result=await issued.json();
 assert.match(result.token,/^[0-9a-f]{64}\./);
 assert.doesNotMatch([...rows.values()][0].snapshot_json,/customerName|Érica/);
 assert.equal(savedHistory[0],result.reportId);
 assert.doesNotMatch(savedHistory[1],/Érica|Exemplo/);
 assert.equal(savedHistory[2],kit.id);
 assert.equal(await openHistoryToken(result.reportId,savedHistory[4],env.PILOT_NAME_KEY,webcrypto),result.token);
 const report=await (await post({action:'read',token:result.token})).json();
 assert.equal(report.snapshot.project.customerName,'Érica Exemplo');
 assert.equal(report.snapshot.quote.salePriceCents,1944705);
 assert.equal(report.snapshot.publication,'official_pilot');
 const altered=result.token.slice(0,-1)+(result.token.endsWith('a')?'b':'a');
 assert.equal((await post({action:'read',token:altered})).status,404);
 assert.equal((await post({action:'create',draft:{...draft,officialConfirmed:false}})).status,400);
 for(const municipality of ['Caridade','Paramoti','Madalena','Boa Viagem','Itatira']){
  const created=await post({action:'create',draft:{...draft,municipality,municipalityIbgeId:findCearaMunicipality(municipality).id}});
  assert.equal(created.status,201,municipality+' '+await created.clone().text());
  const item=await (await post({action:'read',token:(await created.json()).token})).json();
  assert.equal(item.snapshot.project.municipality,municipality);
  assert.equal(item.snapshot.generation.basis,'municipal_climatology');
  assert.match(item.snapshot.generation.source,new RegExp(municipality));
 }
 assert.equal((await post({action:'create',draft:{...draft,municipality:'Quixadá',municipalityIbgeId:findCearaMunicipality('Quixadá').id}})).status,400);
 kit.price=19000;
 assert.equal((await post({action:'create',draft})).status,409);
});

test('D1 commercial approval exposes a price only for the exact reviewed catalog revision',async()=>{
 const uid='12345678-1234-1234-1234-123456789abc';
 const revision='2026-11-17T18:38:53.904737+00:00';
 const kit={id:'FOTUS-2400-AUXSOL-3',title:'Kit 2,40 kWp',kind:'kit',price:6946.84,
  updated_at:revision,active:true,approved:true,payload:{placas:4,moduloWp:600,potenciaKwp:2.4,
   moduloFabricante:'PULLING ENERGY',tipoModulo:'N-Type bifacial 600 W',inversor:'Auxsol 3 kW (SL)',
   quantidadeInversores:1,fixacao:'Telhado cerâmico, 4 módulos',somenteCotacao:true,
   componentesIncluidos:['4 × módulos PULLING ENERGY 600 W N-Type bifacial','1 × inversor Auxsol 3 kW (SL)',
    '1 × string box Embrastec 1E/1S','1 × kit telhado cerâmico CCM para 4 módulos']}};
 const db={prepare:sql=>({all:async()=>({results:[{kit_id:kit.id,price_cents:694684,catalog_updated_at:revision}]}),
  bind:()=>({first:async()=>({user_id:uid})})})};
 const fetcher=async endpoint=>Response.json(endpoint.includes('/auth/v1/user')
  ?{id:uid,app_metadata:{wwsolar_role:'admin'}}:[kit]);
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test',PILOT_NAME_KEY:'f'.repeat(64),
  PILOT_KIT_APPROVALS:JSON.stringify({OTHER:[1,revision]})};
 const list=async()=>await (await handleShare(req({action:'kits'},{Authorization:'Bearer '+token}),env,
  {official:true,fetcher})).json();
 assert.equal((await list()).kits[0].commercial.priceCents,694684);
 kit.payload.inversor='Solis 3 kW (S6-GR1P-M)';
 const pending=await list();
 assert.equal(pending.kits[0].commercial.priceCents,694684);
 assert.equal(pending.kits[0].commercial.technicalIssue,'Limite elétrico excedido no cenário analisado.');
 kit.updated_at='2026-11-18T18:38:53.904737+00:00';
 assert.equal((await list()).kits[0].commercial.priceCents,null);
});

test('an approved price issues a proposal while preserving an electrical warning',async()=>{
 const uid='12345678-1234-1234-1234-123456789abc',revision='2026-11-17T18:38:53.904737Z';
 const kit={id:'FOTUS-2400-SOLIS-3',kind:'kit',title:'Kit 2,40 kWp',price:7857.72,
  updated_at:revision,active:true,approved:true,payload:{placas:4,moduloWp:600,potenciaKwp:2.4,
   moduloFabricante:'PULLING ENERGY',tipoModulo:'N-Type bifacial 600 W',tipoRede:'Monofásico 220 V',privateCostCents:12345,
   inversor:'Solis 3 kW (S6-GR1P-M)',quantidadeInversores:1,fixacao:'Telhado cerâmico',somenteCotacao:true,
   componentesIncluidos:['4 × módulos PULLING ENERGY 600 W N-Type bifacial','1 × inversor Solis 3 kW (S6-GR1P-M)',
    '1 × string box Embrastec 1E/1S','1 × kit telhado cerâmico CCM para 4 módulos']}};
 const rows=new Map();
 const db={prepare:sql=>({all:async()=>({results:[{kit_id:kit.id,price_cents:785772,catalog_updated_at:revision}]}),
  bind:(...args)=>({args,first:async()=>sql.includes('technical_admins')?{user_id:uid}:rows.get(args[0])})}),
  batch:async([report,link])=>rows.set(link.args[0],{snapshot_json:report.args[2],expires_ms:now+DAY_MS})};
 const fetcher=async endpoint=>Response.json(endpoint.includes('/auth/v1/user')
  ?{id:uid,app_metadata:{wwsolar_role:'admin'}}:[kit]);
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test',PILOT_NAME_KEY:'f'.repeat(64),
  PILOT_KIT_APPROVALS:JSON.stringify({OTHER:[1,revision]})};
 const draft={...reviewImportedKit(kit).suggestions,quoteMode:'catalog',sourceKitId:kit.id,
  presentation:'proposal',officialConfirmed:true,customerName:'Cliente Exemplo',
  municipality:'Canindé',municipalityIbgeId:'2302800',state:'CE',year:2027,pr:.77};
 const options={official:true,clock:()=>now,fetcher,cryptoImpl:webcrypto};
 const post=data=>handleShare(req(data,{Authorization:'Bearer '+token}),env,options);
 const issued=await post({action:'create',draft});
 assert.equal(issued.status,201,await issued.clone().text());
 const link=await issued.json(),{snapshot}=await(await post({action:'read',token:link.token})).json();
 assert.equal(snapshot.quote.salePriceCents,785772);
 assert.deepEqual(snapshot.connectionKit,{id:kit.id,payload:{tipoRede:'Monofásico 220 V',inversor:kit.payload.inversor,
  componentesIncluidos:['1 × inversor Solis 3 kW (S6-GR1P-M)']}});
 assert.doesNotMatch(JSON.stringify(snapshot.connectionKit),/privateCostCents|12345/);
 assert.equal(snapshot.technicalReview.issue,'Limite elétrico excedido no cenário analisado.');
 assert.equal(snapshot.technical.layout.status,'constraint_exceeded');
});

test('temporary proposals freeze the selected kit, charts, strings and structural checks',async()=>{
 const kit={id:'FOTUS-3600-DEYE-3',title:'Kit solar de teste',kind:'kit',price:1000,active:true,approved:true,payload:{
  placas:6,moduloWp:600,potenciaKwp:3.6,moduloFabricante:'PULLING ENERGY',tipoModulo:'N-Type bifacial 600 W',
  inversor:'Deye 3 kW (G05P1-EU-CM1)',quantidadeInversores:1,fixacao:'CCM Telhado cerâmico',
  componentesIncluidos:['6 módulos PULLING ENERGY 600 W','2 × kit estrutura telhado CCM para 4 módulos']
 }};
 const {suggestions}=reviewImportedKit(kit);
 const draft={...suggestions,demoConfirmed:true,quoteMode:'catalog',sourceKitId:kit.id,
  municipality:'Canindé',municipalityIbgeId:findCearaMunicipality('Canindé').id,state:'CE',year:2027,pr:.77,
  source:'Sintético',monthlyHsp:Array(12).fill(5),technical:{layout:{strings:99}},structureAnalysis:{totalCapacity:99}};
 const uid='12345678-1234-1234-1234-123456789abc';
 const reports=new Map();
 const db={
  prepare:sql=>({bind:(...args)=>({args,first:async()=>sql.includes('technical_admins')
   ?{user_id:uid}:reports.get(args[0])})}),
  batch:async ([report,link])=>{reports.set(link.args[0],{snapshot_json:report.args[2],expires_ms:now+DAY_MS});}
 };
 const fetcher=async endpoint=>Response.json(endpoint.includes('/auth/v1/user')
  ?{id:uid,app_metadata:{wwsolar_role:'admin'}}:[kit]);
 const env={TECHNICAL_DB:db,CATALOG_PUBLISHABLE_KEY:'test'};
 const options={clock:()=>now,fetcher,cryptoImpl:webcrypto};
 const create=await handleShare(req({action:'create',draft},{Authorization:'Bearer '+token}),env,options);
 assert.equal(create.status,201,JSON.stringify(await create.clone().json()));
 const issued=await create.json();
 const read=await handleShare(req({action:'read',token:issued.token}),env,options);
 assert.equal(read.status,200);
 const {snapshot}=await read.json();
 assert.equal(snapshot.technical.layout.strings,1);
 assert.equal(snapshot.technical.layout.mppts[0].modulesPerString,6);
 assert.equal(snapshot.technical.inverter.model,'SUN-3K-G05P1-EU-CM1');
 const inconsistent=await handleShare(req({action:'create',draft:{...draft,inverterKw:5}},{Authorization:'Bearer '+token}),env,options);
 assert.equal(inconsistent.status,400);

 const createProposal=patch=>handleShare(req({action:'create',draft:{...draft,presentation:'proposal',...patch}},{Authorization:'Bearer '+token}),env,options);
 const badName=await createProposal({customerName:'   '});
 assert.equal(badName.status,400);
 const realCustomerGuard=await createProposal({customerName:'Cliente Exemplo',demoConfirmed:false});
 assert.equal(realCustomerGuard.status,400);
 const names=['  Érica   Exemplo  ','Empresa de Teste'];
 for(const customerName of names){
  const response=await createProposal({customerName,catalogPriceCents:1,useMunicipalIrradiance:false,
   email:'private@example.com',costCents:99,internalNotes:'PRIVATE'});
  assert.equal(response.status,201);
  const link=await response.json();
  const read=await handleShare(req({action:'read',token:link.token}),env,options);
  const {snapshot}=await read.json();
  assert.equal(snapshot.project.customerName,customerName.trim().replace(/\s+/g,' '));
  assert.equal(snapshot.schemaVersion,4);
  assert.equal(snapshot.quote.salePriceCents,100000);
  assert.equal(snapshot.quote.equipment[0].quantity,6);
  assert.equal(snapshot.generation.months.length,12);
  assert.equal(snapshot.generation.months[0].hsp,5.4082);
  assert.equal(snapshot.generation.basis,'municipal_climatology');
  assert.match(snapshot.generation.source,/NASA POWER.*2001–2025/);
  assert.equal(snapshot.technical.layout.strings,1);
  assert.equal(snapshot.technical.layout.mppts[0].modulesPerString,6);
  assert.equal(snapshot.structureAnalysis.totalCapacity,8);
  assert.equal(snapshot.structureAnalysis.remainingPositions,2);
  assert.deepEqual(snapshot.quote.composition,kit.payload.componentesIncluidos);
  assert.doesNotMatch(JSON.stringify(snapshot),/PRIVATE|private@example\.com|costCents/);
 }
 const mislabeledProtection=await createProposal({customerName:'Cliente Exemplo',structureModel:'Estrutura diferente'});
 assert.equal(mislabeledProtection.status,400);
 const withoutSeries=await createProposal({customerName:'Cliente Exemplo',municipality:'Quixadá',
  municipalityIbgeId:findCearaMunicipality('Quixadá').id,source:'NASA POWER',monthlyHsp:Array(12).fill(7)});
 assert.equal(withoutSeries.status,201);
 const otherLink=await withoutSeries.json();
 const otherRead=await handleShare(req({action:'read',token:otherLink.token}),env,options);
 const other=await otherRead.json();
 assert.equal(other.snapshot.generation.basis,'synthetic');
 assert.doesNotMatch(other.snapshot.generation.source,/NASA/);
 assert.equal(other.snapshot.generation.months[0].hsp,5);
 assert.equal(reports.size,4);
});

// These tests exercise the legacy catalog independently of the Fotus snapshot.
function handleShare(request,env,options={}){return realHandleShare(request,env,{...options,readCatalog:async()=>[]});}
