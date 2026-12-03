import {evaluateElectrical} from './core.mjs';
import {findInverterProfile} from './electrical-profiles.mjs';
import {renderWiringSvg, renderUnassignedWiringSvg, renderMicroWiringSvg} from './wiring-visual.mjs';
const fmt=(n,d=1)=>n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function demoSpec(snapshot,synthetic){
 const p=snapshot.project,eq=snapshot.quote.equipment,m=eq.find(x=>x.kind==='Módulo'),i=eq.find(x=>x.kind==='Inversor');
 if(!synthetic||p.dcKwp!==10||p.acKw!==8||m?.quantity!==20||i?.quantity!==1||m.manufacturer!=='Fabricante exemplo'||m.model!=='M500'||i.manufacturer!=='Fabricante exemplo'||i.model!=='I8')return null;
 return {module:{wp:500,voc:50,vmp:40,imp:12.5,isc:13,vocTempCoefficient:-.0025,vmpTempCoefficient:-.003,maxSystemV:1500},inverter:{acW:8000,maxDcW:12000,maxDcV:1000,mpptMinV:200,mpptMaxV:850,startupV:250,inputs:[{maxStrings:2,maxImp:30,maxIsc:40,maxStringImp:18,maxStringIsc:25,maxDcW:8000},{maxStrings:2,maxImp:20,maxIsc:30,maxStringImp:18,maxStringIsc:25,maxDcW:8000}]},mppts:[[10],[10]],expectedModules:20};
}
export function evaluateDemo(spec,minCellC=10,gain=8){return evaluateElectrical({...spec,conditions:{minCellC,maxCellC:65,operatingCurrentFactor:1+gain/100,shortCircuitFactor:1.25*(1+gain/100),voltageFactor:1.01}});}
function facts(rows){const n=el('dl',undefined,'ta-tech-facts');for(const [k,v] of rows){const x=el('div');x.append(el('dt',k),el('dd',v));n.append(x);}return n;}
const portsOf=e=>e.model.match(/\b(\d+)\s*E\s*[/–-]\s*(\d+)\s*S\b/i);
export function equipmentTitle(e,structure){
 const make=/^fabricante (?:não identificado|a confirmar)$/i.test(e.manufacturer)?'':e.manufacturer;
 const model=e.model.replace(/\s*\(referência comercial[^)]*\)\s*$/i,'').split(';')[0];
 if(e.kind==='Estrutura')return [make,structure?.installation==='Solo'||/\bsolo\b/i.test(model)?'Estrutura de solo':'Fixação para cobertura'].filter(Boolean).join(' · ');
 if(e.kind==='Proteção CC'){
  const ports=portsOf(e);
  return [make||'String box',ports?ports[1]+'E/'+ports[2]+'S':''].filter(Boolean).join(' · ');
 }
 return /^pulling energy\b/i.test(model)&&/^pulling energy$/i.test(make)?model:[make,model].filter(Boolean).join(' · ');
}

export function equipmentFacts(e,s,synthetic,engineering=s.technical,structure=s.structureAnalysis){
 const f=demoSpec(s,synthetic),p=s.project;
 if(e.kind==='Módulo'){
  const rows=[['Potência unitária',fmt(p.dcKwp*1000/e.quantity,0)+' W']];
  const modules=engineering?.moduleCandidates||(engineering?.module?[engineering.module]:f?[f.module]:[]);
  if(!modules.length){
   const vmp=engineering?.microLayout?.ranges?.vmpStc;
   if(vmp)rows.push(['Vmp (STC)',interval(vmp,vmp[0],2)+' V']);
   rows.push(['Dados elétricos','Confirmar ficha da variante']);
   return rows;
  }
  const bounds=key=>{const values=modules.map(m=>m[key]);return interval([Math.min(...values),Math.max(...values)],values[0],2);};
  rows.push(['Voc / Vmp (STC)',bounds('voc')+' / '+bounds('vmp')+' V'],['Imp / Isc (STC)',bounds('imp')+' / '+bounds('isc')+' A']);
  if(modules.length>1)rows.push(['Referência','Faixa das fichas avaliadas']);
  return rows;
 }
 if(e.kind==='Inversor'){
  const rows=[['Potência CA unitária',fmt(p.acKw/e.quantity,2)+' kW']];
  const spec=engineering?.inverter||engineering?.micro||f?.inverter;
  const mppts=spec?.mpptMaxImp?.length??spec?.mppts??(f?f.mppts.length:null);
  const declaredMppts=e.model.match(/\b(\d+)\s*MPPT\b/i)?.[1];
  if(mppts)rows.push(['MPPTs',String(mppts)]);
  else if(declaredMppts)rows.push(['MPPTs',declaredMppts+' · catálogo']);
  if(engineering?.micro)rows.push(['Entradas por unidade',String(engineering.micro.inputs)]);
  if(spec?.maxDcV)rows.push(['Tensão CC máxima',fmt(spec.maxDcV,0)+' V']);
  else rows.push(['Limites CC','Confirmar ficha da variante']);
  return rows;
 }
 if(e.kind==='Estrutura'){
  const rows=[];
  if(structure?.capacityPerSet)rows.push(['Capacidade por conjunto',structure.capacityPerSet+' módulos']);
  if(structure?.totalCapacity)rows.push(['Capacidade nominal total',structure.totalCapacity+' módulos']);
  rows.push(['Montagem',structure?.manual?'Manual de referência localizado':'Confirmar modelo e montagem']);
  return rows;
 }
 const rows=[],ports=portsOf(e),volts=e.model.match(/\b(\d{3,4})\s*V(?:CC|DC)?\b/i)?.[1];
 if(ports)rows.push(['Entradas / saídas',ports[1]+' / '+ports[2]]);
 if(volts)rows.push(['Tensão indicada no kit',fmt(Number(volts),0)+' Vcc']);
 if(/^clamper$/i.test(e.manufacturer)&&ports?.[1]==='6'&&ports?.[2]==='6'&&volts==='1040'){
  rows.push(['Ficha de referência','P36 · cód. 023446'],['Corrente da referência','32 A a 1.000 Vcc']);
 }else{
  if(/^embrastec$/i.test(e.manufacturer)&&ports?.[1]===ports?.[2]){
   const reference={
    1:{code:'S1.10.4.01.01-01.01',amps:40},2:{code:'S1.10.4.02.02-01.02',amps:32},
    3:{code:'S1.10.4.03.03-02.03',amps:32},6:{code:'S1.10.4.06.06-03.06',amps:32}
   }[ports?.[1]];
   if(reference)rows.push(['Ficha de referência',reference.code],['Limites da referência','1.040 Vcc · '+reference.amps+' A por entrada']);
  }
  rows.push(['Limites da caixa do kit','Confirmar código na etiqueta']);
 }
 return rows;
}
export function renderEquipmentFacts(e,s,synthetic,engineering,structure){return facts(equipmentFacts(e,s,synthetic,engineering,structure));}
function buildSchematic(s, layout, inverter, title) {
 const schematic=el('div',undefined,'ta-schematic');
 schematic.append(el('h4',title));
 const viewport=el('div',undefined,'ta-schematic-viewport');
 const equipment=s.quote.equipment;
 const module=equipment.find(x=>x.kind==='Módulo');
 const device=equipment.find(x=>x.kind==='Inversor');
 const description=device.manufacturer+' '+device.model;
 const micro=/\b(?:micro[- ]?inversor|MLPE|TSUN(?:ESS)?|Rockcore|Hoymiles|SUN-M\d|SUN-S\d{3}|TSOL-MX\d|HMS-\d|HMT-\d)/i.test(
  [description,...(s.quote.composition||[])].join(' ')
 );
 const profile=inverter||findInverterProfile(description,device.manufacturer,s.project.acKw/device.quantity);
 const declaredMPPTs=Number(description.match(/\b([1-9]\d?)\s*MPPTs?\b/i)?.[1])||null;
 viewport.tabIndex=0;
 viewport.setAttribute('aria-label','Diagrama elétrico com rolagem horizontal');
 viewport.append(layout?renderWiringSvg(layout,s.project.acKw):renderUnassignedWiringSvg({
  modules:module.quantity,inverters:device.quantity,acKw:s.project.acKw,micro,
  mppts:profile?.mpptMaxImp?.length??profile?.mppts??declaredMPPTs
 }));
 schematic.append(viewport);
 const protection=equipment.find(x=>x.kind==='Proteção CC');
 if(protection)schematic.append(el('p','Proteção CC cadastrada · '+protection.quantity+' × '+protection.manufacturer+' — '+protection.model,'ta-tech-note'));
 schematic.append(el('p',layout?'Esquema lógico, sem escala. Proteções por circuito, cabos e ligações físicas dependem de projeto executivo.'
  :'As linhas tracejadas mostram o fluxo do sistema. A distribuição das ligações está pendente.','ta-schematic-caption'));
 return schematic;
}

const interval=(bounds,fallback,digits)=>bounds&&Math.abs(bounds[1]-bounds[0])>10**-digits/2
 ?fmt(bounds[0],digits)+' a '+fmt(bounds[1],digits):fmt(fallback,digits);

function documentedMicroPanel(s, engineering) {
 const {micro,microLayout:layout}=engineering;
 const section=el('section',undefined,'ta-card ta-technical-full');section.id='ta-electrical';
 section.append(el('h3','Dimensionamento elétrico'),el('p',micro.manufacturer+' '+micro.model+' · ocupação preliminar das entradas CC.'));
 const schematic=el('div',undefined,'ta-schematic');
 const viewport=el('div',undefined,'ta-schematic-viewport');
 viewport.tabIndex=0;
 viewport.setAttribute('aria-label','Diagrama de microinversores com rolagem horizontal');
 viewport.append(renderMicroWiringSvg(layout,micro,s.project.acKw));
 schematic.append(el('h4','Diagrama elétrico — entradas individuais'),viewport,
  el('p','As portas numeradas representam posições do estudo. Conferir a disposição física, o agrupamento e o ramal CA na instalação.','ta-schematic-caption'));
 section.append(schematic,facts([
  ['Módulos do kit',String(layout.totalModules)],['Entradas por microinversor',String(micro.inputs)],
  ['MPPTs por microinversor',micro.mppts?String(micro.mppts):'A confirmar'],
  ['Entradas livres',String(layout.freeInputs)],['Tensão CC máxima por entrada',fmt(micro.maxDcV,0)+' V'],
  [micro.mppts===null?'Faixa MPPT de pico':'Faixa MPPT',fmt(micro.mpptMinV,0)+' a '+fmt(micro.mpptMaxV,0)+' V'],
  ['Corrente de operação máxima por entrada',fmt(micro.maxImp,1)+' A'],
  ['Corrente máxima de curto por entrada',micro.maxIsc===null?'A confirmar':fmt(micro.maxIsc,1)+' A']
 ]));
 if(layout.ranges){
  const r=layout.ranges;
  section.append(facts([
   ['Voc no cenário frio',interval(r.vocCold,r.vocCold[1],1)+' V'],
   ['Vmp por entrada em STC',interval(r.vmpStc,r.vmpStc[1],1)+' V'],
   ['Corrente de operação de estudo por entrada',interval(r.imp,r.imp[1],2)+' A'],
   ['Corrente de curto de estudo por entrada',interval(r.isc,r.isc[1],2)+' A']
  ]));
 }
 for(const message of [...layout.alerts,...layout.pending])section.append(el('p',message,'ta-tech-note'));
 const sources=el('details',undefined,'ta-customer-details'),list=el('ul');
 for(const source of engineering.documentSources)list.append(el('li',source));
 list.append(el('li','Cenário de temperatura mínima da célula de '+layout.minCellC+' °C e fator de curto-circuito de '+fmt(layout.designShortFactor,2)+'. Conferir fichas, revisão e condições do local.'));
 if(layout.bifacialScenario)list.append(el('li',layout.bifacialScenario));
 sources.append(el('summary','Fontes e premissas do estudo'),list);
 section.append(sources);
 return section;
}

function documentedMpptPanel(s,engineering) {
 const panel=el('section',undefined,'ta-card ta-technical-full');panel.id='ta-electrical';
 const layout=engineering.layout;
 const restricted=layout.status==='constraint_exceeded';
 const modules=engineering.moduleCandidates||[engineering.module];
 const v=engineering.inverter,active=layout.mppts.filter(x=>x.strings>0);
 const moduleValue=(key)=>interval([Math.min(...modules.map(m=>m[key])),Math.max(...modules.map(m=>m[key]))],modules[0][key],2);
 panel.append(el('h3','Dimensionamento elétrico'),el('p',restricted
  ?'A distribuição desenhada para o kit completo excedeu pelo menos um limite no cenário avaliado.'
  :v.currentScopeNote?'Arranjo preliminar, com limites de corrente por MPPT a confirmar.'
   :'Distribuição preliminar calculada para a composição deste kit.'));
 if(v.currentScopeNote)panel.append(el('p',v.currentScopeNote,'ta-tech-note'));
 const inputVoltage=v.startupV
  ?[['Tensão de partida',fmt(v.startupV,0)+' V']]
  :v.minInputV?[['Tensão CC mínima informada',fmt(v.minInputV,0)+' V']]:[];
 panel.append(facts([['Potência instalada',fmt(s.project.dcKwp,2)+' kWp'],['Potência nominal CA',fmt(s.project.acKw,2)+' kW'],
  ['Relação CC/CA',fmt(s.project.dcKwp/s.project.acKw*100,1)+'%'],['Total de strings',String(layout.strings)],
  ['MPPTs utilizados',active.length+' de '+layout.mppts.length],['Potência unitária do módulo',fmt(modules[0].wp,0)+' W'],
  [modules.length>1?'Fichas candidatas':'Módulo associado',modules.map(m=>m.model+(m.frame?' · '+m.frame:'')).join(' | ')],
  ['Inversor associado',v.model],['Faixa de operação MPPT',fmt(v.mpptMinV,0)+' a '+fmt(v.mpptMaxV,0)+' V'],
  ...inputVoltage,['Tensão CC máxima',fmt(v.maxDcV,0)+' V'],['Potência CC máxima da ficha',fmt(v.maxDcW/1000,2)+' kWp'],
  ['Voc / Vmp do módulo (STC)',moduleValue('voc')+' / '+moduleValue('vmp')+' V'],
  ['Imp / Isc do módulo (STC)',moduleValue('imp')+' / '+moduleValue('isc')+' A']]));
 const title=restricted?'Diagrama elétrico — cenário com limite excedido':'Diagrama elétrico — arranjo preliminar';
 panel.append(buildSchematic(s,layout,v,title));
 const grid=el('div',undefined,'ta-mppt-grid');
 for(const x of layout.mppts){
  const card=el('div',undefined,'ta-option');
  card.append(el('small',restricted?'Cenário avaliado':'Arranjo preliminar'),el('strong','MPPT '+x.mppt+' · '+x.strings+' '+(x.strings===1?'string':'strings')),
   el('p',x.strings?x.modulesPerString+' módulos por string · '+x.modules+' módulos':'Disponível, sem string atribuída'));
  if(x.strings){
   const comparison=limit=>v.currentScopeNote||!Number.isFinite(limit)?' · limite por MPPT a confirmar':' · limite '+fmt(limit,1)+' A';
   card.append(facts([
    ['Voc corrigida (cenário frio)',interval(x.ranges?.vocCold,x.vocCold,1)+' V'],
    ['Vmp por string (STC)',interval(x.ranges?.vmpStc,x.vmpStc,1)+' V'],
    ['Corrente de operação',interval(x.ranges?.impTotal,x.impTotal,2)+' A'+comparison(x.maxImp)],
    ['Corrente de curto-circuito de estudo',interval(x.ranges?.iscDesignTotal,x.iscDesignTotal,2)+' A'+comparison(x.maxIsc)]
   ]));
   for(const [name,percent] of [['Utilização máxima da corrente de operação',x.utilizationImpPercent],['Utilização máxima da corrente de curto-circuito',x.utilizationIscPercent]]){
    if(v.currentScopeNote||!Number.isFinite(percent))continue;
    const row=el('div',undefined,'ta-limit'+(percent>100?' ta-over':'')),bar=el('progress');
    bar.max=Math.max(100,percent);bar.value=percent;bar.setAttribute('aria-label',name);
    row.append(el('span',name),el('strong',fmt(percent,1)+'%'),bar);card.append(row);
   }
  }
  grid.append(card);
 }
 panel.append(grid);
 const alerts=el('ul',undefined,'ta-tech-note');
 for(const alert of layout.alerts||[])alerts.append(el('li',alert));
 if(alerts.childElementCount)panel.append(alerts);
 if(modules.length>1)panel.append(el('p',engineering.association,'ta-tech-note'));
 const more=el('details',undefined,'ta-customer-details'),list=el('ul');
 const rear=layout.bifacialScenario||(Number.isFinite(layout.rearCurrentGainPercent)?'Ganho hipotético de corrente de '+fmt(layout.rearCurrentGainPercent,0)+'%.':'');
 const assumptions='Temperatura mínima da célula no cenário: '+layout.minCellC+' °C. Fator de curto-circuito: '+fmt(layout.designShortFactor,2)+'. '+rear;
 for(const item of [assumptions,...(engineering.documentSources||[]),engineering.structureReview].filter(Boolean))list.append(el('li',item));
 more.append(el('summary','Fontes e premissas do estudo'),list);panel.append(more);
 return panel;
}
export function structurePanel(s,a=null){
 const panel=el('section',undefined,'ta-card ta-structure-panel');panel.id='ta-structure';
 panel.append(el('h3','Dimensionamento das estruturas'),el('p','Capacidade nominal calculada automaticamente. Verificações de engenharia e montagem continuam necessárias.'));
 if(!a){panel.append(facts([['Capacidade nominal','Pendente de identificação do kit e do manual'],['Compatibilidade','Não confirmada']]));return panel;}
 const display=(v,suffix='')=>v===null?'A confirmar':String(v)+suffix;
 panel.append(facts([
 ['Fabricante',a.brand||'Não identificado'],['Tipo',a.installation],
 ['Conjuntos cadastrados',display(a.suppliedSets)],['Módulos por conjunto',display(a.capacityPerSet)],
 ['Capacidade nominal',display(a.totalCapacity,' módulos')],['Módulos previstos',String(a.modules)],
 ['Conjuntos mínimos teóricos',display(a.requiredSets)],
 ['Saldo nominal',a.remainingPositions===null?'Pendente':a.remainingPositions<0?(-a.remainingPositions)+' posições faltantes':a.remainingPositions+' posições não utilizadas']
 ]));
 if(a.totalCapacity!==null&&a.totalCapacity>0){
  const visual=el('div',undefined,'ta-structure-visual'),bar=el('div',undefined,'ta-structure-track'),fill=el('div',undefined,'ta-structure-fill');
  fill.style.width=Math.min(100,100*a.modules/a.totalCapacity).toFixed(3)+'%';
  bar.append(fill);visual.append(bar,el('p',Math.min(a.modules,a.totalCapacity)+' de '+a.totalCapacity+' posições nominais. Representação quantitativa, não da disposição física.'));
  panel.append(visual);
 }
 if(a.remainingPositions>0)panel.append(el('p','Atenção: '+a.remainingPositions+' posição(ões) nominais livres não significa(m) que uma mesa parcialmente ocupada possa ser montada sem validação.','ta-tech-note'));
 if(a.nominalStatus==='deficit')panel.append(el('p','Capacidade nominal insuficiente — revisar os conjuntos fornecidos.','ta-tech-note'));
 if(a.manual){
  const doc=el('div',undefined,'ta-structure-doc');doc.append(el('h4','Documento técnico associado — validar modelo exato'),
  facts([['Manual',a.manual.title],['Disposição',a.manual.assembly],['Vento declarado',a.manual.wind],['Fundação',a.manual.foundation]]));panel.append(doc);
 }
 if(a.moduleDimensions)panel.append(facts([['Dimensão dos módulos',a.moduleDimensions.lengthMm+' × '+a.moduleDimensions.widthMm+' mm'],['Limite estrutural',a.manual?.maxModule?a.manual.maxModule.lengthMm+' × '+a.manual.maxModule.widthMm+' mm':'Não confirmado'],['Verificação dimensional',a.withinNominalEnvelope===null?'Pendente':a.withinNominalEnvelope?'Dentro do envelope nominal; grampos pendentes':'Excede limite nominal']]));
 const details=el('details',undefined,'ta-customer-details'),list=el('ul');
 for(const warning of a.warnings)list.append(el('li',warning));
 details.append(el('summary','Pendências e verificações estruturais'),list);panel.append(details);return panel;
}

export function technicalPanel(s,synthetic,engineering=null){
 if(engineering?.microLayout)return documentedMicroPanel(s,engineering);
 if(engineering?.layout)return documentedMpptPanel(s,engineering);
 const root=el('section',undefined,'ta-card ta-technical-full');root.id='ta-electrical';
 root.append(el('h3','Dimensionamento elétrico'),el('p','Arranjo dos módulos, tensões, correntes e limites do inversor. Pré-cálculo, não projeto executivo.'));
 const spec=demoSpec(s,synthetic);
 if(!spec){
  root.append(facts([['Potência CC',fmt(s.project.dcKwp,2)+' kWp'],['Potência CA',fmt(s.project.acKw,2)+' kW'],
   ['CC/CA',fmt(s.project.dcKwp/s.project.acKw*100)+'%'],['Distribuição elétrica','A confirmar']]));
  root.append(buildSchematic(s,null,engineering?.inverter,'Diagrama elétrico — configuração a definir'));
  if(engineering?.reason)root.append(el('p',engineering.reason,'ta-tech-note'));
  return root;
 }
 const layout={totalModules:spec.expectedModules,strings:spec.mppts.length,
  mppts:spec.mppts.map((strings,i)=>({mppt:i+1,strings:strings.length,modulesPerString:strings[0],modules:strings[0]*strings.length}))};
 root.append(buildSchematic(s,layout,null,'Diagrama elétrico — exemplo de homologação'));
 const side=el('div',undefined,'ta-tech-side');root.append(side);
 const controls=el('div',undefined,'ta-electrical-controls');
 function slider(t,min,max,value){const l=el('label',t),v=el('strong'),a=el('input');a.type='range';a.min=String(min);a.max=String(max);a.value=String(value);l.append(v,a);controls.append(l);return {a,v};}
 const temp=slider('Temperatura mínima da célula',-10,25,10),gain=slider('Acréscimo hipotético de corrente',0,40,8),out=el('div'),limits=el('div',undefined,'ta-limits');side.append(controls,out,limits);
 function render(){const t=Number(temp.a.value),g=Number(gain.a.value);temp.v.textContent=t+' °C';gain.v.textContent=g+'%';const r=evaluateDemo(spec,t,g);if(r.status==='incomplete'){out.textContent=r.reason;limits.replaceChildren();return;}out.replaceChildren(facts([['Voc corrigida máxima',fmt(Math.max(...r.groups.map(x=>x.vocCold)))+' V'],['Vmp nominal por string',fmt(spec.module.vmp*10)+' V'],['Imp máxima por MPPT',fmt(Math.max(...r.groups.map(x=>x.impTotal)))+' A'],['CC/CA',fmt(r.dcAcRatio*100)+'%']]));limits.replaceChildren();for(const check of r.checks.filter(c=>/\.voc$|\.imp_total$|\.isc_total$|^potencia_dc$/.test(c.id))){const row=el('div',undefined,'ta-limit'+(check.passed?'':' ta-over')),ratio=100*check.actual/check.limit,bar=el('progress');bar.max=Math.max(100,ratio);bar.value=ratio;bar.setAttribute('aria-label',check.id);const name=check.id.replace(/^mppt(\d+)\./,'MPPT $1 · ').replace('imp_total','Imp').replace('isc_total','Isc').replace('voc','Voc').replace('potencia_dc','Potência CC');row.append(el('span',name),el('strong',fmt(ratio)+'% · '+fmt(check.actual)+' / '+fmt(check.limit)),bar);limits.append(row);}limits.append(el('p',r.status==='preliminary_pass'?'Limites do exemplo atendidos nas verificações calculadas.':'Há limites não atendidos no exemplo.',r.status==='preliminary_pass'?'ta-good':'ta-warn')); }
 controls.addEventListener('input',render);render();root.append(el('p','Especificações fictícias, fatores ilustrativos. Não transferir este resultado a outros modelos.','ta-tech-note'));return root;
}
export function securityPanel(){const root=el('section',undefined,'ta-card');root.id='ta-security';root.append(el('h3','Segurança, garantias e certificações'),el('p','Situação documental do kit. Nenhum registro é considerado confirmado sem evidência vinculada.'));const grid=el('div',undefined,'ta-security');for(const [t,p] of [['Registro Inmetro','Conferir modelo e registro'],['Garantia dos módulos','Conferir termo de produto e potência'],['Proteções do inversor','Confirmar AFCI, DPS e seccionamento'],['Proteção CC e CA','Validar tensão, corrente e coordenação'],['Estrutura e corrosão','Conferir manual, ambiente e cargas'],['Documentação técnica','Vincular fichas e validar dimensionamento']]){const card=el('div',undefined,'ta-option');card.append(el('small','Pendente de validação','ta-state'),el('strong',t),el('p',p));grid.append(card);}root.append(grid);return root;}
