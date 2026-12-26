import {estimateGeneration,sellingPriceCents} from './core.mjs';
import {buildPublicSnapshot} from './share-core.mjs';
import {municipalIrradiance} from './municipal-irradiance.mjs';
const text=(v)=>typeof v==='string'?v.trim():'';
export const AREA_PER_MODULE_M2=2.69;
export const AREA_DISCLAIMER='Estimativa de referência. Não substitui vistoria ou avaliação técnica. A área necessária pode variar conforme as dimensões dos módulos, o layout, o telhado e os afastamentos da instalação.';
export function estimateKitArea(moduleCount){
 if(typeof moduleCount!=='number'||!Number.isSafeInteger(moduleCount)||moduleCount<1)return null;
 const tenths=Math.floor((moduleCount*269+5)/10);
 const areaM2=tenths/10;
 const formatted=areaM2.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
 return {moduleCount,areaM2,formatted,label:'Área estimada: aproximadamente '+formatted+' m²',disclaimer:AREA_DISCLAIMER};
}
export function importCatalogKit(row){
 if(!row||row.kind!=='kit'||row.active!==true||row.approved!==true||!text(row.id))throw Error('Kit não ativo ou aprovado');
 const p=row.payload||{},n=p.placas,w=p.moduloWp;
 if(!Number.isSafeInteger(n)||n<1||!Number.isFinite(w)||w<=0)throw Error('Quantidade ou potência de módulo ausente');
 const dcKwp=n*w/1000;
 if(!Number.isFinite(p.potenciaKwp)||Math.abs(p.potenciaKwp-dcKwp)>.02)throw Error('Potência do kit inconsistente');
 return {sourceKitId:row.id,title:text(row.title),moduleCount:n,moduleWp:w,dcKwp,moduleManufacturer:text(p.moduloFabricante),moduleModel:'',inverterDescription:text(p.inversor),inverterCount:p.quantidadeInversores,fixation:text(p.fixacao),components:Array.isArray(p.componentesIncluidos)?structuredClone(p.componentesIncluidos):[],costCents:null,acKw:null,technicalStatus:'pending'};
}
export function prepareQuote(d){
 if(!d||!Number.isSafeInteger(d.moduleCount)||d.moduleCount<1||!Number.isFinite(d.moduleWp)||d.moduleWp<=0)throw Error('Confira quantidade e potência dos módulos');
 if(!Number.isSafeInteger(d.inverterCount)||d.inverterCount<1||!Number.isFinite(d.inverterKw)||d.inverterKw<=0)throw Error('Confira quantidade e potência dos inversores');
 const dcKwp=d.moduleCount*d.moduleWp/1000,acKw=d.inverterCount*d.inverterKw;
 const irradiance=d.useMunicipalIrradiance===true?municipalIrradiance(d.municipality):d;
 const generation=estimateGeneration({year:d.year,dcKwp,pr:d.pr,monthlyHsp:irradiance.monthlyHsp,source:irradiance.source});
 const mode=d.quoteMode??'custom';
 if(!['catalog','custom'].includes(mode))throw Error('Selecione a origem do orçamento');
 let salePriceCents,priceStatus='fixed';
 if(mode==='catalog'){
  if(!text(d.sourceKitId))throw Error('Selecione um kit cadastrado');
  if(d.catalogQuoteOnly===true){
   // Supplier price is reference-only and may not be published as a firm quote.
   salePriceCents=null;
   priceStatus='on_request';
  }else{
   if(!Number.isSafeInteger(d.catalogPriceCents)||d.catalogPriceCents<=0)throw Error('Kit sem preço de venda disponível');
   salePriceCents=d.catalogPriceCents;
  }
 }else salePriceCents=sellingPriceCents(d.costCents,2500);
 const equipment=[{kind:'Módulo',manufacturer:d.moduleManufacturer,model:d.moduleModel,quantity:d.moduleCount},{kind:'Inversor',manufacturer:d.inverterManufacturer,model:d.inverterModel,quantity:d.inverterCount}];
 if(d.structureCount>0)equipment.push({kind:'Estrutura',manufacturer:d.structureManufacturer,model:d.structureModel,quantity:d.structureCount});
 if(d.protectionCount>0)equipment.push({kind:'Proteção CC',manufacturer:d.protectionManufacturer,model:d.protectionModel,quantity:d.protectionCount});
 const raw=buildPublicSnapshot({project:{title:d.title,municipality:d.municipality,state:d.state,dcKwp,acKw},generation,alternatives:[{label:'Kit fotovoltaico',salePriceCents,priceStatus,structure:{manufacturer:d.structureManufacturer,model:d.structureModel},equipment,technicalStatus:'pending'}]});
 // Public fields are reconstructed, never spread the draft or internal data.
 const composition=Array.isArray(d.reviewedComposition)?d.reviewedComposition.map(v=>{if(typeof v!=='string'||!v.trim()||v.length>250||/R\$|preço de custo|margem comercial/i.test(v))throw Error('Revise a descrição pública dos componentes');return v.trim();}):[];
 if(mode==='catalog'&&d.projectPricing&&Number.isSafeInteger(d.projectPricing.priceCents)&&
   [30000,40000,50000,60000,70000,80000,90000].includes(d.projectPricing.priceCents)){
  composition.push('Projeto elétrico de homologação incluído · '+(d.projectPricing.priceCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' · TRT paga pelo contratante');
 }
 if(composition.length>100)throw Error('Composição extensa demais');
 const publicGeneration=d.useMunicipalIrradiance===true
  ?{...raw.generation,basis:irradiance.basis,...(irradiance.sourceUrl?{sourceUrl:irradiance.sourceUrl}:{})}
  :raw.generation;
 return {schemaVersion:2,project:raw.project,generation:publicGeneration,quote:{...raw.alternatives[0],composition},disclaimer:raw.disclaimer};
}

export function prepareProposal(draft, snapshot = prepareQuote(draft), technical = null, structureAnalysis = null, connectionKit = null) {
 const proposalDetail=draft.proposalDetail??'complete';
 if(!['simple','complete'].includes(proposalDetail))throw Error('Formato de proposta inválido.');
 const customerName=text(draft.customerName).replace(/\s+/g,' ').normalize('NFC');
 if(!customerName||customerName.length>120||/\p{Cc}|\p{Cf}/u.test(customerName))throw Error('Informe um nome de cliente válido, com até 120 caracteres.');
 const {project,generation,quote,disclaimer}=snapshot;
 return {
  schemaVersion:4,project:{...project,customerName},generation,quote,disclaimer,technical,structureAnalysis,
  ...(proposalDetail==='simple'?{proposalDetail}:{}),
  ...(draft.quoteMode==='catalog'&&connectionKit?{connectionKit}:{} )
 };
}
