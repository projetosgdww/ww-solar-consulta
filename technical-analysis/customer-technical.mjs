import {evaluateElectrical} from './core.mjs';
import {buildWiringDiagramModel} from './wiring-diagram-model.mjs';
const fmt=(n,d=1)=>n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const svg=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
function txt(s,x,y,t,fill='#172123',size=12){const n=svg('text',{x,y,fill,'font-size':size,'text-anchor':'middle','font-weight':650});n.textContent=t;s.append(n);}
export function demoSpec(snapshot,synthetic){
 const p=snapshot.project,eq=snapshot.quote.equipment,m=eq.find(x=>x.kind==='Módulo'),i=eq.find(x=>x.kind==='Inversor');
 if(!synthetic||p.dcKwp!==10||p.acKw!==8||m?.quantity!==20||i?.quantity!==1||m.manufacturer!=='Fabricante exemplo'||m.model!=='M500'||i.manufacturer!=='Fabricante exemplo'||i.model!=='I8')return null;
 return {module:{wp:500,voc:50,vmp:40,imp:12.5,isc:13,vocTempCoefficient:-.0025,vmpTempCoefficient:-.003,maxSystemV:1500},inverter:{acW:8000,maxDcW:12000,maxDcV:1000,mpptMinV:200,mpptMaxV:850,startupV:250,inputs:[{maxStrings:2,maxImp:30,maxIsc:40,maxStringImp:18,maxStringIsc:25,maxDcW:8000},{maxStrings:2,maxImp:20,maxIsc:30,maxStringImp:18,maxStringIsc:25,maxDcW:8000}]},mppts:[[10],[10]],expectedModules:20};
}
export function evaluateDemo(spec,minCellC=10,gain=8){return evaluateElectrical({...spec,conditions:{minCellC,maxCellC:65,operatingCurrentFactor:1+gain/100,shortCircuitFactor:1.25*(1+gain/100),voltageFactor:1.01}});}
function facts(rows){const n=el('dl',undefined,'ta-tech-facts');for(const [k,v] of rows){const x=el('div');x.append(el('dt',k),el('dd',v));n.append(x);}return n;}
export function equipmentFacts(e,s,synthetic){
 const f=demoSpec(s,synthetic),p=s.project;
 if(e.kind==='Módulo')return [['Potência unitária',fmt(p.dcKwp*1000/e.quantity,0)+' W'],['Potência total',fmt(p.dcKwp,2)+' kWp'],['Voc / Vmp (STC)',f?fmt(f.module.voc)+' / '+fmt(f.module.vmp)+' V · exemplo':'Ficha exata pendente'],['Imp / Isc (STC)',f?fmt(f.module.imp)+' / '+fmt(f.module.isc)+' A · exemplo':'Ficha exata pendente'],['Garantia e tecnologia','Consultar documentação do modelo']];
 if(e.kind==='Inversor')return [['Potência CA unitária',fmt(p.acKw/e.quantity,2)+' kW'],['Potência CA total',fmt(p.acKw,2)+' kW'],['MPPTs',f?'2 · exemplo':'Ficha exata pendente'],['Tensão CC máxima',f?'1.000 V · exemplo':'Ficha exata pendente'],['Proteções e garantia','Consultar documentação do modelo']];
 if(e.kind==='Estrutura')return [['Fixação',e.model],['Capacidade por conjunto','Confirmar configuração'],['Material e corrosão','Ficha técnica pendente'],['Vento e fundação','Validação do local necessária']];
 return [['Modelo',e.model],['Tensão e corrente','Ficha técnica pendente'],['DPS / seccionamento','Confirmar composição e topologia']];
}
export function renderEquipmentFacts(e,s,synthetic){return facts(equipmentFacts(e,s,synthetic));}
function diagram(spec){const s=svg('svg',{viewBox:'0 0 620 235',role:'img','aria-label':'Esquema conceitual de duas strings e dois MPPTs'});const box=(x,y,w,h,t,dark=false)=>{s.append(svg('rect',{x,y,width:w,height:h,rx:10,fill:dark?'#172123':'#f8faf7',stroke:dark?'#172123':'#c7d7ca'}));txt(s,x+w/2,y+h/2+4,t,dark?'#fff':'#172123');};const line=(x1,y1,x2,y2)=>s.append(svg('line',{x1,y1,x2,y2,stroke:'#FA4100','stroke-width':2.5}));txt(s,310,20,'TOPOLOGIA CONCEITUAL · EXEMPLO', '#536962',11);for(let i=0;i<2;i++){const y=55+100*i;box(12,y,175,52,'String '+(i+1)+' · '+spec.mppts[i][0]+' módulos');line(187,y+26,235,y+26);box(235,y,140,52,'MPPT '+(i+1),true);line(375,y+26,450,130);}box(450,104,155,52,'Saída CA · 8 kW',true);return s;}
// Schematic uses only the validated MPPT arrangement. No specific circuit-to-protection connection is asserted.
function documentedWiringDiagram(layout,inverterKw){
 const model=buildWiringDiagramModel(layout),first=90,rowH=98,h=first+model.rows.length*rowH+24;
 const s=svg('svg',{viewBox:'0 0 1050 '+h,role:'img','aria-label':'Esquema conceitual: '+model.totalStrings+' strings, '+model.totalModules+' módulos e '+model.rows.length+' MPPTs'});
 const rect=(x,y,w,height,fill,stroke='#dbe6da',radius=10)=>s.append(svg('rect',{x,y,width:w,height,rx:radius,fill,stroke,'stroke-width':1.2}));
 const line=(x1,y1,x2,y2)=>s.append(svg('line',{x1,y1,x2,y2,stroke:'#FA4100','stroke-width':2.4,'stroke-linecap':'round'}));
 txt(s,165,34,'STRINGS DE MÓDULOS','#536962',14);txt(s,489,34,'ENTRADAS MPPT','#536962',14);txt(s,801,34,'INVERSOR','#536962',14);txt(s,992,34,'SAÍDA CA','#536962',14);
 rect(715,first-9,164,model.rows.length*rowH-4,'#172123','#172123',17);
 txt(s,797,first+31,'INVERSOR','#81F002',17);txt(s,797,first+60,fmt(inverterKw,1)+' kW','#fff',19);
 const center=first+(model.rows.length*rowH-4)/2;
 line(879,center,920,center);rect(920,center-36,125,72,'#f0f9df','#cbe4ab');
 txt(s,982,center-5,'REDE CA','#172123',14);txt(s,982,center+17,'A confirmar','#536962',11);
 for(let i=0;i<model.rows.length;i++){
  const r=model.rows[i],top=first+i*rowH,mid=top+46;
  rect(391,top+9,193,74,r.strings?'#fff8f4':'#f4f5f3',r.strings?'#FA4100':'#d0d9d2');
  txt(s,487,top+37,'MPPT '+r.mppt,'#172123',16);
  txt(s,487,top+61,r.strings?r.strings+' '+(r.strings===1?'string':'strings')+' · '+r.modules+' módulos':'Sem utilização','#536962',12);
  if(!r.strings)continue;
  r.strings.forEach((st,k)=>{
   const y=top+18+(k+.5)*60/r.strings;
   rect(25,y-15,240,30,'#f8faf7','#cbdaca',6);
   for(let cell=0;cell<4;cell++)rect(34+cell*11,y-9,8,18,'#243c37','#172123',1);
   txt(s,174,y+4,'String '+st.number+' · '+st.modules+' módulos','#172123',12);
   line(265,y,330,y);line(330,y,391,mid-(r.strings-1)*10+k*20);
  });
  line(584,mid,715,mid);
 }
 return s;
}

function documentedMpptPanel(s,engineering){
 const panel=el('section',undefined,'ta-card ta-technical-full');panel.id='ta-electrical';
 panel.append(el('h3','Dimensionamento automático — estudo preliminar'),el('p','Arranjo sugerido automaticamente com base na composição cadastral e em documentos técnicos associados por descrição. Não é projeto executivo nem aprovação para instalação.'));
 const layout=engineering.layout;
 if(!layout){panel.append(el('p',engineering.reason||'A distribuição não pôde ser calculada com os limites disponíveis.','ta-tech-note'));return panel;}
 const m=engineering.module,v=engineering.inverter,active=layout.mppts.filter(x=>x.strings>0);
 panel.append(facts([['Potência instalada',fmt(s.project.dcKwp,2)+' kWp'],['Potência nominal CA',fmt(s.project.acKw,2)+' kW'],['Relação CC/CA',fmt(s.project.dcKwp/s.project.acKw*100,1)+'%'],['Total de strings',String(layout.strings)],['MPPTs utilizados',active.length+' de '+layout.mppts.length],['Potência unitária do módulo',fmt(m.wp,0)+' W'],['Módulo associado',m.model],['Inversor associado',v.model],['Voc / Vmp do módulo (STC)',fmt(m.voc,2)+' / '+fmt(m.vmp,2)+' V'],['Imp / Isc do módulo (STC)',fmt(m.imp,2)+' / '+fmt(m.isc,2)+' A']]));
 const schematic=el('div',undefined,'ta-schematic');
 schematic.append(el('h4','Diagrama elétrico simplificado — arranjo preliminar'),documentedWiringDiagram(layout,s.project.acKw));
 const protection=s.quote.equipment.find(x=>x.kind==='Proteção CC');
 const protectionLabel=protection?protection.quantity+' × '+protection.manufacturer+' — '+protection.model:'Nenhuma proteção externa identificada no cadastro';
 schematic.append(el('p','Proteção CC cadastrada: '+protectionLabel+'. Distribuição física das strings, circuitos, dispositivos e cabos pendente de projeto executivo.','ta-tech-note'));
 schematic.append(el('p','Ligações conceituais, sem escala e sem representar um diagrama unifilar para instalação.','ta-schematic-caption'));
 panel.append(schematic);
 const grid=el('div',undefined,'ta-mppt-grid');
 for(const x of layout.mppts){
  const card=el('div',undefined,'ta-option');card.append(el('small','Arranjo preliminar'),el('strong','MPPT '+x.mppt+' · '+x.strings+' '+(x.strings===1?'string':'strings')),el('p',x.strings?x.modulesPerString+' módulos por string · '+x.modules+' módulos':'Não utilizado nesta proposta'));
  if(x.strings){
   card.append(facts([['Voc corrigida (cenário frio)',fmt(x.vocCold,1)+' V'],['Vmp por string (STC)',fmt(x.vmpStc,1)+' V'],['Corrente Imp total',fmt(x.impTotal,2)+' / '+fmt(x.maxImp,1)+' A'],['Corrente Isc de estudo',fmt(x.iscDesignTotal,2)+' / '+fmt(x.maxIsc,1)+' A']]));
   for(const [name,percent] of [['Utilização da corrente de operação',x.utilizationImpPercent],['Utilização da corrente de curto-circuito',x.utilizationIscPercent]]){
    const row=el('div',undefined,'ta-limit'+(percent>100?' ta-over':'')),bar=el('progress');bar.max=100;bar.value=Math.max(0,Math.min(percent,100));bar.setAttribute('aria-label',name);row.append(el('span',name),el('strong',fmt(percent,1)+'%'),bar);card.append(row);
   }
  }grid.append(card);
 }
 panel.append(grid);
 const caveat=el('p','Cenário adotado para conferência preliminar: temperatura mínima da célula '+layout.minCellC+' °C, ganho hipotético de corrente '+fmt(layout.rearCurrentGainPercent,0)+'% e fator de curto-circuito '+fmt(layout.designShortFactor,2)+'. Não são dados meteorológicos validados para o local.','ta-tech-note');panel.append(caveat);
 const more=el('details',undefined,'ta-customer-details'),list=el('ul');
 for(const item of [...(engineering.documentSources||[]),engineering.association,engineering.structureReview,...(layout.alerts||[])].filter(Boolean))list.append(el('li',item));
 more.append(el('summary','Fontes documentais e verificações ainda pendentes'),list);panel.append(more);
 return panel;
}
export function technicalPanel(s,synthetic,engineering=null){
 if(engineering?.status==='preliminary_unvalidated'||engineering?.status==='needs_configuration')return documentedMpptPanel(s,engineering);
 const root=el('section',undefined,'ta-card ta-technical-full');root.id='ta-electrical';
 root.append(el('h3','Dimensionamento elétrico'),el('p','Arranjo dos módulos, tensões, correntes e limites do inversor. Pré-cálculo, não projeto executivo.'));
 const spec=demoSpec(s,synthetic);
 if(!spec){root.append(facts([['Potência CC',fmt(s.project.dcKwp,2)+' kWp'],['Potência CA',fmt(s.project.acKw,2)+' kW'],['CC/CA',fmt(s.project.dcKwp/s.project.acKw*100)+'%'],['Strings e MPPTs','Pendente de ficha e arranjo confirmado']]),el('p','Os limites elétricos serão exibidos quando a ficha exata e a distribuição de strings estiverem disponíveis. Não utilizamos valores de outro equipamento.','ta-tech-note'));return root;}
 const grid=el('div',undefined,'ta-two'),draw=el('div',undefined,'ta-diagram'),side=el('div',undefined,'ta-tech-side');draw.append(diagram(spec),el('p','2 strings de 10 módulos · 20 módulos no total. Proteção externa não representada; sua topologia exige validação.'));grid.append(draw,side);root.append(grid);
 const controls=el('div',undefined,'ta-electrical-controls');
 function slider(t,min,max,value){const l=el('label',t),v=el('strong'),a=el('input');a.type='range';a.min=String(min);a.max=String(max);a.value=String(value);l.append(v,a);controls.append(l);return {a,v};}
 const temp=slider('Temperatura mínima da célula',-10,25,10),gain=slider('Acréscimo hipotético de corrente',0,40,8),out=el('div'),limits=el('div',undefined,'ta-limits');side.append(controls,out,limits);
 function render(){const t=Number(temp.a.value),g=Number(gain.a.value);temp.v.textContent=t+' °C';gain.v.textContent=g+'%';const r=evaluateDemo(spec,t,g);if(r.status==='incomplete'){out.textContent=r.reason;limits.replaceChildren();return;}out.replaceChildren(facts([['Voc corrigida máxima',fmt(Math.max(...r.groups.map(x=>x.vocCold)))+' V'],['Vmp nominal por string',fmt(spec.module.vmp*10)+' V'],['Imp máxima por MPPT',fmt(Math.max(...r.groups.map(x=>x.impTotal)))+' A'],['CC/CA',fmt(r.dcAcRatio*100)+'%']]));limits.replaceChildren();for(const check of r.checks.filter(c=>/\.voc$|\.imp_total$|\.isc_total$|^potencia_dc$/.test(c.id))){const row=el('div',undefined,'ta-limit'+(check.passed?'':' ta-over')),ratio=100*check.actual/check.limit,bar=el('progress');bar.max=Math.max(100,ratio);bar.value=ratio;bar.setAttribute('aria-label',check.id);const name=check.id.replace(/^mppt(\d+)\./,'MPPT $1 · ').replace('imp_total','Imp').replace('isc_total','Isc').replace('voc','Voc').replace('potencia_dc','Potência CC');row.append(el('span',name),el('strong',fmt(ratio)+'% · '+fmt(check.actual)+' / '+fmt(check.limit)),bar);limits.append(row);}limits.append(el('p',r.status==='preliminary_pass'?'Limites do exemplo atendidos nas verificações calculadas.':'Há limites não atendidos no exemplo.',r.status==='preliminary_pass'?'ta-good':'ta-warn')); }
 controls.addEventListener('input',render);render();root.append(el('p','Especificações fictícias, fatores ilustrativos. Não transferir este resultado a outros modelos.','ta-tech-note'));return root;
}
export function securityPanel(){const root=el('section',undefined,'ta-card');root.id='ta-security';root.append(el('h3','Segurança, garantias e certificações'),el('p','Situação documental do kit. Nenhum registro é considerado confirmado sem evidência vinculada.'));const grid=el('div',undefined,'ta-security');for(const [t,p] of [['Registro Inmetro','Conferir modelo e registro'],['Garantia dos módulos','Conferir termo de produto e potência'],['Proteções do inversor','Confirmar AFCI, DPS e seccionamento'],['Proteção CC e CA','Validar tensão, corrente e coordenação'],['Estrutura e corrosão','Conferir manual, ambiente e cargas'],['Documentação técnica','Vincular fichas e validar dimensionamento']]){const card=el('div',undefined,'ta-option');card.append(el('small','Pendente de validação','ta-state'),el('strong',t),el('p',p));grid.append(card);}root.append(grid);return root;}
