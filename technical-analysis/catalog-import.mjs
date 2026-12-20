import {importCatalogKit} from './quote-core.mjs';
import {lookupTechnicalSku} from './technical-inventory.mjs';
import {analyzeKitStructure} from './structure-engineering.mjs';
import {assessCatalogKit} from './kit-readiness.mjs';
import {resolveModuleModel} from './module-identification.mjs';
import {inferCommercialFields,autoEngineeringForKit} from './auto-engineering.mjs';
import {findEmbrastecBoxReference} from './electrical-profiles.mjs';
import {restoreFotusComposition} from './fotus-composition-evidence.mjs';
const text=v=>typeof v==='string'?v.trim():'';
export const CATALOG_FIXED_FIELDS=['moduleCount','moduleWp','moduleManufacturer','moduleModel',
 'inverterCount','inverterKw','inverterManufacturer','inverterModel',
 'structureCount','structureManufacturer','structureModel','protectionCount','protectionManufacturer','protectionModel'];

// Only the fields consumed by the catalog's RDA/cable calculator go into a proposal.
// In particular, the catalog payload and its private commercial fields never do.
export function connectionKitForProposal(row){
 const p=row?.payload||{};
 const equipment=/^(?:(\d+)\s*(?:[x×]\s*)?)?(?:micro[- ]?inversor|inversor)(?:es|\(es\))?(?=\s|$)/;
 const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const brand=normalize(text(p.inversor).split('|')[0]);
 const brandLine=v=>{const m=/^\d+\s*[x×]\s*([^|]+)\|/.exec(v);return !!m&&brand.length>=3&&normalize(m[1])===brand;};
 return {id:row.id,payload:{tipoRede:text(p.tipoRede),inversor:text(p.inversor),
  componentesIncluidos:Array.isArray(p.componentesIncluidos)?p.componentesIncluidos.filter(v=>typeof v==='string'&&(equipment.test(normalize(v))||brandLine(normalize(v)))).map(v=>v.slice(0,250)).slice(0,100):[]}};
}

export function reviewImportedKit(catalogRow){
 const {row,source:compositionSource}=restoreFotusComposition(catalogRow);
 const k=importCatalogKit(row),p=row.payload;
 const rawPrice=typeof row.price==='number'||typeof row.price==='string'&&row.price.trim()?Number(row.price):NaN;
 const quoteOnly=p.somenteCotacao===true;
 const storedPriceCents=Number.isFinite(rawPrice)&&rawPrice>0&&Number.isSafeInteger(Math.round(rawPrice*100))?Math.round(rawPrice*100):null;
 const priceCents=quoteOnly?null:storedPriceCents;
 const lines=k.components.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
 const parse=line=>{const m=line.match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m&&Number.isSafeInteger(Number(m[1]))&&Number(m[1])>0?{quantity:Number(m[1]),description:m[2].trim()}:null;};
 const modules=lines.map(parse).filter(x=>x&&/^(?:m[oó]dulos?|pain[eé]is?)\b/i.test(x.description));
 const moduleReference=lookupTechnicalSku(text(p.moduleSku||p.moduloSku||p.module_id)),inverterReference=lookupTechnicalSku(text(p.inverterSku||p.inversorSku||p.inverter_id));
 const auto=inferCommercialFields(row),engineering=autoEngineeringForKit(row),structureAnalysis=analyzeKitStructure(row);
 return {sourceKitId:k.sourceKitId,priceCents,storedPriceCents,quoteOnly,lines,compositionSource,moduleDescription:modules.length===1?modules[0].description:auto._moduleDescription,inverterDescription:k.inverterDescription,fixation:k.fixation,moduleReference,inverterReference,engineering,structureAnalysis,connectionKit:connectionKitForProposal(catalogRow),moduleIdentity:resolveModuleModel(p),readiness:assessCatalogKit(row,engineering),suggestions:{title:k.title,...Object.fromEntries(Object.entries(auto).filter(([key])=>!key.startsWith('_')))},needsReview:true};
}

// Technical findings remain visible in the proposal, but do not suppress the
// catalog's independently approved selling price.
export function technicalKitIssue(review){
 const e=review.engineering;
 if(e?.status==='constraint_exceeded'||e?.status==='micro_constraint_exceeded')return 'Limite elétrico excedido no cenário analisado.';
 if(!['preliminary_unvalidated','micro_preliminary'].includes(e?.status))return 'Arranjo ou limites elétricos pendentes.';
 // A commercial study can use the documented envelope when every candidate
 // datasheet was included in the electrical calculation. The supplied lot
 // remains unconfirmed in the technical notes until the factory code is known.
 if(!e.module?.model&&!e.moduleCandidates?.length)return 'Fichas elétricas do módulo indisponíveis.';
 if(e.inverter?.currentScopeNote||e.layout?.alerts.length)return 'Revisar as condições elétricas indicadas no estudo.';
 if(review.structureAnalysis?.nominalStatus!=='sufficient')return 'Confirmar capacidade nominal da estrutura.';
 if(review.suggestions.protectionCount>0){
  const clamper=/^clamper$/i.test(review.suggestions.protectionManufacturer)&&/\b6E\s*\/\s*6S\b.*\b1040\s*V\b/i.test(review.suggestions.protectionModel)
   &&e.layout?.protectionVoltageLimitV===1000;
  const box=findEmbrastecBoxReference(review.suggestions.protectionModel);
  const embrastec=box&&review.suggestions.protectionCount===1&&e.layout?.protectionVoltageLimitV===box.maxV
   &&e.layout.strings<=box.inputs&&e.layout.mppts.every(mppt=>!mppt.strings||
    mppt.iscTotal/mppt.strings<=box.maxInputA);
  if(!clamper&&!embrastec)return 'Confirmar o código e os limites da string box.';
 }
 return null;
}
export function commercialKitIssue(review){
 // reviewImportedKit already rejects inconsistent module counts and power.
 // The server separately checks the approved price and exact catalog revision.
 return null;
}
export async function readApprovedKits(db){
 const {data,error}=await db.auth.getUser(),user=data?.user;
 if(error||user?.app_metadata?.wwsolar_role!=='admin'||String(user.app_metadata.wwsolar_password_change_required)==='true')throw Error('Sessão administrativa não autorizada.');
 const pageSize=200,rows=[];
 for(let offset=0;;offset+=pageSize){
  const r=await db.from('wwsolar_catalog').select('id,kind,title,price,payload,active,approved')
   .eq('kind','kit').eq('active',true).eq('approved',true).order('title').order('id').range(offset,offset+pageSize-1);
  if(r.error)throw Error('Não foi possível consultar kits cadastrados.');
  const page=r.data||[];
  rows.push(...page.filter(x=>x.kind==='kit'&&x.active===true&&x.approved===true));
  if(page.length<pageSize)return rows;
 }
}
export const syntheticKits=[{id:'DEMO-10',kind:'kit',title:'Kit demonstrativo 10 kWp',price:13333.33,active:true,approved:true,payload:{placas:20,moduloWp:500,potenciaKwp:10,moduloFabricante:'Fabricante exemplo',inversor:'Inversor demonstrativo 8 kW',quantidadeInversores:1,fixacao:'Solo',componentesIncluidos:['20 × módulo fictício 500 W','1 × inversor fictício 8 kW','3 × kit solo fictício','1 × string box fictícia','2 × cabo solar rolo 50 m']}}];
