import {includedProjectPrice,isExcludedKit} from './project-pricing.mjs';
import {wwReference} from './fotus-catalog.mjs';
import {readPublicKitCatalog,isPublicSnapshotId} from './public-kit-catalog.mjs';
import {prepareQuote,prepareProposal} from './quote-core.mjs';
import {hashShareToken,generateShareToken,isShareToken,sealShareName,openShareName,sealHistoryName,openHistoryName,sealHistoryToken,openHistoryToken} from './share-core.mjs';
import {reviewImportedKit,CATALOG_FIXED_FIELDS,commercialKitIssue,technicalKitIssue} from './catalog-import.mjs';
import {findCearaMunicipality} from './ceara-municipios.mjs';
import {COMMERCIAL_MUNICIPALITY_IDS} from './municipal-irradiance.mjs';
import {autoEngineeringForDraft} from './auto-engineering.mjs';
export const DAY_MS=86400000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE='https://drutoqwkjzdsirqthdux.supabase.co';
// Lote comercial aprovado diretamente no catálogo, consultado pela API autenticada.
const isPublishedFotusBatch=id=>typeof id==='string'&&/^WW-FOTUS-(30-40|40-50|50-60|60-70)-(CERAMICA|SOLO)-\d{2}$/.test(id);
const HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const response=(status,data)=>new Response(JSON.stringify(data),{status,headers:HEADERS});
function commercialApproval(row,review,approvals){
 const issue=commercialKitIssue(review);
 const approval=approvals[row.id];
 if(issue)return {issue,priceCents:null};
 if(!Array.isArray(approval)||!Number.isSafeInteger(approval[0])||approval[0]<=0||
    review.storedPriceCents!==approval[0]||!Number.isFinite(Date.parse(approval[1]))||
    Date.parse(row.updated_at)!==Date.parse(approval[1])){
  return {issue:'Preço ou composição sem aprovação para esta versão do kit.',priceCents:null};
 }
 return {issue:null,priceCents:approval[0]};
}
async function releaseList(env,legacy){
 let results;
 try{
  const page=await env.TECHNICAL_DB.prepare('SELECT kit_id,price_cents,catalog_updated_at FROM pilot_kit_approvals').all();
  results=page.results;
 }catch{throw new HttpError(503,'Liberações comerciais indisponíveis.');}
 if(!Array.isArray(results))throw new HttpError(503,'Liberações comerciais indisponíveis.');
 const saved={};
 for(const x of results){
  if(/^[A-Za-z0-9_-]{1,100}$/.test(x.kit_id)&&Number.isSafeInteger(x.price_cents)&&x.price_cents>0&&
     typeof x.catalog_updated_at==='string'&&Number.isFinite(Date.parse(x.catalog_updated_at)))
   saved[x.kit_id]=[x.price_cents,x.catalog_updated_at];
 }
 return {...legacy,...saved};
}
async function body(req){
 if(!(req.headers.get('content-type')||'').toLowerCase().startsWith('application/json'))throw new HttpError(415,'Formato inválido.');
 const reader=req.body?.getReader();if(!reader)throw new HttpError(400,'Corpo obrigatório.');
 const chunks=[];let total=0;while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>32768){await reader.cancel();throw new HttpError(413,'Dados acima do limite.');}chunks.push(value);}
 const buf=new Uint8Array(total);let off=0;for(const c of chunks){buf.set(c,off);off+=c.byteLength;}
 try{const j=JSON.parse(new TextDecoder().decode(buf));if(!j||typeof j!=='object'||Array.isArray(j))throw Error();return j;}catch{throw new HttpError(400,'Dados inválidos.');}
}
async function authorizeActor(req,env,fetcher,official){
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{30,8192}$/.test(auth))throw new HttpError(401,'Sessão obrigatória.');
 if(!env.CATALOG_PUBLISHABLE_KEY)throw new HttpError(503,'Autorização ainda não configurada.');
 const h={apikey:env.CATALOG_PUBLISHABLE_KEY,Authorization:auth};
 let r;
 try{r=await fetcher(BASE+'/auth/v1/user',{headers:h,redirect:'manual'});}catch(e){const name=e?.name==='TypeError'?'TYPE_ERROR':e?.name==='Error'?'ERROR':'OTHER';const msg=String(e?.message||'').toLowerCase();const code=msg.includes('redirect')?'REDIRECT':msg.includes('fetch')?'FETCH':msg.includes('network')?'NETWORK':'UNKNOWN';throw new HttpError(503,'Autenticação indisponível [AUTH_NETWORK_'+name+'_'+code+'].');}
 if(r.status>=300&&r.status<400)throw new HttpError(503,'Autenticação redirecionada inesperadamente [AUTH_REDIRECT].');
 if(r.status===401||r.status===403)throw new HttpError(401,'Sessão inválida.');
 if(!r.ok)throw new HttpError(503,'Autenticação indisponível [AUTH_UPSTREAM].');
 let u;try{u=await r.json();}catch{throw new HttpError(503,'Resposta de autenticação inválida [AUTH_JSON].');}
 if(!UUID.test(u.id||'')||String(u.app_metadata?.wwsolar_password_change_required)==='true')throw new HttpError(403,'Acesso não autorizado.');
 const role=u.app_metadata?.wwsolar_role;
 if(role==='admin'){
  let row;
  try{row=await env.TECHNICAL_DB.prepare('SELECT user_id FROM technical_admins WHERE user_id=? AND enabled=1').bind(u.id).first();}catch{throw new HttpError(503,'Autorização técnica indisponível [ADMIN_DB].');}
  if(!row)throw new HttpError(403,'Acesso técnico não habilitado.');
  return {id:u.id,role:'admin',fullName:null,headers:h};
 }
 if(official&&role==='seller'){
  const sellerUrl=new URL(BASE+'/rest/v1/wwsolar_sellers');
  sellerUrl.searchParams.set('select','user_id,full_name,active');
  sellerUrl.searchParams.set('user_id','eq.'+u.id);
  sellerUrl.searchParams.set('active','eq.true');
  let sr;
  try{sr=await fetcher(sellerUrl.toString(),{headers:h,redirect:'manual'});}catch{throw new HttpError(503,'Verificação de vendedor indisponível [SELLER_NETWORK].');}
  if(sr.status>=300&&sr.status<400)throw new HttpError(503,'Verificação de vendedor redirecionada [SELLER_REDIRECT].');
  if(sr.status===401||sr.status===403)throw new HttpError(403,'Acesso de vendedor não autorizado.');
  if(!sr.ok)throw new HttpError(503,'Verificação de vendedor indisponível [SELLER_UPSTREAM].');
  let srows;try{srows=await sr.json();}catch{throw new HttpError(503,'Resposta de vendedor inválida [SELLER_JSON].');}
  if(!Array.isArray(srows)||srows.length!==1||srows[0]?.user_id!==u.id||srows[0]?.active!==true)throw new HttpError(403,'Acesso de vendedor desativado ou não habilitado.');
  const fullName=typeof srows[0].full_name==='string'?srows[0].full_name.trim()||null:null;
  return {id:u.id,role:'seller',fullName,headers:h};
 }
 throw new HttpError(403,'Acesso não autorizado.');
}
async function validatedDraft(d,actor,fetcher,pilot,readCatalog){
 let engineering=null,structureAnalysis=null,technicalIssue=null,connectionKit=null;
 if(!d||typeof d!=='object'||Array.isArray(d))throw new HttpError(400,'Orçamento inválido.');
 // DEV guard: no real customer publication until technical/authorization homologation.
 if(!pilot&&d.demoConfirmed!==true)throw new HttpError(400,'Homologação exige confirmação de dados fictícios.');
 const proposal=d.presentation==='proposal';
 if(d.state!=='CE'||!findCearaMunicipality(d.municipality)||d.municipalityIbgeId!==findCearaMunicipality(d.municipality).id)throw new HttpError(400,'Município deve ser selecionado da lista oficial do Ceará.');
 if(pilot&&(!proposal||d.quoteMode!=='catalog'||!COMMERCIAL_MUNICIPALITY_IDS.includes(d.municipalityIbgeId)||d.officialConfirmed!==true)){
  throw new HttpError(400,'Selecione uma das cidades atendidas e confirme as condições da proposta.');
 }
 if(d.quoteMode==='catalog'){
  if(typeof d.sourceKitId!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(d.sourceKitId))throw new HttpError(400,'Kit inválido.');
  if(isExcludedKit(d.sourceKitId))throw new HttpError(400,'Kit retirado do catálogo.');
  let r,publishedRow=null;
  if(pilot){
   let catalog;try{catalog=await readCatalog(fetcher);}catch{throw new HttpError(503,'Catálogo público indisponível.');}
   publishedRow=catalog.find(x=>x.id===d.sourceKitId)||null;
   if(!publishedRow)throw new HttpError(400,'Kit fora do catálogo oficial de propostas.');
  }
  if(publishedRow){
   r=new Response(JSON.stringify([publishedRow]),{status:200});
  }else if(actor.role==='seller'){
   r=await fetcher(BASE+'/rest/v1/rpc/wwsolar_seller_catalog_kits',{method:'POST',headers:{...actor.headers,'Content-Type':'application/json'},body:JSON.stringify({p_kit_id:d.sourceKitId}),redirect:'manual'});
  }else{
   const url=new URL(BASE+'/rest/v1/wwsolar_catalog');url.searchParams.set('select','id,kind,title,price,payload,active,approved,updated_at');url.searchParams.set('id','eq.'+d.sourceKitId);url.searchParams.set('kind','eq.kit');url.searchParams.set('active','eq.true');url.searchParams.set('approved','eq.true');
   r=await fetcher(url.toString(),{headers:actor.headers,redirect:'manual'});
  }
  if(r.status>=300&&r.status<400)throw new HttpError(503,'Consulta do kit redirecionada [CATALOG_REDIRECT].');
  if(!r.ok)throw new HttpError(400,'Consulta do kit indisponível.');
  const rows=await r.json();if(!Array.isArray(rows)||rows.length!==1)throw new HttpError(400,'Kit não disponível.');
  const k=reviewImportedKit(rows[0]);if(!k.priceCents&&!k.quoteOnly)throw new HttpError(400,'Kit sem preço de venda.');
  for(const key of CATALOG_FIXED_FIELDS){const v=k.suggestions[key];if(v!==''&&v!==null&&v!==undefined&&d[key]!==v)throw new HttpError(400,'Composição alterada: utilize kit personalizado.');}
  engineering=k.engineering;
  structureAnalysis=k.structureAnalysis;
  connectionKit=k.connectionKit;
  technicalIssue=technicalKitIssue(k);
  if(pilot&&['constraint_exceeded','micro_constraint_exceeded'].includes(k.engineering?.status))
   throw new HttpError(409,'O estudo elétrico deste kit indica limite excedido. A emissão aguarda revisão do dimensionamento.');
  const approval=pilot?(publishedRow?{issue:null,priceCents:k.storedPriceCents}:commercialApproval(rows[0],k,pilot)):null;
  if(approval?.issue)throw new HttpError(409,approval.issue);
  const commercialFields=pilot?Object.fromEntries([
   'title','structureManufacturer','structureModel','structureCount','protectionManufacturer','protectionModel','protectionCount'
  ].filter(key=>k.suggestions[key]!==''&&k.suggestions[key]!=null).map(key=>[key,k.suggestions[key]])):{};
  const baseCents=approval?.priceCents??k.priceCents;
  const priced=includedProjectPrice({...rows[0],kind:'kit',price:baseCents===null?null:baseCents/100});
  if(!priced.projectPricing&&baseCents!==null)throw new HttpError(409,'Faixa do projeto elétrico de homologação a confirmar.');
  d={...d,...commercialFields,catalogPriceCents:priced.price===null?null:Math.round(priced.price*100),catalogQuoteOnly:!pilot&&k.quoteOnly,projectPricing:priced.projectPricing,reviewedComposition:k.lines};
 }
 // Both modes use a server-calculated, allowlisted DTO, not a client snapshot.
 let snapshot;
 try{snapshot=prepareQuote(proposal?{...d,useMunicipalIrradiance:true}:d);}
 catch{throw new HttpError(400,'Confira as informações do orçamento.');}
 if(d.quoteMode!=='catalog')engineering=autoEngineeringForDraft(d);
 if(proposal){
  try{
   const result=prepareProposal(d,snapshot,engineering,structureAnalysis,connectionKit);
   return pilot?{...result,publication:'official_pilot',technicalReview:{issue:technicalIssue}}:result;
  }catch(e){throw new HttpError(400,e.message);}
 }
 return engineering?{...snapshot,technical:engineering}:snapshot;
}
export async function handleShare(request,env,{clock=Date.now,fetcher=(...args)=>globalThis.fetch(...args),cryptoImpl=globalThis.crypto,official=false,readCatalog=readPublicKitCatalog}={}){
 try{
  if(request.method!=='POST')return response(405,{error:'Método não permitido.'});
  const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return response(403,{error:'Origem não permitida.'});
  if(!env.TECHNICAL_DB)return response(503,{error:'Armazenamento indisponível.'});
  let data;try{data=await body(request);}catch(e){if(e instanceof HttpError)throw e;throw new HttpError(400,'Não foi possível ler os dados [REQUEST_BODY].');}const now=clock();
  if(data.action==='read'){
   if(!isShareToken(data.token)||data.token.includes('.')!==official)throw new HttpError(404,'Relatório indisponível.');
   const hash=await hashShareToken(data.token,cryptoImpl);
   const row=await env.TECHNICAL_DB.prepare('SELECT r.snapshot_json,l.expires_ms FROM technical_links l JOIN technical_reports r ON r.id=l.report_id WHERE l.token_hash=? AND l.revoked_ms IS NULL AND l.expires_ms>?').bind(hash,now).first();
   if(!row||!Number.isSafeInteger(row.expires_ms)||row.expires_ms<=clock())throw new HttpError(404,'Relatório indisponível ou expirado.');
   const snapshot=JSON.parse(row.snapshot_json);
   if(official){
    if(!/^[0-9a-f]{64}$/.test(env.PILOT_NAME_KEY??''))throw new HttpError(503,'Emissão comercial indisponível.');
    snapshot.project.customerName=await openShareName(data.token,env.PILOT_NAME_KEY,cryptoImpl);
   }
   return response(200,{snapshot,expiresAt:new Date(row.expires_ms).toISOString()});
  }
  if(!['create','revoke','session','kits','history','knowledge','knowledge_detail'].includes(data.action))throw new HttpError(400,'Ação inválida.');
  const actor=await authorizeActor(request,env,fetcher,official);
  const readPublished=()=>readCatalog(fetcher,env.CATALOG_PUBLISHABLE_KEY);
  let pilot=null;
  if(official){
   try{pilot=JSON.parse(env.PILOT_KIT_APPROVALS);}catch{}
   if(!pilot||Array.isArray(pilot)||typeof pilot!=='object'||!Object.keys(pilot).length||
      !/^[0-9a-f]{64}$/.test(env.PILOT_NAME_KEY??''))throw new HttpError(503,'Piloto comercial não configurado.');
  }
  if(data.action==='session'){
   if(!pilot)return response(200,{authorized:true});
   if(actor.role==='seller')return response(200,{authorized:true,pilot:true,role:'seller',isSuperAdmin:false,fullName:actor.fullName});
   let isSuperAdmin=false;
   try{isSuperAdmin=!!(await env.TECHNICAL_DB.prepare('SELECT user_id FROM technical_history_admins WHERE user_id=? AND enabled=1').bind(actor.id).first());}catch{}
   return response(200,{authorized:true,pilot:true,role:'admin',isSuperAdmin});
  }
  if(data.action==='history'){
   if(!official)throw new HttpError(404,'Histórico indisponível.');
   const ownHistory=actor.role==='seller';
   if(!ownHistory&&actor.role!=='admin')throw new HttpError(403,'Histórico restrito ao superadmin.');
   const offset=data.offset??0;
   if(!Number.isSafeInteger(offset)||offset<0||offset>10000)throw new HttpError(400,'Página inválida.');
   let allowed,rows;
   try{
    if(!ownHistory){
     allowed=await env.TECHNICAL_DB.prepare('SELECT user_id FROM technical_history_admins WHERE user_id=? AND enabled=1').bind(actor.id).first();
     if(!allowed)throw new HttpError(403,'Histórico restrito ao superadmin.');
    }
    const query="SELECT r.id, r.owner_id, r.created_ms, l.expires_ms, l.revoked_ms, h.customer_name_sealed, h.link_token_sealed, h.kit_id, COALESCE(h.kit_title,json_extract(r.snapshot_json,'$.project.title')) AS kit_title, h.issuer_name FROM technical_reports r JOIN technical_links l ON l.report_id=r.id LEFT JOIN technical_report_history h ON h.report_id=r.id "+(ownHistory?" WHERE r.owner_id=?":"")+" ORDER BY r.created_ms DESC,r.id DESC LIMIT 51 OFFSET ?";
    const page=await env.TECHNICAL_DB.prepare(query).bind(...(ownHistory?[actor.id,offset]:[offset])).all();
    rows=page.results;
    if(!Array.isArray(rows))throw Error('Invalid history page');
   }catch(e){if(e instanceof HttpError)throw e;throw new HttpError(503,'Histórico temporariamente indisponível.');}
   const items=[];
   for(const row of rows.slice(0,50)){
    let name=null;
    if(row.customer_name_sealed){
     try{name=await openHistoryName(row.id,row.customer_name_sealed,env.PILOT_NAME_KEY,cryptoImpl);}
     catch{throw new HttpError(503,'Não foi possível ler os nomes do histórico.');}
    }
    const active=row.revoked_ms===null&&row.expires_ms>now;
    let token=null;
    if(active&&row.link_token_sealed){
     try{token=await openHistoryToken(row.id,row.link_token_sealed,env.PILOT_NAME_KEY,cryptoImpl);}
     catch{throw new HttpError(503,'Não foi possível ler os links do histórico.');}
    }
    items.push({reportId:row.id,ownerId:row.owner_id||null,sellerName:row.issuer_name||null,customerName:name,kitId:row.kit_id||null,kitTitle:row.kit_title||'Kit não identificado',createdAt:new Date(row.created_ms).toISOString(),expiresAt:new Date(row.expires_ms).toISOString(),revokedAt:row.revoked_ms===null?null:new Date(row.revoked_ms).toISOString(),status:row.revoked_ms!==null?'revogado':active?'ativo':'expirado',token});
   }
   return response(200,{items,nextOffset:rows.length>50?offset+50:null});
  }
  if(pilot&&(data.action==='kits'||data.action==='create'))pilot=await releaseList(env,pilot);
  if(official&&data.action.startsWith('knowledge'))throw new HttpError(404,'Consulta indisponível no piloto.');
  if(data.action.startsWith('knowledge')&&actor.role!=='admin')throw new HttpError(403,'Consulta restrita ao administrador.');
  if(data.action==='knowledge'){
   // Authenticated, read-only query of the independent DEV technical index.
   const query=typeof data.query==='string'?data.query.trim():'';
   if(query.length>80)throw new HttpError(400,'Pesquisa muito extensa.');
   if(query&&query.length<2)throw new HttpError(400,'Informe ao menos dois caracteres.');
   let rows,total,coverage;
   try{
    const stmt=query
     ?env.TECHNICAL_DB.prepare("SELECT id,manufacturer,model,status FROM wwkb_equipment WHERE manufacturer LIKE ? ESCAPE '\\' OR model LIKE ? ESCAPE '\\' ORDER BY manufacturer,model LIMIT 40")
     :env.TECHNICAL_DB.prepare("SELECT id,manufacturer,model,status FROM wwkb_equipment ORDER BY manufacturer,model LIMIT 40");
    const pattern='%'+query.replace(/[\\%_]/g,c=>'\\'+c)+'%';
    const list=query?await stmt.bind(pattern,pattern).all():await stmt.all();rows=list.results;
    const c=await env.TECHNICAL_DB.prepare("SELECT COUNT(*) AS n FROM wwkb_equipment").first();total=Number(c?.n)||0;
    const s=await env.TECHNICAL_DB.prepare("SELECT (SELECT COUNT(*) FROM wwkb_sources) AS sources,(SELECT COUNT(*) FROM wwkb_specifications) AS specifications,(SELECT status FROM wwkb_batches ORDER BY imported_at DESC LIMIT 1) AS import_status").first();
    coverage={sources:Number(s?.sources)||0,specifications:Number(s?.specifications)||0,complete:s?.import_status==='indexed'};
   }catch{throw new HttpError(503,'Índice técnico DEV ainda não sincronizado.');}
   return response(200,{total,shown:rows.length,coverage,candidates:rows.map(x=>({id:x.id,manufacturer:x.manufacturer,model:x.model,status:'candidato_nao_validado',approvedForCalculation:false})),note:'Dados candidatos extraídos. Não utilizar em dimensionamento sem revisão técnica.'});
  }
  if(data.action==='knowledge_detail'){
   if(!Number.isSafeInteger(data.id)||data.id<1)throw new HttpError(400,'Equipamento inválido.');
   let equipment,origins,observations;
   try{
    equipment=await env.TECHNICAL_DB.prepare('SELECT id,manufacturer,model,status FROM wwkb_equipment WHERE id=?').bind(data.id).first();
    if(!equipment)throw new HttpError(404,'Equipamento não encontrado.');
    origins=(await env.TECHNICAL_DB.prepare('SELECT id,source_type,source_sha,source_page,status FROM wwkb_sources WHERE equipment_id=? ORDER BY id LIMIT 30').bind(data.id).all()).results;
    observations=(await env.TECHNICAL_DB.prepare('SELECT s.parameter,s.value_raw,s.normalization_method,s.status,f.source_sha,f.source_page FROM wwkb_specifications s JOIN wwkb_sources f ON f.id=s.source_id WHERE f.equipment_id=? ORDER BY s.parameter,s.id LIMIT 120').bind(data.id).all()).results;
   }catch(e){if(e instanceof HttpError)throw e;throw new HttpError(503,'Fontes técnicas indisponíveis.');}
   return response(200,{equipment:{id:equipment.id,manufacturer:equipment.manufacturer,model:equipment.model,status:'candidato_nao_validado'},sources:origins,specifications:observations,approvedForCalculation:false});
  }
  if(data.action==='kits'){
   // Both commercial roles use only the current published catalog.
   if(pilot){
    let published;try{published=await readPublished();}catch{throw new HttpError(503,'Catálogo público indisponível.');}
    const kits=published.filter(x=>!isExcludedKit(x)).map(includedProjectPrice).map(x=>({...x,commercial:{issue:x.price===null?'Faixa do projeto elétrico de homologação a confirmar.':null,priceCents:x.price===null?null:Math.round(Number(x.price)*100),
     technicalIssue:x.payload?.statusHomologacao?.includes('CANDIDATO')?'Composição em revisão técnica.':'Avaliação elétrica preliminar no estudo individual.'}}));
    return response(200,{kits});
   }
   const rows=[];
   if(actor.role==='seller'){
    let r;try{r=await fetcher(BASE+'/rest/v1/rpc/wwsolar_seller_catalog_kits',{method:'POST',headers:{...actor.headers,'Content-Type':'application/json'},body:'{}',redirect:'manual'});}catch{throw new HttpError(503,'Catálogo indisponível [KITS_NETWORK].');}
    if(r.status>=300&&r.status<400)throw new HttpError(503,'Catálogo redirecionado [KITS_REDIRECT].');
    if(!r.ok)throw new HttpError(503,'Catálogo indisponível [KITS_UPSTREAM].');
    let chunk;try{chunk=await r.json();}catch{throw new HttpError(503,'Catálogo indisponível [KITS_JSON].');}
    if(!Array.isArray(chunk))throw new HttpError(503,'Catálogo indisponível.');
    rows.push(...chunk);
   }else{
    const url=new URL(BASE+'/rest/v1/wwsolar_catalog');
    url.searchParams.set('select','id,kind,title,price,payload,active,approved,updated_at');url.searchParams.set('kind','eq.kit');url.searchParams.set('active','eq.true');url.searchParams.set('approved','eq.true');url.searchParams.set('order','id.asc');url.searchParams.set('limit','200');
    // Read-only pagination with a hard bound: never silently omit newer registered kits.
    let complete=false;
    for(let page=0;page<20;page++){
     url.searchParams.set('offset',String(page*200));
     let r;try{r=await fetcher(url.toString(),{headers:actor.headers,redirect:'manual'});}catch{throw new HttpError(503,'Catálogo indisponível [KITS_NETWORK].');}
     if(r.status>=300&&r.status<400)throw new HttpError(503,'Catálogo redirecionado [KITS_REDIRECT].');
     if(!r.ok)throw new HttpError(503,'Catálogo indisponível [KITS_UPSTREAM].');
     let chunk;try{chunk=await r.json();}catch{throw new HttpError(503,'Catálogo indisponível [KITS_JSON].');}
     if(!Array.isArray(chunk))throw new HttpError(503,'Catálogo indisponível.');
     rows.push(...chunk);
     if(chunk.length<200){complete=true;break;}
    }
    if(!complete)throw new HttpError(503,'Catálogo excedeu limite de leitura [KITS_LIMIT].');
   }
   let publishedIds=new Set();
   if(pilot){try{const published=await readPublished();publishedIds=new Set(published.map(p=>p.id));rows.push(...published);}catch{throw new HttpError(503,'Catálogo público indisponível.');}}
   const keys=['placas','moduloWp','potenciaKwp','moduloFabricante','tipoModulo','modeloModulo','moduloModelo','moduleModel','modeloModuloFabricante','moduloModeloFabricante','inversor','quantidadeInversores','tipoRede','fixacao','componentesIncluidos','somenteCotacao','statusHomologacao','moduleSku','moduloSku','module_id','inverterSku','inversorSku','inverter_id'];
   // O catálogo público é a fonte vigente quando o mesmo ID também existe no cadastro comercial.
   const uniqueRows=[...new Map(rows.map(x=>[x.id,x])).values()];
   const kits=uniqueRows.filter(x=>!isExcludedKit(x)&&x.kind==='kit'&&x.active===true&&x.approved===true).map(x=>{
    const kit={id:x.id,wwCode:x.wwCode,kind:x.kind,title:x.title,price:x.price,active:true,approved:true,payload:Object.fromEntries(keys.filter(k=>Object.hasOwn(x.payload||{},k)).map(k=>[k,x.payload[k]]))};
    if(!pilot)return kit;
    let commercial={issue:'Cadastro do kit precisa de revisão.',priceCents:null,technicalIssue:null};
    if(publishedIds.has(x.id))commercial={issue:null,priceCents:Math.round(Number(x.price)*100),technicalIssue:x.payload?.statusHomologacao?.includes('CANDIDATO')?'Composição em revisão técnica.':'Avaliação elétrica preliminar no estudo individual.'};
    else try{const reviewed=reviewImportedKit(kit);commercial={...commercialApproval(x,reviewed,pilot),technicalIssue:technicalKitIssue(reviewed)};}catch{}
    if(commercial.priceCents===null)return {...kit,price:null,commercial};
    const priced=includedProjectPrice({...kit,price:commercial.priceCents/100});
    return {...priced,commercial:{...commercial,issue:priced.price===null?'Faixa do projeto elétrico de homologação a confirmar.':commercial.issue,priceCents:priced.price===null?null:Math.round(priced.price*100)}};
   });
   const visibleKits=actor.role==='seller'?kits.filter(k=>k.commercial&&!k.commercial.issue&&Number.isSafeInteger(k.commercial.priceCents)&&k.commercial.priceCents>0):kits;
   return response(200,{kits:visibleKits});
  }
  if(data.action==='revoke'){
   if(!UUID.test(data.reportId||''))throw new HttpError(400,'Identificador inválido.');
   await env.TECHNICAL_DB.prepare('UPDATE technical_links SET revoked_ms=? WHERE report_id IN (SELECT id FROM technical_reports WHERE id=? AND owner_id=?) AND revoked_ms IS NULL').bind(now,data.reportId,actor.id).run();
   return response(200,{ok:true});
  }
  const snapshot=await validatedDraft(data.draft,actor,fetcher,pilot,readPublished);
  const id=cryptoImpl.randomUUID(),secret=await generateShareToken(cryptoImpl);
  const token=pilot?await sealShareName(secret,snapshot.project.customerName,env.PILOT_NAME_KEY,cryptoImpl):secret;
  const historyName=pilot?await sealHistoryName(id,snapshot.project.customerName,env.PILOT_NAME_KEY,cryptoImpl):null;
  const historyToken=pilot?await sealHistoryToken(id,token,env.PILOT_NAME_KEY,cryptoImpl):null;
  if(pilot)delete snapshot.project.customerName;
  const hash=await hashShareToken(token,cryptoImpl),created=clock(),expires=created+DAY_MS;
  await env.TECHNICAL_DB.batch([
   env.TECHNICAL_DB.prepare('INSERT INTO technical_reports(id,owner_id,snapshot_json,created_ms) VALUES(?,?,?,?)').bind(id,actor.id,JSON.stringify(snapshot),created),
   env.TECHNICAL_DB.prepare('INSERT INTO technical_links(token_hash,report_id,created_ms,expires_ms,revoked_ms) VALUES(?,?,?,?,NULL)').bind(hash,id,created,expires),
   ...(pilot?[env.TECHNICAL_DB.prepare('INSERT INTO technical_report_history(report_id,customer_name_sealed,kit_id,kit_title,link_token_sealed,issuer_name) VALUES(?,?,?,?,?,?)').bind(id,historyName,data.draft.sourceKitId,snapshot.project.title,historyToken,actor.role==='seller'?actor.fullName:null)]:[])
  ]);
  return response(201,{reportId:id,token,expiresAt:new Date(expires).toISOString()});
 }catch(e){if(e instanceof HttpError)return response(e.status,{error:e.message});return response(503,{error:'Serviço temporariamente indisponível [SHARE_RUNTIME].'});}
}

