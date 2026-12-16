// Nominal capacity from catalog composition and manuals; NOT a structural approval.
const clean=x=>typeof x==='string'?x.trim():'';
const parse=line=>{const m=clean(line).match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m?{quantity:Number(m[1]),description:m[2].trim()}:null;};
const valid=x=>Number.isSafeInteger(x)&&x>=0;
export const isStructureKitDescription=text=>/^(?:kits?\s+(?:de\s+)?(?:estrutura|solo|telhado|fixa[cç][aã]o|para\s+(?:telhado|solo))|estrutura)\b/i.test(text)
 && !/\b(?:microinversor|RSD)\b/i.test(text);
export function analyzeKitStructure(row){
 const p=row?.payload||{},text=Array.isArray(p.componentesIncluidos)?p.componentesIncluidos.filter(x=>typeof x==='string'):[];
 const matched=text.map(parse).filter(x=>x&&isStructureKitDescription(x.description));
 const entry=matched.length===1?matched[0]:null,fixation=clean(p.fixacao),description=entry?.description||'',label=fixation+' '+description;
 const brand=/\bPRATYC\b/i.test(label)?'PRATYC':/\bCCM\b/i.test(label)?'CCM':null;
 const soil=/\b(?:solo|monoposte)\b/i.test(label),roof=/\b(?:telhado|cer[aâ]mic[oa]|fibrocimento)\b/i.test(label);
 const capacities=[...new Set([...label.matchAll(/\b(?:para\s+)?(\d{1,2})\s+m[oó]dulos\b/gi)].map(x=>Number(x[1])))];
 const cap=capacities.length===1&&capacities[0]>0&&capacities[0]<=32?capacities[0]:null;
 const count=p.placas,sets=entry&&valid(entry.quantity)&&entry.quantity>0?entry.quantity:null;
 if(!valid(count)||count<1)return null;
 const total=sets!==null&&cap!==null?sets*cap:null,diff=total===null?null:total-count;
 const manual=brand==='PRATYC'&&soil&&cap===8?
 {title:'PRATYC Solo 8 Módulos, Manual de Instalação, páginas 4–9 e 15',assembly:'Duas linhas de 4 módulos por conjunto; configuração parcial pendente',wind:'Até 50 m/s declarados nas condições do manual',foundation:'Sugestões de fundação e pitch dependem da avaliação do solo e do projeto civil',maxModule:null}:
 brand==='CCM'&&soil&&cap===8?
 {title:'CCM Monoposte 8 Módulos, manual referência 860007410 — confirmar variante entregue',assembly:'Geometria e montagem específicas da variante',wind:'Até 180 km/h declarados conforme condições do manual',foundation:'Exige avaliação de solo, fundação, ancoragem e cargas',maxModule:{lengthMm:2465,widthMm:1134}}:null;
 const solarN=clean(p.moduloFabricante).toUpperCase()==='SOLAR N PLUS'&&Number(p.moduloWp)===620&&text.some(x=>/Solar\s*N\s*Plus.*620\s*W.*(?:fibra\s*de\s*vidro|comp[oó]sito)/i.test(x));
 const dimensions=solarN?{lengthMm:2382,widthMm:1134,document:'Solar N Plus SP-N16B/132HG620W, ficha V4.1'}:null;
 const envelope=manual?.maxModule&&dimensions?dimensions.lengthMm<=manual.maxModule.lengthMm&&dimensions.widthMm<=manual.maxModule.widthMm:null;
 const warnings=[];
 if(matched.length>1)warnings.push('Há diferentes itens de estrutura; não somar capacidades sem separar suas configurações.');
 if(total===null)warnings.push('Quantidade de conjuntos ou capacidade por conjunto não identificada documentalmente.');
 if(diff!==null&&diff<0)warnings.push('Capacidade nominal insuficiente: faltam '+(-diff)+' posições.');
 if(diff!==null&&diff>0)warnings.push('Existem '+diff+' posições nominais não utilizadas; montagem parcial de mesa depende de validação do fabricante.');
 if(manual)warnings.push('Confirmar que o manual corresponde ao SKU/modelo efetivamente entregue.');
 if(envelope===true)warnings.push('Dimensões nominais dentro do limite citado; tolerâncias e zonas de grampeamento ainda não verificadas.');
 if(envelope===false)warnings.push('Dimensões do módulo excedem o limite citado: não considerar compatível.');
 if(manual?.maxModule===null)warnings.push('O manual PRATYC consultado não comprovou o envelope dimensional do módulo; conferir a compatibilidade.');
 if(!manual)warnings.push('Manual específico da estrutura ainda não vinculado; quantidade comercial não constitui homologação mecânica.');
 warnings.push('Validar vento local, corrosividade, fixação, fundação e configuração física das mesas.');
 return {brand,description,fixation,installation:soil?'Solo':roof?'Cobertura':'A confirmar',
  suppliedSets:sets,capacityPerSet:cap,requiredSets:cap?Math.ceil(count/cap):null,
  totalCapacity:total,modules:count,remainingPositions:diff,
  nominalStatus:diff===null?'unknown':diff<0?'deficit':'sufficient',
  manual,moduleDimensions:dimensions,withinNominalEnvelope:envelope,warnings};
}
