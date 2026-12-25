import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {handleShare as realHandleShare,DAY_MS} from '../technical-analysis/share-service.mjs';
import {reviewImportedKit} from '../technical-analysis/catalog-import.mjs';

const sellerUid='22222222-2222-4222-8222-222222222222';
const adminUid='11111111-1111-4111-8111-111111111111';
const superUid='33333333-3333-4333-8333-333333333333';
const token='s'.repeat(64);
const now=1700000000000;
const key='e'.repeat(64);
const revision='2026-11-19T19:55:35.114Z';

const req=(data,auth=true)=>new Request('https://propostas.example/api/technical-share',{
 method:'POST',
 headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})},
 body:JSON.stringify(data)
});

const approvedKit={
 id:'DEYE-7P5KW-9450',title:'Kit solar liberado',kind:'kit',price:19447.05,updated_at:revision,active:true,approved:true,
 payload:{
  placas:15,moduloWp:630,potenciaKwp:9.45,moduloFabricante:'PULLING ENERGY',tipoModulo:'630 W N-Type bifacial, frame de fibra de vidro',
  inversor:'Deye 7,5 kW (G05P1-EU-CM2), monofásico 220 V, 2 MPPT',quantidadeInversores:1,fixacao:'Telhado cerâmico CCM',somenteCotacao:true,
  componentesIncluidos:['15 × módulo PULLING ENERGY 630 W N-TYPE BIFACIAL FRAME DE FIBRA DE VIDRO','4 × kit telhado CCM para 4 módulos']
 }
};

const unapprovedCommercialKit={
 ...approvedKit,id:'FOTUS-3600-DEYE-3',title:'Kit sem aprovação comercial',price:11000
};

const retiredFotus4200Kit={
 ...approvedKit,id:'FOTUS-4200-DEYE-5',title:'Kit 4,20 kWp retirado',active:false,approved:false
};

function makeEnv({sellerActive=true,passwordChangeRequired=false,role='seller',uid=sellerUid,isSuperAdmin=false,catalog=[approvedKit,unapprovedCommercialKit,retiredFotus4200Kit]}={}){
 const state={sellerActive,passwordChangeRequired,role,uid,isSuperAdmin};
 const reports=new Map(),links=new Map(),history=[];
 const db={
  prepare:sql=>({
   all:async()=>{
    if(sql.includes('pilot_kit_approvals'))return {results:[{kit_id:approvedKit.id,price_cents:1944705,catalog_updated_at:revision}]};
    if(sql.includes('technical_report_history')){
     return {results:history.map(h=>({
      id:h.id,owner_id:h.ownerId,created_ms:h.createdMs,expires_ms:h.expiresMs,revoked_ms:h.revokedMs,
      customer_name_sealed:h.customerNameSealed,link_token_sealed:h.linkTokenSealed,
      kit_id:h.kitId,kit_title:h.kitTitle,issuer_name:h.issuerName
     }))};
    }
    return {results:[]};
   },
   bind:(...args)=>({
    args,
    first:async()=>{
     if(sql.includes('technical_admins'))return state.role==='admin'?{user_id:state.uid}:null;
     if(sql.includes('technical_history_admins'))return state.isSuperAdmin?{user_id:state.uid}:null;
     if(sql.includes('JOIN technical_reports')){
      const link=links.get(args[0]);
      if(!link||link.revokedMs!==null||link.expiresMs<=args[1])return null;
      return {snapshot_json:reports.get(link.reportId).snapshotJson,expires_ms:link.expiresMs};
     }
     return null;
    },
    all:async()=>{
     if(sql.includes('technical_report_history')){
      const own=sql.includes('WHERE r.owner_id=?');
      const offset=own?args[1]:args[0];
      const scoped=own?history.filter(h=>h.ownerId===args[0]):history;
      return {results:scoped.slice(offset,offset+51).map(h=>({
       id:h.id,owner_id:h.ownerId,created_ms:h.createdMs,expires_ms:h.expiresMs,revoked_ms:h.revokedMs,
       customer_name_sealed:h.customerNameSealed,link_token_sealed:h.linkTokenSealed,
       kit_id:h.kitId,kit_title:h.kitTitle,issuer_name:h.issuerName
      }))};
     }
     return {results:[]};
    },
    run:async()=>{
     if(sql.includes('UPDATE technical_links SET revoked_ms')){
      const [revokedMs,reportId,ownerId]=args;
      const rep=reports.get(reportId);
      if(rep&&rep.ownerId===ownerId){
       for(const l of links.values())if(l.reportId===reportId&&l.revokedMs===null)l.revokedMs=revokedMs;
       for(const h of history)if(h.id===reportId&&h.revokedMs===null)h.revokedMs=revokedMs;
      }
     }
     return {success:true};
    }
   })
  }),
  batch:async([repStmt,linkStmt,histStmt])=>{
   const [id,ownerId,snapshotJson,createdMs]=repStmt.args;
   const [tokenHash,reportId,,expiresMs]=linkStmt.args;
   reports.set(id,{id,ownerId,snapshotJson,createdMs});
   links.set(tokenHash,{reportId,expiresMs,revokedMs:null});
   if(histStmt){
    const [hId,customerNameSealed,kitId,kitTitle,linkTokenSealed,issuerName]=histStmt.args;
    history.unshift({id:hId,ownerId,createdMs,expiresMs,revokedMs:null,customerNameSealed,kitId,kitTitle,linkTokenSealed,issuerName});
   }
  }
 };

 const fetcher=async(url,opts={})=>{
  if(url==='test-published-catalog')return Response.json(catalog.filter(k=>k.id===approvedKit.id&&k.active&&k.approved));
  if(url.includes('/auth/v1/user')){
   return Response.json({
    id:state.uid,
    app_metadata:{wwsolar_role:state.role,wwsolar_password_change_required:state.passwordChangeRequired}
   });
  }
  if(url.includes('/rest/v1/wwsolar_sellers')){
   return Response.json(state.sellerActive?[{user_id:state.uid,full_name:'Maria Vendedora',active:true}]:[]);
  }
  if(url.includes('/rest/v1/rpc/wwsolar_seller_catalog_kits')){
   assert.equal(state.role,'seller','RPC de vendedor só deve ser chamada para vendedor');
   const body=opts.body?JSON.parse(opts.body):{};
   let rows=catalog.filter(k=>k.kind==='kit'&&k.active===true&&k.approved===true);
   if(body.p_kit_id)rows=rows.filter(k=>k.id===body.p_kit_id);
   return Response.json(rows);
  }
  if(url.includes('/rest/v1/wwsolar_catalog')){
   assert.notEqual(state.role,'seller','Vendedor não deve consultar wwsolar_catalog diretamente');
   const parsed=new URL(url);
   const idFilter=parsed.searchParams.get('id');
   let rows=catalog.filter(k=>k.kind==='kit'&&k.active===true&&k.approved===true);
   if(idFilter&&idFilter.startsWith('eq.'))rows=rows.filter(k=>k.id===idFilter.slice(3));
   return Response.json(rows);
  }
  throw Error('Unexpected fetch '+url);
 };

 const env={
  TECHNICAL_DB:db,
  CATALOG_PUBLISHABLE_KEY:'test-publishable',
  PILOT_NAME_KEY:key,
  PILOT_KIT_APPROVALS:JSON.stringify({LEGACY:[100,revision]})
 };
 return {env,fetcher,state,reports,history};
}

test('seller with pending password change is blocked from session, kits and create',async()=>{
 const {env,fetcher}=makeEnv({passwordChangeRequired:true});
 for(const action of [{action:'session'},{action:'kits'},{action:'create',draft:{}}]){
  const res=await handleShare(req(action),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
  assert.equal(res.status,403);
 }
});

test('seller cannot access non-official DEV technical API',async()=>{
 const {env,fetcher}=makeEnv({sellerActive:true});
 const res=await handleShare(req({action:'session'}),env,{official:false,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(res.status,403);
});

test('seller sees only active, approved and commercially released kits (never retired 4.20 kWp)',async()=>{
 const {env,fetcher}=makeEnv({sellerActive:true});
 const sessionRes=await handleShare(req({action:'session'}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(sessionRes.status,200);
 const sessionData=await sessionRes.json();
 assert.equal(sessionData.authorized,true);
 assert.equal(sessionData.role,'seller');
 assert.equal(sessionData.isSuperAdmin,false);

 const kitsRes=await handleShare(req({action:'kits'}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(kitsRes.status,200);
 const {kits}=await kitsRes.json();
 assert.deepEqual(kits.map(k=>k.id),[approvedKit.id]);
 assert.equal(kits[0].commercial.issue,null);
 assert.equal(kits[0].commercial.priceCents,1984705);
});

test('seller sees empty own history, cannot query knowledge or issue inactive or unapproved kits',async()=>{
 const {env,fetcher}=makeEnv({sellerActive:true});
 const hist=await handleShare(req({action:'history'}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(hist.status,200);assert.deepEqual((await hist.json()).items,[]);
 const kb=await handleShare(req({action:'knowledge',query:'Deye'}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(kb.status,404);

 const baseDraft={...reviewImportedKit(approvedKit).suggestions,presentation:'proposal',officialConfirmed:true,
  quoteMode:'catalog',state:'CE',municipality:'Canindé',municipalityIbgeId:'2302800',year:2027,pr:.77,customerName:'João Cliente'};

 // Kit Fotus 4,20 kWp inativo é recusado pelo servidor (400)
 const inactiveRes=await handleShare(req({action:'create',draft:{...baseDraft,sourceKitId:retiredFotus4200Kit.id}}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(inactiveRes.status,400);

 // Kit sem aprovação comercial é recusado pelo servidor (409)
 const unapprovedRes=await handleShare(req({action:'create',draft:{...baseDraft,sourceKitId:unapprovedCommercialKit.id}}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(unapprovedRes.status,400);
});

test('seller issues 24h proposal with owner_id authorship, deactivated immediately, history preserved for superadmin',async()=>{
 const {env,fetcher,state,reports}=makeEnv({sellerActive:true});
 const draft={...reviewImportedKit(approvedKit).suggestions,presentation:'proposal',officialConfirmed:true,
  quoteMode:'catalog',sourceKitId:approvedKit.id,state:'CE',municipality:'Canindé',municipalityIbgeId:'2302800',
  year:2027,pr:.77,customerName:'Ana Cliente'};

 // 1) Vendedor emite proposta
 const created=await handleShare(req({action:'create',draft}),env,{official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto});
 assert.equal(created.status,201,await created.clone().text());
 const issued=await created.json();
 assert.equal(issued.expiresAt,new Date(now+DAY_MS).toISOString());
 assert.equal(reports.get(issued.reportId).ownerId,sellerUid);

 // 2) Link funciona dentro de 24h e expira após 24h
 const validRead=await handleShare(req({action:'read',token:issued.token},false),env,{official:true,fetcher,clock:()=>now+DAY_MS-1000,cryptoImpl:webcrypto});
 assert.equal(validRead.status,200);
 const expiredRead=await handleShare(req({action:'read',token:issued.token},false),env,{official:true,fetcher,clock:()=>now+DAY_MS,cryptoImpl:webcrypto});
 assert.equal(expiredRead.status,404);

 // 3) Desativação bloqueia novas emissões imediatamente
 state.sellerActive=false;
 const blockedCreate=await handleShare(req({action:'create',draft}),env,{official:true,fetcher,clock:()=>now+1000,cryptoImpl:webcrypto});
 assert.equal(blockedCreate.status,403);
 const blockedKits=await handleShare(req({action:'kits'}),env,{official:true,fetcher,clock:()=>now+1000,cryptoImpl:webcrypto});
 assert.equal(blockedKits.status,403);

 // 4) Admin comum (não-superadmin) não acessa histórico e recebe isSuperAdmin=false
 state.role='admin';state.uid=adminUid;state.isSuperAdmin=false;
 const ordinarySession=await handleShare(req({action:'session'}),env,{official:true,fetcher,clock:()=>now+2000,cryptoImpl:webcrypto});
 assert.equal((await ordinarySession.json()).isSuperAdmin,false);
 const ordinaryHist=await handleShare(req({action:'history'}),env,{official:true,fetcher,clock:()=>now+2000,cryptoImpl:webcrypto});
 assert.equal(ordinaryHist.status,403);

 // 5) Superadmin mantém histórico geral com autoria do vendedor preservada após desativação
 state.uid=superUid;state.isSuperAdmin=true;
 const superSession=await handleShare(req({action:'session'}),env,{official:true,fetcher,clock:()=>now+2000,cryptoImpl:webcrypto});
 assert.equal((await superSession.json()).isSuperAdmin,true);
 const superHist=await handleShare(req({action:'history'}),env,{official:true,fetcher,clock:()=>now+2000,cryptoImpl:webcrypto});
 assert.equal(superHist.status,200);
 const histData=await superHist.json();
 assert.equal(histData.items.length,1);
 assert.equal(histData.items[0].ownerId,sellerUid);
 assert.equal(histData.items[0].sellerName,'Maria Vendedora');
 assert.equal(histData.items[0].customerName,'Ana Cliente');
});

// Supply a published-catalog fixture independently of external services.
function handleShare(request,env,options={}){return realHandleShare(request,env,{...options,readCatalog:async fetcher=>await (await fetcher('test-published-catalog')).json()});}

test('seller history is scoped to authenticated owner even when another owner is requested',async()=>{
 const {env,fetcher,state}=makeEnv({sellerActive:true});
 const draft={...reviewImportedKit(approvedKit).suggestions,presentation:'proposal',officialConfirmed:true,
  quoteMode:'catalog',sourceKitId:approvedKit.id,state:'CE',municipality:'Canindé',municipalityIbgeId:'2302800',
  year:2027,pr:.77,customerName:'Cliente A'};
 const options={official:true,fetcher,clock:()=>now,cryptoImpl:webcrypto};
 const a=await handleShare(req({action:'create',draft}),env,options);assert.equal(a.status,201);
 state.uid='44444444-4444-4444-8444-444444444444';
 const b=await handleShare(req({action:'create',draft:{...draft,customerName:'Cliente B'}}),env,options);assert.equal(b.status,201);
 const result=await handleShare(req({action:'history',ownerId:sellerUid}),env,options);
 assert.equal(result.status,200);
 const items=(await result.json()).items;assert.equal(items.length,1);assert.equal(items[0].ownerId,state.uid);assert.equal(items[0].customerName,'Cliente B');
 state.sellerActive=false;
 assert.equal((await handleShare(req({action:'history'}),env,options)).status,403);
});

test('superadmin e vendedor recebem todos os kits publicados sem duplicar IDs',async()=>{
 const {WW_IDS}=await import('../technical-analysis/fotus-catalog.mjs');
 const make=id=>({id,kind:'kit',title:'Kit',price:1000,active:true,approved:true,
  payload:{potenciaKwp:2.48,placas:4,moduloWp:620,moduloFabricante:'Módulo',inversor:'Inversor 3 kW',quantidadeInversores:1,
   tipoRede:'Trifásico 380 V',fixacao:'Solo',componentesIncluidos:['4 × módulo']}});
 const published=[
  ...WW_IDS.slice(0,1633).map(make),
  ...Array.from({length:256},(_,i)=>make('WW-SE-'+i.toString(16).toUpperCase().padStart(14,'0'))),
  ...Array.from({length:20},(_,i)=>({...make('WW-SOO-FOR-'+String(i+1).padStart(2,'0')),
   payload:{...make('x').payload,statusHomologacao:'CANDIDATO_SOO_CC'}})),
  ...Array.from({length:40},(_,i)=>make('WW-CAT-TEST-'+i))
 ];
 for(const role of ['admin','seller']){
  const {env,fetcher}=makeEnv({role,uid:role==='admin'?adminUid:sellerUid,isSuperAdmin:role==='admin',catalog:[approvedKit]});
  const res=await realHandleShare(req({action:'kits'}),env,{official:true,fetcher,readCatalog:async()=>published,clock:()=>now,cryptoImpl:webcrypto});
  assert.equal(res.status,200,role);const {kits}=await res.json();
  const byId=new Map(kits.map(k=>[k.id,k]));
  assert.equal(byId.size,kits.length);
  for(const p of published){assert.equal(byId.get(p.id)?.commercial?.priceCents,130000,role+' '+p.id);}
  assert.equal(byId.get('WW-SOO-FOR-01').payload.statusHomologacao,'CANDIDATO_SOO_CC');
 }
});


test('kit retirado não aparece e não pode emitir proposta',async()=>{
 const removed={...approvedKit,id:'WW-FOTUS-60-70-SOLO-40'};
 const {env,fetcher}=makeEnv();
 const options={official:true,fetcher,readCatalog:async()=>[removed,approvedKit],clock:()=>now,cryptoImpl:webcrypto};
 const list=await realHandleShare(req({action:'kits'}),env,options);
 assert.equal(list.status,200);
 assert.deepEqual((await list.json()).kits.map(k=>k.id),[approvedKit.id]);
 const create=await realHandleShare(req({action:'create',draft:{quoteMode:'catalog',sourceKitId:removed.id,
  presentation:'proposal',officialConfirmed:true,state:'CE',municipality:'Canindé',municipalityIbgeId:'2302800'}}),env,options);
 assert.equal(create.status,400);
});
