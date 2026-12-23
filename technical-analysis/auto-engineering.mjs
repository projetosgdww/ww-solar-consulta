import {resolveModuleModel} from './module-identification.mjs';
import {findInverterProfile, findMicroinverterProfile, findModuleCandidates, findEmbrastecBoxReference} from './electrical-profiles.mjs';
import {isStructureKitDescription} from './structure-engineering.mjs';
const clean=s=>typeof s==='string'?s.trim():'';
const decimal=s=>Number(String(s).replace(',','.'));
const first=(str,rx)=>{const m=clean(str).match(rx);return m?m[0]:'';};
export function inferCommercialFields(row){
 const p=row?.payload||{},lines=(Array.isArray(p.componentesIncluidos)?p.componentesIncluidos:[]).filter(x=>typeof x==='string');
 const listed=lines.map(line=>{const m=line.trim().match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m?{quantity:Number(m[1]),text:m[2].trim()}:null;}).filter(Boolean);
 const get=re=>listed.find(x=>re.test(x.text));
 const module=get(/^(?:m[oó]dulos?|pain[eé]l|pain[eé]is)\b/i),structure=listed.find(x=>isStructureKitDescription(x.text)),protection=get(/^string\s*box\b/i);
 const inverter=clean(p.inversor).replace(/^\d+\s*[×x]\s*/i,''),fixation=clean(p.fixacao);
 const inverterComponent=get(/^(?:inversor|micro ?inversor)\b/i)||listed.find(x=>x.text===inverter);
 const inverterBrand=inverter.split('|')[0].trim().toUpperCase();
 const inverterMatches=listed.filter(x=>/^(?:inversor|micro ?inversor)\b/i.test(x.text)||x.text===inverter||
  (inverter.includes('|')&&inverterBrand.length>2&&x.text.toUpperCase().startsWith(inverterBrand+' |')));
 const reportedCount=inverterMatches.length===1?inverterMatches[0].quantity:null;
 const make=first(inverter,/\b(?:Solplanet|Auxsol|Deye|Solis|SAJ|Leapton|Growatt|Goodwe|Rockcore|Sungrow|Huawei|Fronius|Hoymiles|Tsuness)\b/i);
 const rate=inverter.match(/(?:\bGW|\b)(\d+(?:[,.]\d+)?)\s*k\s*w\b/i);
 const namedModules=listed.filter(x=>clean(p.moduloFabricante)&&x.text.toUpperCase().startsWith(clean(p.moduloFabricante).toUpperCase()+' ')&&
  new RegExp('\\b'+Number(p.moduloWp)+'\\s*W\\b','i').test(x.text));
 const moduleDesc=module?.text||(namedModules.length===1?namedModules[0].text:'');
 const rated=rate?decimal(rate[1]):null;
 const identity=resolveModuleModel(p),moduleModel=identity.model;
 const inverterProfile=findInverterProfile(inverter,make,rated,inverterComponent?.text);
 const microProfile=findMicroinverterProfile(inverter,make,rated);
 const isSoollarDraft=/^WW-SOO-(?:00[1-9]|0[1-6][0-9]|07[0-8])$/.test(String(row.id||''));
 const moduleReference=isSoollarDraft&&/^TSUN$/i.test(clean(p.moduloFabricante))&&/bifacial/i.test(moduleDesc)
  ?p.moduloWp===600?{model:'RIO600W-144BIF-2278',manufacturer:'TSUN POWER',wp:600,bifacial:true,voc:53.30,vmp:44.45,imp:13.50,isc:14.19,vocTempCoefficient:-0.0025,maxSystemV:1500,seriesFuseA:30,document:'Ficha 574558 · RIO600W-144BIF-2278, valores STC. Confirmar etiqueta do lote.'}
   :p.moduloWp===630?{model:'RIO630W-132BIF-2384',manufacturer:'TSUN POWER',wp:630,bifacial:true,voc:49.48,vmp:41.02,imp:15.36,isc:16.20,vocTempCoefficient:-0.0025,maxSystemV:1500,seriesFuseA:30,document:'Ficha RIO630W-132BIF-2384, valores STC. Confirmar etiqueta do lote.'}:null:null;
 const soollarMicro=isSoollarDraft&&/^Microinversor Deye S2\.25K-G4 220 V$/i.test(inverter)
  ?{manufacturer:'Deye',model:'SUN-S225G4-EU-Q0',acW:2250,inputs:4,mppts:2,maxDcV:60,mpptMinV:25,mpptMaxV:55,startupV:20,maxImp:16,maxIsc:24,minWp:210,maxWp:790,document:'Ficha SOOLLAR 655554 · SUN-S225G4-EU-Q0, duas entradas por MPPT. Confirmar etiqueta.'}:null;
 const soollarInverter=isSoollarDraft&&/^Inversor SAJ 3K-R5 mono 220 V$/i.test(inverter)
  ?{model:'R5-3K-S1-15',manufacturer:'SAJ',acW:3000,maxDcW:4500,maxDcV:500,mpptMinV:50,mpptMaxV:450,startupV:50,stringsByMppt:[1],mpptMaxImp:[15],mpptMaxIsc:[18],maxStringImp:15,document:'SAJ R5-3K-S1-15. Manual com limite de 4500 Wp e ficha com 6000 Wp; usado limite conservador até confirmar revisão.'}
  :isSoollarDraft&&/^Inversor SAJ 7\.3K-R5 mono 220 V$/i.test(inverter)
  ?{model:'R5-7.3K-S2-15',manufacturer:'SAJ',acW:7300,maxDcW:15000,maxDcV:600,mpptMinV:90,mpptMaxV:550,startupV:100,stringsByMppt:[2,1],mpptMaxImp:[30,15],mpptMaxIsc:[36,18],maxStringImp:null,document:'Ficha SOOLLAR 657996 · SAJ R5-7.3K-S2-15. Confirmar versão do lote.'}:null;
 const isFotusReviewed=/^WW-FOTUS-(?:30-40|40-50|50-60|60-70)-CERAMICA-\d{2}$/.test(String(row.id||''));
 const fotusProfile=isFotusReviewed&&/^SUNGROW 25KW SG-CX-P2$/i.test(inverter)
  ?{manufacturer:'Sungrow',model:'SG25CX-P2',acW:25000,maxDcW:35000,dcPowerRecommended:true,maxDcV:1100,mpptMinV:160,mpptMaxV:1000,startupV:200,stringsByMppt:[2,2,2],mpptMaxImp:[30,30,30],mpptMaxIsc:[40,40,40],maxStringImp:20,document:'Sungrow SG25CX-P2, ficha enviada e manual UEN Ver111 202506. Corrente conservadora de 20 A por conector; confirmar revisão.'}
  :isFotusReviewed&&/^SUNGROW 40KW SG-CX-P2$/i.test(inverter)
  ?{manufacturer:'Sungrow',model:'SG40CX-P2',acW:40000,maxDcW:56000,dcPowerRecommended:true,maxDcV:1100,mpptMinV:160,mpptMaxV:1000,startupV:200,stringsByMppt:[2,2,2,2],mpptMaxImp:[30,30,30,30],mpptMaxIsc:[40,40,40,40],maxStringImp:20,document:'Sungrow SG40CX-P2, ficha enviada e manual UEN Ver111 202506. Corrente conservadora de 20 A por conector; confirmar revisão.'}
  :isFotusReviewed&&/^SOLPLANET ASW 25KW LTG2 PRO$/i.test(inverter)
  ?{manufacturer:'Solplanet',model:'ASW25K-LT-G2-PRO',acW:25000,maxDcW:37500,maxDcV:1100,mpptMinV:150,mpptMaxV:1000,startupV:180,stringsByMppt:[2,2],mpptMaxImp:[40,32],mpptMaxIsc:[60,48],maxStringImp:null,document:'Ficha ASW12K~25K LT-G2 Pro 380 V, coluna 25 kW. Confirmar modelo na etiqueta e limites individuais dos conectores.'}
  :isFotusReviewed&&/^DEYE 33KW G04P3-EU-CM2$/i.test(inverter)
  ?{manufacturer:'Deye',model:'SUN-33K-G04P3-EU-CM2',acW:33000,maxDcW:42900,maxDcV:1100,mpptMinV:200,mpptMaxV:1000,startupV:250,stringsByMppt:[3,3],mpptMaxImp:[40,40],mpptMaxIsc:[60,60],maxStringImp:null,document:'Ficha DEYE SUN-33K-G04P3-EU-CM2. Confirmar limites por conector e modelo na etiqueta.'}
  :isFotusReviewed&&/^DEYE 40KW G04P3-EU-CM3$/i.test(inverter)
  ?{manufacturer:'Deye',model:'SUN-40K-G04P3-EU-CM3',acW:40000,maxDcW:52000,maxDcV:1100,mpptMinV:200,mpptMaxV:1000,startupV:250,stringsByMppt:[3,3,3],mpptMaxImp:[40,40,40],mpptMaxIsc:[60,60,60],maxStringImp:null,document:'Ficha DEYE SUN-40K-G04P3-EU-CM3. Confirmar limites por conector e modelo na etiqueta.'}
  :isFotusReviewed&&/^GoodWe GW50K-SDT-C30$/i.test(inverter)
  ?{manufacturer:'GoodWe',model:'GW50K-SDT-C30',acW:50000,maxDcW:90000,maxDcV:1100,mpptMinV:140,mpptMaxV:1000,startupV:160,stringsByMppt:[2,2,2,2],mpptMaxImp:[40,40,40,40],mpptMaxIsc:[52,52,52,52],maxStringImp:21,document:'Ficha GOODWE GW50K-SDT-C30 380 V. Confirmar modelo na etiqueta e versão fornecida.'}:null;
 const profile=fotusProfile||soollarInverter||soollarMicro||inverterProfile||microProfile;
 const inverterModel=profile?.model||inverter.replace(new RegExp('^'+make+'\\s*','i'),'').slice(0,180);
 const maker=first(fixation+' '+(structure?.text||''),/\b(?:CCM|PRATYC)\b/i);
 const boxMaker=first(protection?.text||'',/\b(?:Clamper|Embrastec|Proauto)\b/i);
 return {
  moduleCount:Number.isSafeInteger(p.placas)?p.placas:'',
  moduleWp:Number.isFinite(p.moduloWp)?p.moduloWp:'',
  moduleManufacturer:clean(p.moduloFabricante),moduleModel,
  inverterCount:Number.isSafeInteger(p.quantidadeInversores)&&p.quantidadeInversores>0?p.quantidadeInversores:Number.isSafeInteger(reportedCount)&&reportedCount>0?reportedCount:'',
  inverterKw:profile?profile.acW/1000:Number.isFinite(rated)&&rated>0?rated:'',
  inverterManufacturer:make,inverterModel,
  structureManufacturer:maker,structureModel:fixation||structure?.text||'',
  structureCount:Number.isSafeInteger(structure?.quantity)?structure.quantity:'',
  protectionCount:Number.isSafeInteger(protection?.quantity)?protection.quantity:0,
  protectionManufacturer:boxMaker,
  protectionModel:protection?.text||'',
  costReais:'',
  _moduleCandidates:moduleReference?[moduleReference]:findModuleCandidates(p,identity,moduleDesc),_inverterProfile:fotusProfile||soollarInverter||inverterProfile,_microProfile:soollarMicro||microProfile,
  _moduleDescription:moduleDesc,_structureDescription:structure?.text||'',
  _protectionDescription:protection?.text||''
 };
}

const minCellC = 5;
const range = values => [Math.min(...values), Math.max(...values)];
const bifacialScenario = modules => modules.some(m => m.bifacial10)
 ? 'Comparação pelo maior valor entre STC e a tabela bifacial de 10% quando constar no datasheet. Outras condições de instalação ainda precisam de avaliação.'
 : modules.some(m => m.bifacial) ? 'O datasheet associado não traz corrente por ganho traseiro para esta potência. Comparação apenas pelos valores STC; ganho local pendente.' : 'Comparação pelos valores STC do datasheet.';

function studyModule(module) {
 const rear = module.bifacial10;
 return {
  voc: Math.max(module.voc, rear?.voc ?? module.voc) * (1 + module.vocTempCoefficient * (minCellC - 25)),
  vmp: module.vmp,
  imp: Math.max(module.imp, rear?.imp ?? module.imp),
  isc: Math.max(module.isc, rear?.isc ?? module.isc)
 };
}

function selectDistribution(total, capacities, minLength, maxLength) {
 if (maxLength < minLength) return null;
 let best = null;
 const assign = (counts, lower, upper, index, left, lengths) => {
  if (index === counts.length) {
   if (left !== 0) return;
   const active = lengths.filter(Boolean);
   const strings = counts.reduce((sum, qty) => sum + qty, 0);
   const spread = Math.max(...active) - Math.min(...active);
   // Prefer independent MPPTs when the electrical limits allow it.
   const inactive = counts.length - active.length;
   const score = inactive * 10000000 + spread * 1000 + strings * .2 + Math.max(...active) * .01;
   if (!best || score < best.score) best = {score, counts, lengths, strings};
   return;
  }
  if (!counts[index]) {
   assign(counts, lower, upper, index + 1, left, [...lengths, 0]);
   return;
  }
  for (let length = lower; length <= upper && counts[index] * length <= left; length++) {
   assign(counts, lower, upper, index + 1, left - counts[index] * length, [...lengths, length]);
  }
 };
 const occupancy = (i, counts, strings) => {
  if (i === capacities.length) {
   if (strings === 0 || total < strings * minLength || total > strings * maxLength) return;
   const mean = total / strings;
   assign(counts, Math.max(minLength, Math.floor(mean) - 2), Math.min(maxLength, Math.ceil(mean) + 2), 0, total, []);
   return;
  }
  for (let qty = 0; qty <= capacities[i]; qty++) occupancy(i + 1, [...counts, qty], strings + qty);
 };
 occupancy(0, [], 0);
 return best;
}

function buildStudy(total, modules, inverter, protectionV) {
 const conditions = modules.map(studyModule);
 const highImp = Math.max(...conditions.map(m => m.imp));
 const highIsc = Math.max(...conditions.map(m => m.isc));
 const limitVoc = Math.min(inverter.maxDcV, ...modules.map(m => m.maxSystemV), protectionV ?? Infinity);
 const minOperatingV = Math.max(inverter.mpptMinV, inverter.startupV ?? inverter.minInputV ?? 0);
 const minLength = Math.max(...conditions.map(m => Math.ceil(minOperatingV / m.vmp)));
 const maxLength = Math.min(...conditions.map(m => Math.floor(Math.min(limitVoc / m.voc, inverter.mpptMaxV / m.vmp))));
 const inputs = inverter.stringsByMppt ?? inverter.mpptMaxImp.map(() => inverter.maxStringsPerMppt);
 const capacities = inputs.map((count, i) => highImp > (inverter.maxStringImp ?? Infinity) ? 0
  : Math.min(count, Math.floor((inverter.mpptMaxImp[i] ?? Infinity) / highImp), Math.floor((inverter.mpptMaxIsc[i] ?? Infinity) / highIsc)));
 const withinPower = total * modules[0].wp <= inverter.maxDcW;
 const pick = caps => selectDistribution(total,caps,minLength,maxLength);
 const valid = withinPower ? pick(capacities) : null;
 // If constraints fail, a test configuration can still be drawn with an explicit exceeded-limit state.
 const oneInput = inputs.length === 1 && inputs[0] === 1;
 const selected = valid ?? pick(inputs) ?? (oneInput ? {counts:[1], lengths:[total], strings:1} : null);
 if (!selected) return null;

 const alerts = [];
 const mppts = selected.counts.map((strings, i) => {
  const length = selected.lengths[i];
  const values = {
   vocCold: range(conditions.map(m => m.voc * length)),
   vmpStc: range(conditions.map(m => m.vmp * length)),
   impTotal: range(conditions.map(m => m.imp * strings)),
   iscTotal: range(conditions.map(m => m.isc * strings))
  };
  const vocCold = values.vocCold[1], vmpStc = values.vmpStc[0];
  const impTotal = values.impTotal[1], iscTotal = values.iscTotal[1];
  const maxImp = inverter.mpptMaxImp[i], maxIsc = inverter.mpptMaxIsc[i];
  if (strings) {
   if (vocCold > limitVoc) alerts.push('MPPT '+(i+1)+': Voc no cenário frio acima do limite CC usado no estudo.');
   if (vmpStc < minOperatingV || values.vmpStc[1] > inverter.mpptMaxV)
    alerts.push('MPPT '+(i+1)+': Vmp em STC fora da faixa de tensão usada no estudo.');
   if (impTotal > (maxImp ?? Infinity) || highImp > (inverter.maxStringImp ?? Infinity)) alerts.push('MPPT '+(i+1)+': corrente de operação acima do limite usado no estudo.');
   if (iscTotal > (maxIsc ?? Infinity)) alerts.push('MPPT '+(i+1)+': corrente de curto-circuito do datasheet acima do limite informado para o inversor.');
  }
  return {mppt:i+1, strings, modulesPerString:length, modules:strings*length,
   vocCold,vmpStc,impTotal,iscTotal,maxImp,maxIsc,ranges:values,
   utilizationImpPercent:maxImp===null?null:100*impTotal/maxImp,utilizationIscPercent:maxIsc===null?null:100*iscTotal/maxIsc};
 });
 if (!withinPower) alerts.push('Potência dos módulos acima da potência CC declarada para o inversor.');
 return {
  totalModules:total,strings:selected.strings,mppts,minCellC,
  protectionVoltageLimitV:protectionV,minSeriesAtStc:minLength,maxSeriesByKnownVoltage:maxLength,
  status:valid?'preliminary_unvalidated':'constraint_exceeded',alerts,
  bifacialScenario:bifacialScenario(modules)
 };
}

// Divide o kit em unidades independentes. Só retorna um estudo quando
// Exibe também estudos com limites excedidos, identificados como restritos.
function buildMultiStudy(total,count,modules,inverter,protectionV){
 if(!Number.isSafeInteger(count)||count<2||count>32||total<count||total>512)return null;
 const base=Math.floor(total/count),extra=total%count,cache=new Map(),units=[];
 for(let i=0;i<count;i++){
  const quantity=base+(i<extra?1:0);
  if(!cache.has(quantity))cache.set(quantity,buildStudy(quantity,modules,inverter,protectionV));
  const study=cache.get(quantity);
  if(!study)return null;
  units.push({unit:i+1,layout:study});
 }
 let index=0;
 const mppts=units.flatMap(({unit,layout})=>layout.mppts.map(x=>({...x,inverterUnit:unit,localMppt:x.mppt,mppt:++index})));
 const restricted=units.some(u=>u.layout.status!=='preliminary_unvalidated');
 return {totalModules:total,strings:units.reduce((n,u)=>n+u.layout.strings,0),mppts,units,minCellC,
  protectionVoltageLimitV:protectionV,minSeriesAtStc:units[0].layout.minSeriesAtStc,
  maxSeriesByKnownVoltage:units[0].layout.maxSeriesByKnownVoltage,status:restricted?'constraint_exceeded':'preliminary_unvalidated',
  alerts:units.flatMap(u=>u.layout.alerts.map(a=>'Inversor '+u.unit+': '+a)),bifacialScenario:bifacialScenario(modules)};
}

function buildMicroStudy(total, count, modules, micro) {
 const capacity = count * micro.inputs;
 const occupied = Math.min(total, capacity);
 const remainder = occupied % count;
 const units = Array.from({length:count}, (_, index)=>({
  unit:index+1, modules: Math.floor(occupied/count) + (index < remainder ? 1 : 0)
 }));
 const alerts = [];
 const pending = [];
 if (total > capacity) alerts.push('O kit tem '+(total-capacity)+' módulo(s) além das entradas CC disponíveis.');
 if (!modules.length) pending.push('Confirmar a ficha do módulo antes de avaliar tensão e corrente em cada entrada.');
 if (micro.maxIsc === null) pending.push('Confirmar a corrente de curto-circuito admissível por entrada nesta revisão.');
 if (micro.mppts === null) pending.push('O datasheet disponível não esclarece o agrupamento das entradas por MPPT.');
 const conditions = modules.map(studyModule);
 const ranges=conditions.length ? {
  vocCold:range(conditions.map(m=>m.voc)),vmpStc:range(conditions.map(m=>m.vmp)),
  imp:range(conditions.map(m=>m.imp)),isc:range(conditions.map(m=>m.isc))
 } : null;
 if (ranges) {
  if (ranges.vocCold[1] > micro.maxDcV) alerts.push('Voc no cenário frio acima da tensão máxima por entrada.');
  if (ranges.vmpStc[0] < micro.mpptMinV || ranges.vmpStc[1] > micro.mpptMaxV)
   pending.push('O Vmp em STC fica fora da faixa MPPT informada em pelo menos uma ficha de módulo.');
  if (ranges.imp[1] > micro.maxImp) alerts.push('Corrente de operação acima do limite de uma entrada no cenário avaliado.');
  if (micro.maxIsc !== null && ranges.isc[1] > micro.maxIsc)
   alerts.push('Corrente de curto-circuito do datasheet acima do limite informado por entrada.');
  if (modules.some(m=>m.wp<micro.minWp||m.wp>micro.maxWp))
   pending.push('Potência de módulo fora da faixa recomendada na ficha do microinversor.');
 }
 return {
  status:alerts.length ? 'micro_constraint_exceeded' : pending.length ? 'micro_pending_limits' : 'micro_preliminary',
  totalModules:total, inputsPerUnit:micro.inputs, freeInputs:capacity-occupied, unassignedModules:total-occupied,
  units, ranges, alerts, pending, minCellC,
  bifacialScenario:modules.length ? bifacialScenario(modules) : null
 };
}

export function autoEngineeringForKit(row) {
 const c = inferCommercialFields(row), p = row?.payload || {};
 const inverter = c._inverterProfile, modules = c._moduleCandidates;
 const micro = c._microProfile;
 const model=modules.length===1?{module:modules[0]}:modules.length?{moduleCandidates:modules}:{};
 if (micro && Number.isSafeInteger(c.inverterCount) && c.inverterCount<=32 && Number.isSafeInteger(p.placas) && p.placas>0) {
  const microLayout = buildMicroStudy(p.placas,c.inverterCount,modules,micro);
  return {...model,status:microLayout.status,micro,microLayout,
   documentSources:[...new Set([...modules.map(m=>m.document),micro.document])]};
 }
 if (inverter?.datasheetPending) {
  const {model: inverterModel, manufacturer, acW, mppts, documentUrl, document, pendingNote} = inverter;
  return {...model,status:'needs_configuration',layout:null,inverter:{model:inverterModel,manufacturer,acW,mppts,documentUrl,document},
   reason:pendingNote||'Vincular o datasheet da versão '+manufacturer+' '+inverterModel+' para calcular a distribuição.'};
 }
 if (!inverter || !modules.length || !Number.isSafeInteger(c.inverterCount) || c.inverterCount<1 || !Number.isSafeInteger(p.placas) || p.placas < 1 || p.placas > 100000) return null;
 const boxReference=findEmbrastecBoxReference(c._protectionDescription);
 const protectionV = /clamper/i.test(c._protectionDescription) ? 1000 : boxReference?.maxV??null;
 const layout = c.inverterCount===1?buildStudy(p.placas,modules,inverter,protectionV)
  :buildMultiStudy(p.placas,c.inverterCount,modules,inverter,protectionV);
 const {alias, catalogSku, ...publicInverter} = inverter;
 return {
  ...model, inverter:publicInverter, layout,
  status:layout?.status ?? 'needs_configuration',
  reason:!layout ? (c.inverterCount>1?'Distribuição entre inversores a validar no projeto.':'Nenhuma distribuição para o kit completo atendeu aos limites analisados neste cenário.') : null,
  documentSources:[...new Set([...modules.map(m => m.document), inverter.document])],
  association:modules.length > 1
   ? 'A distribuição foi examinada com as fichas candidatas listadas. A etiqueta ou SKU do lote define qual ficha aplicar.'
   : 'Cenário com as fichas listadas. Confirme na etiqueta os códigos completos e as revisões dos equipamentos fornecidos.',
  structureReview:'Conferir Vmp a quente, partida, efeito bifacial local, entradas, proteções, conectores e cabos antes do projeto.'
 };
}

export function autoEngineeringForDraft(draft) {
 return autoEngineeringForKit({payload:{
  placas:draft.moduleCount,moduloWp:draft.moduleWp,moduloFabricante:draft.moduleManufacturer,
  modeloModulo:draft.moduleModel,inversor:draft.inverterManufacturer+' '+draft.inverterKw+' kW '+draft.inverterModel,
  quantidadeInversores:draft.inverterCount,componentesIncluidos:draft.reviewedComposition
 }});
}
