import {autoEngineeringForKit} from './auto-engineering.mjs';
import {analyzeKitStructure} from './structure-engineering.mjs';
import {restoreFotusComposition} from './fotus-composition-evidence.mjs';
const clean=x=>typeof x==='string'?x.trim():'';
const friendly=x=>clean(x).replace(/\s+/g,' ').slice(0,160);
const isMlpe=s=>/\bMLPE\b|\bmicroinversor\b|\bHoymiles\b|\bTSUNESS\b|\bRockcore\b|\bSUN-M\d|\bSUN-S\d{3}/i.test(s);
export function assessCatalogKit(catalogRow,engineering){
 const {row}=restoreFotusComposition(catalogRow);
 const p=row?.payload||{},count=p.placas,wp=p.moduloWp,kwp=p.potenciaKwp,
  moduleName=friendly(p.moduloFabricante),inverterName=friendly(p.inversor);
 const hardwareValid=Number.isSafeInteger(count)&&count>0&&Number.isFinite(wp)&&wp>0&&Number.isFinite(kwp)&&Math.abs(count*wp/1000-kwp)<=.02;
 const basic={id:clean(row?.id),title:friendly(row?.title),moduleFamily:moduleName+' '+(Number.isFinite(wp)?wp:'?')+' W',inverterFamily:inverterName,
  quoteOnly:p.somenteCotacao===true,hardwareValid,moduleCount:count};
 if(!hardwareValid)return {...basic,status:'invalid',layoutStatus:'pending',label:'Cadastro inconsistente',structure:'unknown',requirements:['Conferir quantidade, potência unitária e potência total do kit.'],technical:null};
 let structure=null;
 try{structure=analyzeKitStructure(row);}catch{}
 const mlpe=isMlpe(inverterName);
 if(engineering===undefined)try{engineering=autoEngineeringForKit(row);}catch{}
 const microLayout=engineering?.microLayout;
 const layoutStatus=microLayout?'micro':engineering?.layout
  ?engineering.status==='constraint_exceeded'?'restricted':'strings':'pending';
 const technical=layoutStatus==='strings'?'preliminary':layoutStatus==='restricted'?'restricted':mlpe?'mlpe':'missing_documents';
 const requirements=[];
 if(!moduleName)requirements.push('Identificar fabricante do módulo e variante.');
 if(layoutStatus==='pending'){
  if(engineering?.reason)requirements.push(engineering.reason);
  if(!engineering?.module&&!engineering?.moduleCandidates?.length)requirements.push('Vincular e validar a ficha exata do módulo '+(moduleName||'sem fabricante')+' '+wp+' W: Voc, Vmp, Imp, Isc, coeficientes térmicos e dimensões; pesquisar candidatos na Base Técnica WW.');
  if(!engineering?.reason)requirements.push('Vincular e validar a ficha exata do '+(mlpe?'microinversor/MLPE ':'inversor ')+(inverterName||'não identificado')+': entradas, limites CC, MPPT e variante; pesquisar candidatos na Base Técnica WW.');
 }
 if(layoutStatus==='strings'||layoutStatus==='restricted')requirements.push('Validar modelo, temperatura de projeto, tensão Vmp a quente, ganho bifacial e proteções com documentos e local.');
 if(engineering?.inverter?.currentScopeNote)requirements.push(engineering.inverter.currentScopeNote);
 if(engineering?.inverter?.configurationNote)requirements.push(engineering.inverter.configurationNote);
 if(layoutStatus==='restricted')requirements.push(...engineering.layout.alerts);
 if(microLayout)requirements.push(...microLayout.alerts,...microLayout.pending,'Conferir a revisão, o agrupamento das entradas CC e o ramal CA.');
 if(technical==='mlpe'&&!microLayout)requirements.push('Dimensionamento específico de MLPE/microinversores; não utilizar a distribuição de strings de inversor convencional.');
 if(!structure?.totalCapacity)requirements.push('Informar quantidade e capacidade de cada conjunto estrutural no cadastro do kit.');
 else if(structure.remainingPositions<0)requirements.push('Estruturas insuficientes: revisar '+(-structure.remainingPositions)+' posições faltantes.');
 else if(structure.remainingPositions>0)requirements.push('Confirmar montagem parcial e disposição das '+structure.remainingPositions+' posições nominais não utilizadas.');
 requirements.push('Validar a fixação da estrutura '+(friendly(p.fixacao)||'não identificada')+', vento, corrosão e fundação em etapa própria.');
 if(basic.quoteOnly)requirements.push('Valor comercial sob consulta: não transformar preço referencial em proposta fechada.');
 const labels={preliminary:'Arranjo preliminar',restricted:'Limite excedido no cenário',missing_documents:'Dados técnicos a validar',mlpe:'MLPE: validação técnica pendente'};
 const microLabels={micro_preliminary:'MLPE: ocupação preliminar',micro_pending_limits:'MLPE: limites a confirmar',micro_constraint_exceeded:'MLPE: limite excedido no cenário'};
 const label=layoutStatus==='strings'&&engineering?.inverter?.currentScopeNote?'Corrente por MPPT a confirmar':microLabels[engineering?.status]||labels[technical];
 return {...basic,status:technical,layoutStatus,label,
  structure:structure?.nominalStatus||'unknown',requirements,technical:engineering?.status||null};
}
export function auditCatalogKits(rows){
 if(!Array.isArray(rows))throw Error('Coleção inválida');
 const items=rows.map(row=>assessCatalogKit(row)),counts={total:items.length,preliminary:0,restricted:0,mlpe:0,missing_documents:0,invalid:0,structureKnown:0,quoteOnly:0};
 const layouts={strings:0,restricted:0,micro:0,pending:0};
 for(const x of items){counts[x.status]++;layouts[x.layoutStatus]++;if(x.structure!=='unknown')counts.structureKnown++;if(x.quoteOnly)counts.quoteOnly++;}
 const modules=new Map(),inverters=new Map();
 for(const x of items){
  modules.set(x.moduleFamily,(modules.get(x.moduleFamily)||0)+1);
  inverters.set(x.inverterFamily,(inverters.get(x.inverterFamily)||0)+1);
 }
 const sorted=m=>[...m].map(([name,quantity])=>({name,quantity})).sort((a,b)=>b.quantity-a.quantity||a.name.localeCompare(b.name,'pt-BR'));
 return {counts,layouts,items,moduleFamilies:sorted(modules),inverterFamilies:sorted(inverters)};
}
