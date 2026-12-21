import {readFotusCatalog,EXTRA_WW_CODES} from './fotus-catalog.mjs';
export function isPublicSnapshotId(id){
 return typeof id==='string'&&(id.startsWith('FOTUS-DEV-')||Object.hasOwn(EXTRA_WW_CODES,id)||/^WW-SE-[A-F0-9]{14}$/.test(id));
}
export async function readSouCatalog(fetcher){
 const r=await fetcher('https://catalogo.wwplatform.com.br/dados/ww-kits-sou-20261219.json',{redirect:'manual'});
 if(!r.ok)throw Error('Catálogo Sou Energy indisponível');
 const d=await r.json();
 const expected=({'ww-sou-20261219-v1':252,'ww-sou-20261219-v2':256})[d.version];
 if(!Number.isSafeInteger(expected)||d.status!=='HOMOLOGACAO'||d.count!==expected||!Array.isArray(d.items)||d.items.length!==expected)throw Error('Catálogo Sou Energy inválido');
 const seen=new Set();
 return d.items.map(p=>{
  const q=p?.payload;
  if(!/^WW-SE-[A-F0-9]{14}$/.test(p?.id||'')||seen.has(p.id)||p.kind!=='kit'||p.active!==true||p.approved!==false||
   !Number.isFinite(p.price)||p.price<=0||!q||q.statusHomologacao!=='CANDIDATO_STC'||
   !Number.isSafeInteger(q.placas)||q.placas<1||!Number.isFinite(q.moduloWp)||q.moduloWp<=0||
   !Number.isFinite(q.potenciaKwp)||Math.abs(q.potenciaKwp-q.placas*q.moduloWp/1000)>.02||
   !q.moduloFabricante||!q.inversor||!q.tipoRede||!q.fixacao||!Array.isArray(q.componentesIncluidos)||
   !q.componentesIncluidos.length||q.componentesIncluidos.some(v=>typeof v!=='string'||!v.trim()))throw Error('Kit Sou Energy inválido');
  seen.add(p.id);
  return {...p,approved:true};
 });
}
const CATALOG_ORIGIN='https://catalogo.wwplatform.com.br';
const SUPABASE='https://drutoqwkjzdsirqthdux.supabase.co';
const publicFields=['placas','moduloWp','potenciaKwp','geracaoMensalKwh','faixaGeracaoKwh',
 'moduloFabricante','tipoModulo','modeloModulo','moduloModelo','moduleModel','modeloModuloFabricante',
 'moduloModeloFabricante','inversor','quantidadeInversores','tipoRede','fixacao','componentesIncluidos',
 'somenteCotacao','statusHomologacao','moduleSku','moduloSku','module_id','inverterSku','inversorSku','inverter_id'];
export function publishedKitTitle(p){
 const q=p.payload;
 return 'Kit Solar '+Number(q.potenciaKwp).toLocaleString('pt-BR',{maximumFractionDigits:3})+' kWp · '+String(q.moduloFabricante).trim()+' '+q.moduloWp+' Wp';
}
function validatePublishedKit(p){
 const q=p?.payload;
 if(!p||!/^[-A-Za-z0-9_]{3,100}$/.test(p.id||'')||p.kind!=='kit'||p.active!==true||
  typeof p.title!=='string'||!Number.isFinite(Number(p.price))||Number(p.price)<=0||!q||
  !Number.isSafeInteger(q.placas)||q.placas<1||!Number.isFinite(q.moduloWp)||q.moduloWp<=0||
  !Number.isFinite(q.potenciaKwp)||Math.abs(q.potenciaKwp-q.placas*q.moduloWp/1000)>.02||
  !q.moduloFabricante||!q.inversor||!q.tipoRede||!q.fixacao||
  !Array.isArray(q.componentesIncluidos)||!q.componentesIncluidos.length||
  q.componentesIncluidos.some(v=>typeof v!=='string'))throw Error('Kit publicado inválido');
 return {...p,title:publishedKitTitle(p),price:Number(p.price),approved:true,payload:Object.fromEntries(publicFields.filter(k=>Object.hasOwn(q,k)).map(k=>[k,q[k]]))};
}
async function publicRpc(fetcher,key,name){
 if(!key)throw Error('Catálogo comercial não configurado');
 const rows=[];
 for(let offset=0;offset<20000;offset+=500){
  const r=await fetcher(SUPABASE+'/rest/v1/rpc/'+name+'?order=id.asc&limit=500&offset='+offset,{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',redirect:'manual'});
  if(!r.ok)throw Error('Catálogo comercial indisponível');
  const page=await r.json();if(!Array.isArray(page))throw Error('Catálogo comercial inválido');
  rows.push(...page);if(page.length<500)return rows;
 }
 throw Error('Limite do catálogo comercial atingido');
}
export async function readPublicKitCatalog(fetcher,key){
 const r=await fetcher(CATALOG_ORIGIN+'/dados/catalogo-publicacao-v1.json',{redirect:'manual'});
 if(!r.ok)throw Error('Publicação indisponível');
 const manifest=await r.json();
 if(manifest.version!==1||!Array.isArray(manifest.groups)||typeof manifest.databaseIdPattern!=='string')
  throw Error('Publicação inválida');
 const snapshots=manifest.groups.flatMap(g=>{
  if(!Array.isArray(g.items)||g.items.length!==g.count)throw Error('Grupo público inválido');
  return g.items;
 });
 if(snapshots.length!==manifest.count)throw Error('Publicação incompleta');
 const rule=new RegExp(manifest.databaseIdPattern);
 const [catalog,details]=await Promise.all([
  publicRpc(fetcher,key,'wwsolar_public_catalog_v2'),
  publicRpc(fetcher,key,'wwsolar_public_kit_details_dev')
 ]);
 const byId=new Map(details.map(d=>[d.id,d.details]));
 const database=catalog.filter(p=>p.kind==='kit'&&p.active===true&&p.approved===true&&rule.test(p.id))
  .map(p=>({...p,payload:{...p.payload,...(byId.get(p.id)||{})}}));
 const rows=[...snapshots,...database].map(validatePublishedKit);
 if(new Set(rows.map(p=>p.id)).size!==rows.length)throw Error('Kit publicado duplicado');
 return rows;
}
