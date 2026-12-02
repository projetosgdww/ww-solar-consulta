import {autoEngineeringForKit} from './auto-engineering.mjs';
import {analyzeKitStructure} from './structure-engineering.mjs';
const clean=x=>typeof x==='string'?x.trim():'';
const friendly=x=>clean(x).replace(/\s+/g,' ').slice(0,160);
const isMlpe=s=>/\bMLPE\b|\bmicroinversor\b|\bHoymiles\b|\bTSUNESS\b|\bRockcore\b|\bSUN-M\d|\bSUN-S\d{3}/i.test(s);
export function assessCatalogKit(row){
 const p=row?.payload||{},count=p.placas,wp=p.moduloWp,kwp=p.potenciaKwp,
  moduleName=friendly(p.moduloFabricante),inverterName=friendly(p.inversor);
 const hardwareValid=Number.isSafeInteger(count)&&count>0&&Number.isFinite(wp)&&wp>0&&Number.isFinite(kwp)&&Math.abs(count*wp/1000-kwp)<=.02;
 const basic={id:clean(row?.id),title:friendly(row?.title),moduleFamily:moduleName+' '+(Number.isFinite(wp)?wp:'?')+' W',inverterFamily:inverterName,
  quoteOnly:p.somenteCotacao===true,hardwareValid,moduleCount:count};
 if(!hardwareValid)return {...basic,status:'invalid',label:'Cadastro inconsistente',structure:'unknown',requirements:['Conferir quantidade, potência unitária e potência total do kit.'],technical:null};
 let structure=null,engineering=null;
 try{structure=analyzeKitStructure(row);}catch{}
 const mlpe=isMlpe(inverterName);
 if(!mlpe)try{engineering=autoEngineeringForKit(row);}catch{}
 const technical=engineering?.status==='preliminary_unvalidated'&&engineering.layout?'preliminary':mlpe?'mlpe': 'missing_documents';
 const requirements=[];
 if(!moduleName)requirements.push('Identificar fabricante do módulo e variante.');
 if(technical!=='preliminary'){
  requirements.push('Vincular e validar a ficha exata do módulo '+(moduleName||'sem fabricante')+' '+wp+' W: Voc, Vmp, Imp, Isc, coeficientes térmicos e dimensões; pesquisar candidatos na Base Técnica WW.');
  requirements.push('Vincular e validar a ficha exata do '+(mlpe?'microinversor/MLPE ':'inversor ')+(inverterName||'não identificado')+': entradas, limites CC, MPPT e variante; pesquisar candidatos na Base Técnica WW.');
 }
 if(technical==='preliminary')requirements.push('Validar modelo, temperatura de projeto, tensão Vmp a quente, ganho bifacial e proteções com documentos e local.');
 if(engineering?.status==='constraint_exceeded')requirements.push(...engineering.layout.alerts);
 if(technical==='mlpe')requirements.push('Dimensionamento específico de MLPE/microinversores; não utilizar a distribuição de strings de inversor convencional.');
 if(!structure?.totalCapacity)requirements.push('Informar quantidade e capacidade de cada conjunto estrutural; localizar manual da variante.');
 else if(structure.remainingPositions<0)requirements.push('Estruturas insuficientes: revisar '+(-structure.remainingPositions)+' posições faltantes.');
 else if(structure.remainingPositions>0)requirements.push('Confirmar montagem parcial e disposição das '+structure.remainingPositions+' posições nominais não utilizadas.');
 if(!structure?.manual)requirements.push('Manual da estrutura '+(friendly(p.fixacao)||'não identificada')+', grampos, vento, corrosão e fundação.');
 if(basic.quoteOnly)requirements.push('Valor comercial sob consulta: não transformar preço referencial em proposta fechada.');
 return {...basic,status:technical,label:technical==='preliminary'?'Pré-dimensionamento disponível':technical==='mlpe'?'MLPE: validação técnica pendente':engineering?.status==='constraint_exceeded'?'Limite excedido no cenário':'Dados técnicos a validar',
  structure:structure?.nominalStatus||'unknown',requirements,technical:engineering?.status||null};
}
export function auditCatalogKits(rows){
 if(!Array.isArray(rows))throw Error('Coleção inválida');
 const items=rows.map(assessCatalogKit),counts={total:items.length,preliminary:0,mlpe:0,missing_documents:0,invalid:0,structureKnown:0,quoteOnly:0};
 for(const x of items){counts[x.status]++;if(x.structure!=='unknown')counts.structureKnown++;if(x.quoteOnly)counts.quoteOnly++;}
 const modules=new Map(),inverters=new Map();
 for(const x of items){
  modules.set(x.moduleFamily,(modules.get(x.moduleFamily)||0)+1);
  inverters.set(x.inverterFamily,(inverters.get(x.inverterFamily)||0)+1);
 }
 const sorted=m=>[...m].map(([name,quantity])=>({name,quantity})).sort((a,b)=>b.quantity-a.quantity||a.name.localeCompare(b.name,'pt-BR'));
 return {counts,items,moduleFamilies:sorted(modules),inverterFamilies:sorted(inverters)};
}
