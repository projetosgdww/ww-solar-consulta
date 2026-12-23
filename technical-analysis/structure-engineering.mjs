// Nominal capacity from the catalog composition; mechanical compatibility is pending.
const clean=x=>typeof x==='string'?x.trim():'';
const parse=line=>{const m=clean(line).match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m?{quantity:Number(m[1]),description:m[2].trim()}:null;};
const valid=x=>Number.isSafeInteger(x)&&x>=0;
export const isStructureKitDescription=text=>/^(?:kits?\s+(?:de\s+)?(?:estrutura|solo|telhado|laje|mini[\s-]+trilho|fixa[cç][aã]o|para\s+(?:telhado|solo|laje))|estrutura|mesa\s+(?:de\s+)?solo|fixa[cç][aã]o\s+(?:cer[aâ]mic[oa]|met[aá]lic[oa]|fibrocimento))\b/i.test(text)
 && !/\b(?:micro[\s-]*inversor(?:es)?|RSD)\b/i.test(text);
export function analyzeKitStructure(row){
 const p=row?.payload||{},text=Array.isArray(p.componentesIncluidos)?p.componentesIncluidos.filter(x=>typeof x==='string'):[];
 const matched=text.map(parse).filter(x=>x&&isStructureKitDescription(x.description));
 const entry=matched.length===1?matched[0]:null,fixation=clean(p.fixacao),description=entry?.description||'',label=fixation+' '+description;
 const brand=['PRATYC','CCM','SSM','TECH ESTRUTURAS','SOLAR GROUP','SUNFIX']
  .find(x=>new RegExp('\\b'+x+'\\b','i').test(label))||null;
 const soil=/\b(?:solo|monoposte)\b/i.test(label),roof=/\b(?:telhados?|cer[aâ]mic[oa]s?|fibrocimento|met[aá]lic[oa]s?|laje)\b/i.test(label);
 // Commercial descriptions can use "1MÓDULO" or "4 MÓDULOS".
 const capacities=[...new Set([...label.matchAll(/\b(\d{1,2})\s*(?:m[oó]dulos?|pain[eé]is|paineis)\b/gi)].map(x=>Number(x[1])))];
 const cap=capacities.length===1&&capacities[0]>0&&capacities[0]<=32?capacities[0]:null;
 const count=p.placas,sets=entry&&valid(entry.quantity)&&entry.quantity>0?entry.quantity:null;
 if(!valid(count)||count<1)return null;
 const total=sets!==null&&cap!==null?sets*cap:null,diff=total===null?null:total-count;
 const solarN=clean(p.moduloFabricante).toUpperCase()==='SOLAR N PLUS'&&Number(p.moduloWp)===620&&text.some(x=>/Solar\s*N\s*Plus.*620\s*W.*(?:fibra\s*de\s*vidro|comp[oó]sito)/i.test(x));
 const tcl=clean(p.moduloFabricante).toUpperCase()==='TCL'&&Number(p.moduloWp)>=605&&Number(p.moduloWp)<=630&&text.some(x=>/HSM-ND66-GR\b/i.test(x));
 const ronma=clean(p.moduloFabricante).toUpperCase()==='RONMA SOLAR'&&Number(p.moduloWp)===620&&
  /bifacial/i.test(label+' '+clean(p.tipoModulo)+' '+text.join(' '))&&/comp[oó]sito/i.test(text.join(' '));
 const dimensions=tcl?{lengthMm:2382,widthMm:1134,document:'TCL HSM-ND66-GR · ficha oficial'}:solarN?{lengthMm:2382,widthMm:1134,document:'Solar N Plus SP-N16B/132HG620W, ficha V4.1'}:
  ronma?{lengthMm:2382,widthMm:1134,document:'Ronma RM-620W-182R/132TB · referência associada, confirmar variante'}:null;
 const ccmSolo=soil&&brand==='CCM'&&/\b860007410\b/.test(label)&&cap===8;
 // Supplier manual is a reference for a complete assembly, not a count of
 // the hooks listed in the commercial composition.
 const h1=/\bgancho\s+para\s+madeira\s+com\s+perfil\s+H1\s+em\s+PRFV\s+2[,.]40\s*m\b/i.test(label)
  && /telhas?\s+cer[aâ]mic/i.test(label);
 const pratycMetal=/\bPRATYC\b/i.test(label)&&
  /\bprisioneiro\s+para\s+metal\b/i.test(label)&&/\bperfil\s+(?:em\s+alum[ií]nio\s+|de\s+)?2[,.]40\s*m\b/i.test(label);
 const pratycWoodEstimate=/\bPRATYC\b/i.test(label)&&
  /\bprisioneiro\s+para\s+madeira\b/i.test(label)&&/\bperfil\s+(?:em\s+alum[ií]nio\s+|de\s+)?2[,.]40\s*m\b/i.test(label);
 const pratycWood=/\bPRATYC\b/i.test(label)&&
  /\bgancho\s+para\s+madeira\s+com\s+perfil\s+em\s+alum[ií]nio\s+2[,.]40\s*m\b/i.test(label)&&/telhas?\s+cer[aâ]mic/i.test(label);
 // A stated capacity describes a complete kit. Individual fasteners do not
 // establish how many complete kits were supplied.
 const declaredKit=text.find(x=>/\bkit\s+(?:de\s+)?fixa[çc][aã]o\s+(?:para|p\s*\/)\s*\d{1,2}\s*(?:m[oó]dulos?|pain[eé]is|paineis)\b/i.test(x));
 const declaredMatch=declaredKit?.match(/\bkit\s+(?:de\s+)?fixa[çc][aã]o\s+(?:para|p\s*\/)\s*(\d{1,2})\s*(?:m[oó]dulos?|pain[eé]is|paineis)\b/i);
 const declaredCap=declaredMatch?Number(declaredMatch[1]):null;
 const declaredReference=!entry&&declaredCap>0&&declaredCap<=32?{
  name:'Kit de fixação · capacidade declarada',capacityPerSet:declaredCap,
  referenceSets:Math.ceil(count/declaredCap),referencePositions:Math.ceil(count/declaredCap)*declaredCap,
  unusedReferencePositions:Math.ceil(count/declaredCap)*declaredCap-count,
  maxWidthMm:null,windMs:null,document:'Descrição comercial do kit de fixação',
  widthExceedsReference:null,componentsDescription:'A capacidade é por conjunto completo. Confirmar quantos conjuntos completos acompanham a oferta.'
 }:null;
 const reference=declaredReference|| (h1?{
  name:'Sou Energy · Gancho cerâmico H1 2,40 m',
  capacityPerSet:4,referenceSets:Math.ceil(count/4),referencePositions:Math.ceil(count/4)*4,
  unusedReferencePositions:Math.ceil(count/4)*4-count,maxWidthMm:1130,windMs:35,
  componentsPerSet:{hooks:6,profiles:4,finalClamps:4,intermediateClamps:6,joints:2},
  document:'Manual Sou Energy, página 16',
  url:'https://static.souenergy.com.br/catalog/product/file/Manual_-_Gancho_Cer_mico_H1_-_2.40m.pdf',
  widthExceedsReference:dimensions?dimensions.widthMm>1130:null,
  componentsDescription:'O kit de referência inclui 6 ganchos, 4 perfis de 2,40 m, 4 grampos finais, 6 intermediários e 2 junções.'
 }:ccmSolo?{
  name:'CCM · monoposte de solo para 8 módulos',
  capacityPerSet:8,referenceSets:Math.ceil(count/8),referencePositions:Math.ceil(count/8)*8,
  unusedReferencePositions:Math.ceil(count/8)*8-count,maxWidthMm:1134,maxLengthMm:2465,
  document:'Fotus · ficha CCM monoposte 860007410, dimensão máxima 2465 × 1134 mm.',
  url:'https://fotus.com.br/suporte/',
  widthExceedsReference:dimensions?dimensions.widthMm>1134:null,
  componentsDescription:'Conjunto monoposte de 8 posições. Conferir trilhos, fixação da moldura compósita, vento e fundação.'
 }:pratycMetal?{
  name:'PRATYC · estrutura fibrometálica com perfil de 2,40 m',
  capacityPerSet:4,referenceSets:Math.ceil(count/4),referencePositions:Math.ceil(count/4)*4,
  unusedReferencePositions:Math.ceil(count/4)*4-count,maxWidthMm:null,windMs:null,
  document:'Manual PRATYC da família fibrometálica, página 16',
  url:'https://download.aldo.com.br/pdfprodutos/Produto444794IdArquivo28356.pdf',
  widthExceedsReference:null,
  componentsDescription:'O conjunto de referência inclui 8 hastes completas, 4 perfis, 4 grampos finais, 6 intermediários e 4 emendas completas.'
 }:pratycWoodEstimate?{
  name:'PRATYC · estimativa por conjunto de 4 módulos',
  estimated:true,capacityPerSet:4,referenceSets:Math.ceil(count/4),referencePositions:Math.ceil(count/4)*4,
  unusedReferencePositions:Math.ceil(count/4)*4-count,maxWidthMm:null,windMs:null,
  document:'Estimativa por família de perfil. Confirmar o conjunto específico com o fabricante.',
  url:null,widthExceedsReference:null,componentsDescription:'A quantidade de prisioneiros não comprova a quantidade de conjuntos completos.'
 }:pratycWood?{
  name:'PRATYC · estrutura telha colonial',
  capacityPerSet:4,referenceSets:Math.ceil(count/4),referencePositions:Math.ceil(count/4)*4,
  unusedReferencePositions:Math.ceil(count/4)*4-count,maxWidthMm:null,windMs:null,
  document:'Manual PRATYC da família telha colonial ESTC4P',
  url:'https://techlux.com.br/storage/products/39/k5ELiB4iq7cxwpQDZ1MfyZGnIFQ1PwEyILPHGxXD.pdf',
  widthExceedsReference:null,componentsDescription:'Confirmar o código do conjunto e as peças fornecidas na composição comercial.'
 }:null);
 const warnings=[];
 if(matched.length>1)warnings.push('Há diferentes itens de estrutura; não somar capacidades sem separar suas configurações.');
 if(total===null)warnings.push('Quantidade de conjuntos ou capacidade por conjunto não identificada documentalmente.');
 if(diff!==null&&diff<0)warnings.push('Capacidade nominal insuficiente: faltam '+(-diff)+' posições.');
 if(diff!==null&&diff>0)warnings.push('Existem '+diff+' posições nominais não utilizadas; montagem parcial de mesa depende de validação do fabricante.');
 if(reference){
  warnings.push((reference.estimated?'Estimativa':'Referência nominal')+' de '+reference.capacityPerSet+' módulos por conjunto completo. Conferir a composição fornecida e a montagem com o responsável técnico.');
  if(reference.windMs)warnings.push('O manual de referência informa 35 m/s e largura de até 1.130 mm. Conferir a versão cadastrada e o vento de projeto.');
  else if(!declaredReference) warnings.push(reference.estimated?'A capacidade por conjunto é uma estimativa de família. Confirmar o modelo e a classe de vento.':'A referência PRATYC consultada é da família indicada no manual. Confirmar o modelo fornecido e a classe de vento indicada no cadastro.');
  if(reference.widthExceedsReference)warnings.push('A largura do módulo cadastrado difere da referência. Avaliar a adaptação em campo com o responsável técnico.');
 }
 warnings.push('Compatibilidade mecânica da estrutura pendente; a capacidade comercial não comprova montagem e fixação.');
 warnings.push('Verificar vento local, corrosividade, fixação, fundação e configuração física antes do projeto.');
 const fixationItems=text.map(parse).filter(x=>x&&/^(?:gancho|parafuso|suporte|prisioneiro)\b/i.test(x.description));
 return {brand:brand||(reference?'Sou Energy · referência':null),description,fixation,fixationItems,reference,installation:soil?'Solo':roof?'Cobertura':'A confirmar',
  suppliedSets:sets,capacityPerSet:cap||reference?.capacityPerSet||null,requiredSets:(cap||reference?.capacityPerSet)?Math.ceil(count/(cap||reference.capacityPerSet)):null,
  totalCapacity:total,modules:count,remainingPositions:diff,
  nominalStatus:diff===null?'unknown':diff<0?'deficit':'sufficient',
  manual:null,moduleDimensions:dimensions,withinNominalEnvelope:reference?.maxLengthMm&&dimensions
   ?dimensions.lengthMm<=reference.maxLengthMm&&dimensions.widthMm<=reference.maxWidthMm:null,warnings};
}

// A reference describes theoretical complete sets, not confirmed supplied sets.
export function structureCapacitySummary(a){
 if(!a||!valid(a.modules)||a.modules<1)return null;
 const actual=valid(a.totalCapacity)&&a.totalCapacity>0;
 const r=a.reference;
 const capacity=actual?a.totalCapacity:r?.referencePositions;
 if(!valid(capacity)||capacity<1)return null;
 const free=Math.max(0,capacity-a.modules),missing=Math.max(0,a.modules-capacity);
 return {capacity,occupied:Math.min(a.modules,capacity),free,missing,
  percent:Math.min(100,100*a.modules/capacity),reference:!actual};
}

// Saved proposals may contain an earlier analysis. Re-evaluate only their
// structural display from the original public composition without changing the quote.
export function resolveSnapshotStructure(snapshot){
 const q=snapshot?.quote,previous=snapshot?.structureAnalysis||null;
 if(!q)return previous;
 const module=q.equipment?.find(e=>e.kind==='Módulo');
 const model=clean(q.structure?.model)||clean(previous?.fixation);
 const maker=clean(q.structure?.manufacturer);
 const fixation=model&&maker?maker+' · '+model:model;
 if(!module||!valid(module.quantity)||!fixation)return previous;
 const result=analyzeKitStructure({payload:{placas:module.quantity,moduloFabricante:module.manufacturer,
  moduloWp:Number(snapshot.project?.dcKwp)*1000/module.quantity,fixacao:fixation,
  componentesIncluidos:Array.isArray(q.composition)?q.composition:[]}});
 if(!result)return previous;
 if(structureCapacitySummary(result))return result;
 return previous;
}
