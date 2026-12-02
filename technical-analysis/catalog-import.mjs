import {importCatalogKit} from './quote-core.mjs';
import {lookupTechnicalSku} from './technical-inventory.mjs';
import {analyzeKitStructure} from './structure-engineering.mjs';
import {assessCatalogKit} from './kit-readiness.mjs';
import {resolveModuleModel} from './module-identification.mjs';
import {inferCommercialFields,autoEngineeringForKit} from './auto-engineering.mjs';
const text=v=>typeof v==='string'?v.trim():'';
export const CATALOG_FIXED_FIELDS=['moduleCount','moduleWp','moduleManufacturer','moduleModel',
 'inverterCount','inverterKw','inverterManufacturer','inverterModel','structureCount','protectionCount'];

export function reviewImportedKit(row){
 const k=importCatalogKit(row),p=row.payload;
 const rawPrice=typeof row.price==='number'||typeof row.price==='string'&&row.price.trim()?Number(row.price):NaN;
 const quoteOnly=p.somenteCotacao===true;
 const priceCents=Number.isFinite(rawPrice)&&rawPrice>0&&Number.isSafeInteger(Math.round(rawPrice*100))&&!quoteOnly?Math.round(rawPrice*100):null;
 const lines=k.components.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
 const parse=line=>{const m=line.match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m&&Number.isSafeInteger(Number(m[1]))&&Number(m[1])>0?{quantity:Number(m[1]),description:m[2].trim()}:null;};
 const parsed=lines.map(parse).filter(Boolean),find=re=>parsed.filter(x=>re.test(x.description));
 const modules=find(/^(?:m[oó]dulos?|pain[eé]is?)\b/i),structures=find(/^(?:kit\s+(?:telhado|fixa[cç][aã]o|solo|estrutura)|estrutura)\b/i),protections=find(/^string\s*box\b/i);
 const moduleReference=lookupTechnicalSku(text(p.moduleSku||p.moduloSku||p.module_id)),inverterReference=lookupTechnicalSku(text(p.inverterSku||p.inversorSku||p.inverter_id));
 const auto=inferCommercialFields(row),engineering=autoEngineeringForKit(row),structureAnalysis=analyzeKitStructure(row);
 return {sourceKitId:k.sourceKitId,priceCents,quoteOnly,lines,moduleDescription:modules.length===1?modules[0].description:auto._moduleDescription,inverterDescription:k.inverterDescription,fixation:k.fixation,moduleReference,inverterReference,engineering,structureAnalysis,moduleIdentity:resolveModuleModel(p),readiness:assessCatalogKit(row,engineering),suggestions:{title:k.title,...Object.fromEntries(Object.entries(auto).filter(([key])=>!key.startsWith('_')))},needsReview:true};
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
