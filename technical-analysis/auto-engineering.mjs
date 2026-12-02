import {resolveModuleModel} from './module-identification.mjs';
// Only exact document-backed electrical records. These are PRELIMINARY associations,
// not manufacturer attestations of each supplier kit or an executive design.
const MODULE_620=Object.freeze({
 model:'SP-N16B/132HG620W',manufacturer:'SOLAR N PLUS',wp:620,
 vmp:40.74,voc:49.08,imp:15.22,isc:16.08,vocTempCoefficient:-0.0025,
 vmpTempCoefficient:null,maxSystemV:1500,seriesFuseA:30,
 document:'Solar N Plus SP-N16B/132HG (compósito), V4.1 de 16/06/2025, tabela 620 W'
});
const INVERTER_60=Object.freeze({
 model:'ASW60K-LT-G3',manufacturer:'Solplanet',acW:60000,maxDcW:90000,maxDcV:1100,
 mpptMinV:200,mpptMaxV:1000,startupV:250,maxStringsPerMppt:2,
 mpptMaxImp:[40,32,32,40,32],mpptMaxIsc:[60,48,48,60,48],
 maxStringImp:20,
 document:'Solplanet ASW45/50/60K-LT-G3, ficha técnica Out/2023, coluna ASW60K-LT-G3'
});
const clean=s=>typeof s==='string'?s.trim():'';
const decimal=s=>Number(String(s).replace(',','.'));
const first=(str,rx)=>{const m=clean(str).match(rx);return m?m[0]:'';};
export function inferCommercialFields(row){
 const p=row?.payload||{},lines=(Array.isArray(p.componentesIncluidos)?p.componentesIncluidos:[]).filter(x=>typeof x==='string');
 const listed=lines.map(line=>{const m=line.trim().match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m?{quantity:Number(m[1]),text:m[2].trim()}:null;}).filter(Boolean);
 const get=re=>listed.find(x=>re.test(x.text));
 const module=get(/^(?:m[oó]dulos?|pain[eé]is?)\b/i),structure=listed.find(x=>/^(?:kit\s+(?:de\s+)?(?:estrutura|solo|telhado|fixa[cç][aã]o)|estrutura)\b/i.test(x.text)&&!/\b(?:microinversor|RSD)\b/i.test(x.text)),protection=get(/^string\s*box\b/i);
 const inverter=clean(p.inversor),fixation=clean(p.fixacao);
 const make=first(inverter,/\b(?:Solplanet|Auxsol|Deye|Solis|SAJ|Leapton|Growatt|Goodwe|Rockcore|Sungrow|Huawei|Fronius)\b/i);
 const rate=inverter.match(/\b(\d+(?:[,.]\d+)?)\s*k\s*w\b/i);
 const moduleDesc=module?.text||'';
 const knownModule=/\bSolar\s*N\s*Plus\b/i.test(clean(p.moduloFabricante)+' '+moduleDesc)
   && Number(p.moduloWp)===620 && /\b(?:fibra\s*de\s*vidro|frame\s*comp[oó]sito)\b/i.test(moduleDesc);
 const knownInverter=/\bSolplanet\b/i.test(inverter)&&/\bASW\s*60\s*k\s*w\b/i.test(inverter)
   && /\bLT\s*[- ]?G3\b|\bLTG3\b/i.test(inverter);
 const identity=resolveModuleModel(p),moduleModel=identity.model;
 const inverterModel=knownInverter?INVERTER_60.model:inverter.replace(new RegExp('^'+make+'\\s*','i'),'').slice(0,180);
 const maker=first(fixation+' '+(structure?.text||''),/\b(?:CCM|PRATYC)\b/i);
 const boxMaker=first(protection?.text||'',/\b(?:Clamper|Embrastec|Proauto)\b/i);
 const rated=rate?decimal(rate[1]):null;
 return {
  moduleCount:Number.isSafeInteger(p.placas)?p.placas:'',
  moduleWp:Number.isFinite(p.moduloWp)?p.moduloWp:'',
  moduleManufacturer:clean(p.moduloFabricante),moduleModel,
  inverterCount:Number.isSafeInteger(p.quantidadeInversores)&&p.quantidadeInversores>0?p.quantidadeInversores:'',
  inverterKw:Number.isFinite(rated)&&rated>0?rated:'',
  inverterManufacturer:make,inverterModel,
  structureManufacturer:maker,structureModel:fixation||structure?.text||'',
  structureCount:Number.isSafeInteger(structure?.quantity)?structure.quantity:'',
  protectionCount:Number.isSafeInteger(protection?.quantity)?protection.quantity:0,
  protectionManufacturer:boxMaker,
  protectionModel:protection?.text||'',
  costReais:'',
  _matchedModule:knownModule,_matchedInverter:knownInverter,
  _moduleDescription:moduleDesc,_structureDescription:structure?.text||'',
  _protectionDescription:protection?.text||''
 };
}
function normalizedModule(k){return {...k};}
function planWiring(totalModules,{minCellC=5,rearCurrentGain=0.25,designShortFactor=1.25,protectionV=1000}={}){
 if(!Number.isSafeInteger(totalModules)||totalModules<1||totalModules>100000)return null;
 const m=MODULE_620,v=INVERTER_60,correction=1+m.vocTempCoefficient*(minCellC-25);
 if(correction<=0||rearCurrentGain<0||rearCurrentGain>0.4||designShortFactor<1)return null;
 const minLength=Math.ceil(v.startupV/m.vmp);
 const vocModule=m.voc*correction;
 const maxLength=Math.min(Math.floor(v.maxDcV/vocModule),Math.floor(v.mpptMaxV/m.vmp),protectionV?Math.floor(protectionV/vocModule):Infinity);
 if(maxLength<minLength)return null;
 const imp=m.imp*(1+rearCurrentGain),isc=m.isc*designShortFactor*(1+rearCurrentGain);
 const caps=v.mpptMaxImp.map((max,i)=>Math.min(v.maxStringsPerMppt,Math.floor((max+1e-9)/imp),Math.floor((v.mpptMaxIsc[i]+1e-9)/isc)));
 let best=null;
 const occupancies=[];
 function occupancy(i,groups,strings){
  if(i===5){if(strings>0)occupancies.push([...groups]);return;}
  for(let c=0;c<=caps[i];c++)occupancy(i+1,[...groups,c],strings+c);
 }
 occupancy(0,[],0);
 for(const counts of occupancies){
  const n=counts.reduce((a,x)=>a+x,0),used=counts.filter(Boolean).length;
  if(totalModules<n*minLength||totalModules>n*maxLength)continue;
  const mid=totalModules/n,lo=Math.max(minLength,Math.floor(mid)-2),hi=Math.min(maxLength,Math.ceil(mid)+2);
  function assign(i,left,lengths){
   if(i===5){
    if(left!==0)return;
    const active=lengths.filter((l,j)=>counts[j]>0),spread=Math.max(...active)-Math.min(...active);
    const score=spread*1000+(5-used)*12+n*.2+Math.max(...active)*.01;
    if(!best||score<best.score)best={score,counts:[...counts],lengths:[...lengths],strings:n,used,spread};
    return;
   }
   if(counts[i]===0){assign(i+1,left,[...lengths,0]);return;}
   for(let len=lo;len<=hi;len++)if(counts[i]*len<=left)assign(i+1,left-counts[i]*len,[...lengths,len]);
  }
  assign(0,totalModules,[]);
 }
 if(!best)return null;
 const mppts=best.counts.map((strings,i)=>{
  const length=best.lengths[i],vocCold=length?vocModule*length:0,vmpStc=length?m.vmp*length:0;
  return {mppt:i+1,strings,modulesPerString:length,modules:strings*length,
   vocCold,vmpStc,impTotal:strings*imp,iscDesignTotal:strings*isc,
   maxImp:v.mpptMaxImp[i],maxIsc:v.mpptMaxIsc[i],
   utilizationImpPercent:strings?100*strings*imp/v.mpptMaxImp[i]:0,
   utilizationIscPercent:strings?100*strings*isc/v.mpptMaxIsc[i]:0};
 });
 return {totalModules,strings:best.strings,mppts,minCellC,rearCurrentGainPercent:rearCurrentGain*100,
  designShortFactor,protectionVoltageLimitV:protectionV,minSeriesAtStc:minLength,maxSeriesByKnownVoltage:maxLength,
  status:'preliminary_unvalidated',alerts:[
   'Arranjo preliminar; definir orientação, inclinação, sombreamento e áreas físicas.',
   'Coeficiente térmico de Vmp não informado na ficha consultada: verificar tensão MPPT a quente e partida em campo.',
   'Temperatura mínima de célula e ganho bifacial são cenários ilustrativos, não dados locais validados.',
   'Verificar topologia e limites efetivos de cada proteção, conectores, fusíveis, cabos e corrente por entrada.',
   'A associação do modelo comercial ao datasheet precisa de conferência pelo código completo do fornecedor.'
  ]};
}
export function autoEngineeringForKit(row){
 const c=inferCommercialFields(row),p=row?.payload||{};
 if(!c._matchedModule||!c._matchedInverter||c.inverterCount!==1||!Number.isSafeInteger(p.placas)||p.placas*Number(p.moduloWp)>INVERTER_60.maxDcW)return null;
 const boxText=c._protectionDescription;
 const protectionV=/clamper/i.test(boxText)?1000:null;
 const layout=planWiring(p.placas,{protectionV});
 if(!layout)return {status:'needs_configuration',module:normalizedModule(MODULE_620),inverter:{...INVERTER_60},reason:'Sem arranjo preliminar nas hipóteses conservadoras; verificar documentação e divisão dos circuitos.'};
 return {status:'preliminary_unvalidated',module:normalizedModule(MODULE_620),inverter:{...INVERTER_60},
  layout,documentSources:[MODULE_620.document,INVERTER_60.document],
  association:'Correspondência comercial presumida a partir da descrição; confirmar SKU/modelo exato.',
  structureReview:'Estrutura, fundação, ambiente corrosivo e capacidade de módulos por conjunto exigem validação independente.'};
}
