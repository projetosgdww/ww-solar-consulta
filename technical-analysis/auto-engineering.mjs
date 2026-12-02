import {resolveModuleModel} from './module-identification.mjs';
import {findInverterProfile, findMicroinverterProfile, findModuleCandidates} from './electrical-profiles.mjs';
const clean=s=>typeof s==='string'?s.trim():'';
const decimal=s=>Number(String(s).replace(',','.'));
const first=(str,rx)=>{const m=clean(str).match(rx);return m?m[0]:'';};
export function inferCommercialFields(row){
 const p=row?.payload||{},lines=(Array.isArray(p.componentesIncluidos)?p.componentesIncluidos:[]).filter(x=>typeof x==='string');
 const listed=lines.map(line=>{const m=line.trim().match(/^(\d+)\s*(?:[×xX]\s*)?(.+)$/);return m?{quantity:Number(m[1]),text:m[2].trim()}:null;}).filter(Boolean);
 const get=re=>listed.find(x=>re.test(x.text));
 const module=get(/^(?:m[oó]dulos?|pain[eé]is?)\b/i),structure=listed.find(x=>/^(?:kit\s+(?:de\s+)?(?:estrutura|solo|telhado|fixa[cç][aã]o)|estrutura)\b/i.test(x.text)&&!/\b(?:microinversor|RSD)\b/i.test(x.text)),protection=get(/^string\s*box\b/i);
 const inverter=clean(p.inversor),fixation=clean(p.fixacao);
 const inverterComponent=get(/^(?:inversor|microinversor)\b/i);
 const make=first(inverter,/\b(?:Solplanet|Auxsol|Deye|Solis|SAJ|Leapton|Growatt|Goodwe|Rockcore|Sungrow|Huawei|Fronius|Hoymiles|Tsuness)\b/i);
 const rate=inverter.match(/\b(\d+(?:[,.]\d+)?)\s*k\s*w\b/i);
 const moduleDesc=module?.text||'';
 const rated=rate?decimal(rate[1]):null;
 const identity=resolveModuleModel(p),moduleModel=identity.model;
 const inverterProfile=findInverterProfile(inverter,make,rated,inverterComponent?.text);
 const microProfile=findMicroinverterProfile(inverter,make,rated);
 const profile=inverterProfile||microProfile;
 const inverterModel=profile?.model||inverter.replace(new RegExp('^'+make+'\\s*','i'),'').slice(0,180);
 const maker=first(fixation+' '+(structure?.text||''),/\b(?:CCM|PRATYC)\b/i);
 const boxMaker=first(protection?.text||'',/\b(?:Clamper|Embrastec|Proauto)\b/i);
 return {
  moduleCount:Number.isSafeInteger(p.placas)?p.placas:'',
  moduleWp:Number.isFinite(p.moduloWp)?p.moduloWp:'',
  moduleManufacturer:clean(p.moduloFabricante),moduleModel,
  inverterCount:Number.isSafeInteger(p.quantidadeInversores)&&p.quantidadeInversores>0?p.quantidadeInversores:'',
  inverterKw:profile?profile.acW/1000:Number.isFinite(rated)&&rated>0?rated:'',
  inverterManufacturer:make,inverterModel,
  structureManufacturer:maker,structureModel:fixation||structure?.text||'',
  structureCount:Number.isSafeInteger(structure?.quantity)?structure.quantity:'',
  protectionCount:Number.isSafeInteger(protection?.quantity)?protection.quantity:0,
  protectionManufacturer:boxMaker,
  protectionModel:protection?.text||'',
  costReais:'',
  _moduleCandidates:findModuleCandidates(p,identity,moduleDesc),_inverterProfile:inverterProfile,_microProfile:microProfile,
  _moduleDescription:moduleDesc,_structureDescription:structure?.text||'',
  _protectionDescription:protection?.text||''
 };
}

const minCellC = 5;
const designShortFactor = 1.25;
const range = values => [Math.min(...values), Math.max(...values)];
const bifacialScenario = modules => modules.some(m => m.bifacial10)
 ? 'Tabela do fabricante para ganho bifacial de 10% da potência, nas fichas em que se aplica.'
 : modules.some(m => m.bifacial) ? 'Acréscimo ilustrativo de 25% nas correntes bifaciais.' : 'Módulo monofacial.';

function studyModule(module) {
 const bifacialFactor = module.bifacial && !module.bifacial10 ? 1.25 : 1;
 const rear = module.bifacial10;
 return {
  voc: Math.max(module.voc, rear?.voc ?? module.voc) * (1 + module.vocTempCoefficient * (minCellC - 25)),
  vmp: module.vmp,
  imp: Math.max(module.imp * bifacialFactor, rear?.imp ?? module.imp),
  isc: Math.max(module.isc * bifacialFactor, rear?.isc ?? module.isc) * designShortFactor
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
   const score = spread * 1000 + (counts.length - active.length) * 12 + strings * .2 + Math.max(...active) * .01;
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
 const minLength = Math.max(...conditions.map(m => Math.ceil(Math.max(inverter.startupV, inverter.mpptMinV) / m.vmp)));
 const maxLength = Math.min(...conditions.map(m => Math.floor(Math.min(limitVoc / m.voc, inverter.mpptMaxV / m.vmp))));
 const inputs = inverter.stringsByMppt ?? inverter.mpptMaxImp.map(() => inverter.maxStringsPerMppt);
 const capacities = inverter.mpptMaxImp.map((max, i) => highImp > inverter.maxStringImp ? 0
  : Math.min(inputs[i], Math.floor(max / highImp), Math.floor(inverter.mpptMaxIsc[i] / highIsc)));
 const withinPower = total * modules[0].wp <= inverter.maxDcW;
 const ratedLength = inverter.ratedMpptMinV
  ? Math.max(...conditions.map(m => Math.ceil(inverter.ratedMpptMinV / m.vmp))) : minLength;
 const preferredLength = Math.max(minLength,ratedLength);
 const pick = caps => selectDistribution(total,caps,preferredLength,maxLength)
  ?? (preferredLength>minLength ? selectDistribution(total,caps,minLength,maxLength) : null);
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
   iscDesignTotal: range(conditions.map(m => m.isc * strings))
  };
  const vocCold = values.vocCold[1], vmpStc = values.vmpStc[0];
  const impTotal = values.impTotal[1], iscDesignTotal = values.iscDesignTotal[1];
  const maxImp = inverter.mpptMaxImp[i], maxIsc = inverter.mpptMaxIsc[i];
  if (strings) {
   if (vocCold > limitVoc) alerts.push('MPPT '+(i+1)+': Voc no cenário frio acima do limite CC usado no estudo.');
   if (vmpStc < Math.max(inverter.mpptMinV, inverter.startupV) || values.vmpStc[1] > inverter.mpptMaxV)
    alerts.push('MPPT '+(i+1)+': faixa MPPT ou partida fora dos limites usados no estudo.');
   if (impTotal > maxImp || highImp > inverter.maxStringImp) alerts.push('MPPT '+(i+1)+': corrente de operação acima do limite usado no estudo.');
   if (iscDesignTotal > maxIsc) alerts.push('MPPT '+(i+1)+': corrente de curto-circuito de estudo acima do limite usado na comparação.');
   if (inverter.ratedMpptMinV && vmpStc < inverter.ratedMpptMinV)
    alerts.push('MPPT '+(i+1)+': Vmp do arranjo abaixo do início da faixa de plena potência ('+inverter.ratedMpptMinV+' V) em pelo menos uma ficha considerada.');
  }
  return {mppt:i+1, strings, modulesPerString:length, modules:strings*length,
   vocCold,vmpStc,impTotal,iscDesignTotal,maxImp,maxIsc,ranges:values,
   utilizationImpPercent:100*impTotal/maxImp,utilizationIscPercent:100*iscDesignTotal/maxIsc};
 });
 if (!withinPower) alerts.push('Potência dos módulos acima da potência CC declarada para o inversor.');
 return {
  totalModules:total,strings:selected.strings,mppts,minCellC,designShortFactor,
  protectionVoltageLimitV:protectionV,minSeriesAtStc:minLength,maxSeriesByKnownVoltage:maxLength,
  status:valid?'preliminary_unvalidated':'constraint_exceeded',alerts,
  bifacialScenario:bifacialScenario(modules)
 };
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
 if (micro.mppts === null) pending.push('Confirmar na etiqueta e no manual como as entradas são agrupadas por MPPT.');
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
   alerts.push('Corrente de curto-circuito de estudo acima do limite de uma entrada no cenário avaliado.');
  if (modules.some(m=>m.wp<micro.minWp||m.wp>micro.maxWp))
   pending.push('Potência de módulo fora da faixa recomendada na ficha do microinversor.');
 }
 return {
  status:alerts.length ? 'micro_constraint_exceeded' : pending.length ? 'micro_pending_limits' : 'micro_preliminary',
  totalModules:total, inputsPerUnit:micro.inputs, freeInputs:capacity-occupied, unassignedModules:total-occupied,
  units, ranges, alerts, pending, minCellC, designShortFactor,
  bifacialScenario:modules.length ? bifacialScenario(modules) : null
 };
}

export function autoEngineeringForKit(row) {
 const c = inferCommercialFields(row), p = row?.payload || {};
 const inverter = c._inverterProfile, modules = c._moduleCandidates;
 const micro = c._microProfile;
 if (micro && Number.isSafeInteger(c.inverterCount) && c.inverterCount<=32 && Number.isSafeInteger(p.placas) && p.placas>0) {
  const microLayout = buildMicroStudy(p.placas,c.inverterCount,modules,micro);
  return {status:microLayout.status,micro,microLayout,
   documentSources:[...new Set([...modules.map(m=>m.document),micro.document])]};
 }
 if (!inverter && /^Leapton\s+7[,.]3\s*kW\s*\(S1X-K1P-Y\)/i.test(clean(p.inversor))) {
  return {status:'needs_configuration',reason:'Confirmar os limites CC e as entradas por MPPT na ficha Fotus S1X-7.3K-1P-Y antes de distribuir as strings.'};
 }
 if (!inverter || !modules.length || c.inverterCount !== 1 || !Number.isSafeInteger(p.placas) || p.placas < 1 || p.placas > 100000) return null;
 const protectionV = /clamper/i.test(c._protectionDescription) ? 1000 : null;
 const layout = buildStudy(p.placas, modules, inverter, protectionV);
 const {alias, catalogSku, ...publicInverter} = inverter;
 const model = modules.length === 1 ? {module:modules[0]} : {moduleCandidates:modules};
 return {
  ...model, inverter:publicInverter, layout,
  status:layout?.status ?? 'needs_configuration',
  reason:!layout ? 'Nenhuma distribuição para o kit completo atendeu aos limites analisados neste cenário.' : null,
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
