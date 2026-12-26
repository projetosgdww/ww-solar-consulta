import {wwReference} from './fotus-catalog.mjs';
import {prepareQuote,prepareProposal,estimateKitArea} from './quote-core.mjs';
import {CEARA_MUNICIPALITIES,findCearaMunicipality} from './ceara-municipios.mjs';
import {DEMO_HSP,DEMO_SOURCE,municipalIrradiance,COMMERCIAL_MUNICIPALITY_IDS} from './municipal-irradiance.mjs';
import {shareRequest,reportUrl} from './share-client.mjs';
import {equipmentTitle,renderEquipmentFacts,technicalPanel,securityPanel,structurePanel} from './customer-technical.mjs';
import {reviewImportedKit,syntheticKits,CATALOG_FIXED_FIELDS,technicalKitIssue} from './catalog-import.mjs';
import {autoEngineeringForDraft} from './auto-engineering.mjs';
import {auditCatalogKits} from './kit-readiness.mjs';
import {buildGenerationInsights} from './generation-insights.mjs';
import {reportModal} from './report-modal.mjs';
// Ordena pelos preços exibidos, mantendo itens sem valor depois dos precificados.
export function sortProposalKits(rows){
 const collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
 const price=row=>{const n=Number(row?.price);return Number.isFinite(n)&&n>0?n:Infinity;};
 return [...rows].sort((a,b)=>price(a)-price(b)||collator.compare(a.id||'',b.id||''));
}
export function proposalKitLabel(row){
 const compact=(v,n)=>{const s=String(v||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s;};
 const q=row.payload||{},title=String(row.title||''),standard=title.startsWith('Kit Solar WW ')?title.slice('Kit Solar WW '.length).split(' · '):[];
 const power=Number(q.potenciaKwp);
 const parts=standard.length?standard:[Number.isFinite(power)?power.toLocaleString('pt-BR',{maximumFractionDigits:3})+' kWp':compact(title,35),
  compact(q.moduloFabricante,22)+(q.moduloWp?' '+q.moduloWp+' Wp':'')];
 const inverter=String(q.inversor||'');
 const candidates=[...inverter.split('|').slice(1).map(x=>x.trim()),...Array.from(inverter.matchAll(/\(([A-Z][A-Z0-9./_-]*[0-9][A-Z0-9./_-]*)\)/gi),m=>m[1])];
 const model=candidates.find(x=>/[A-Z]/i.test(x)&&/[0-9]/.test(x)&&!/[|\s]/.test(x));
 if(model)parts.splice(standard.length?2:1,0,compact(model,28));
 // Mesma estimativa média utilizada no catálogo público, em kWh por mês.
 if(Number.isFinite(power)&&power>0)parts.splice(1,0,(Math.round(power*128*100)/100).toLocaleString('pt-BR',{maximumFractionDigits:2})+' kWh/mês');
 const salePrice=Number(row.price);
 if(Number.isFinite(salePrice)&&salePrice>0)parts.push(salePrice.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}));
 return parts.filter(Boolean).join(' · ');
}
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const el=(t,v,c)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=String(v);if(c)n.className=c;return n;};
const fmt=(v,d=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function availabilityMessage(s){
 const p=s.project||{},q=s.quote||{},kit=s.connectionKit?.id||p.title||'da proposta';
 const power=Number.isFinite(p.dcKwp)?' ('+fmt(p.dcKwp,2)+' kWp)':'';
 const reference=[p.customerName,p.municipality?(p.municipality+(p.state?'/'+p.state:'')):''].filter(Boolean).join(' · ');
 const price=q.priceStatus==='fixed'&&Number.isSafeInteger(q.salePriceCents)?' Valor exibido: '+money(q.salePriceCents)+'.':'';
 return 'Olá! Gostaria de confirmar a disponibilidade e pedir uma cotação atualizada do kit '+kit+power+'.'+(reference?' Proposta: '+reference+'.':'')+price;
}
const svg=(t,a={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v] of Object.entries(a))e.setAttribute(k,String(v));return e;};
function label(s,x,y,v,a={}){const n=svg('text',{x,y,fill:'#536962','font-size':11,...a});n.textContent=v;s.append(n);}
function section(t,sub){const n=el('section',undefined,'ta-card');n.append(el('h3',t));if(sub)n.append(el('p',sub));return n;}
function detail(t,...nodes){return reportModal(t,...nodes);}
function analysisCard(title,subtitle,eyebrow,...nodes){
 const entry=reportModal(title,...nodes),button=entry.children[0],arrow=button.children[1],copy=el('span',undefined,'ta-analysis-copy');
 entry.className+=' ta-analysis-card';
 copy.append(el('small',eyebrow),el('strong',title),el('span',subtitle));button.replaceChildren(copy,arrow);
 return entry;
}
function metric(t,v,u){const n=el('div',undefined,'ta-metric');n.append(el('small',t),el('strong',v),el('span',u));return n;}
function chart(rows,{line=false,dual=false,unit='kWh',name='Geração',onSelect}={}){
 const w=720,h=260,l=60,r=dual?55:25,t=25,b=40,pw=w-l-r,ph=h-t-b,s=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':name});
 const max=Math.max(1,...rows.map(d=>d.value))*1.12,x=i=>l+(i+.5)*pw/rows.length,y=v=>t+ph*(1-v/max);
 for(let i=0;i<=4;i++){const v=i*max/4,yy=y(v);s.append(svg('line',{x1:l,x2:w-r,y1:yy,y2:yy,stroke:'#dbe6da','stroke-dasharray':'3 4'}));label(s,l-8,yy+4,fmt(v),{'text-anchor':'end'});}
 if(line){s.append(svg('polygon',{points:[x(0)+','+(t+ph),...rows.map((d,i)=>x(i)+','+y(d.value)),x(rows.length-1)+','+(t+ph)].join(' '),fill:'#FA4100','fill-opacity':.1}),svg('polyline',{points:rows.map((d,i)=>x(i)+','+y(d.value)).join(' '),fill:'none',stroke:'#FA4100','stroke-width':3}));}
 rows.forEach((d,i)=>{const g=svg('g'),mark=line?svg('circle',{cx:x(i),cy:y(d.value),r:3.5,fill:'#FA4100'}):svg('rect',{x:x(i)-pw/rows.length*.33,y:y(d.value),width:pw/rows.length*.66,height:t+ph-y(d.value),rx:4,fill:'#26463e'});const title=svg('title');title.textContent=d.label+' · '+fmt(d.value,2)+' '+unit+(dual?' · '+fmt(d.hsp,3)+' HSP':'');g.append(mark,title);if(onSelect){g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',title.textContent);g.addEventListener('pointerenter',()=>onSelect(i));g.addEventListener('focus',()=>onSelect(i));g.addEventListener('click',()=>onSelect(i));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(i);}});}s.append(g);if(rows.length<=12||i%5===0||i===rows.length-1)label(s,x(i),h-12,d.label,{'text-anchor':'middle'});});
 if(dual){const m=Math.max(1,...rows.map(d=>d.hsp))*1.12,hy=v=>t+ph*(1-v/m);s.append(svg('polyline',{points:rows.map((d,i)=>x(i)+','+hy(d.hsp)).join(' '),fill:'none',stroke:'#FA4100','stroke-width':3,'pointer-events':'none'}));rows.forEach((d,i)=>s.append(svg('circle',{cx:x(i),cy:hy(d.hsp),r:3,fill:'#FA4100','pointer-events':'none'})));for(let i=0;i<=4;i++)label(s,w-r+7,hy(m*i/4)+4,fmt(m*i/4,1),{fill:'#a83000'});}
 return s;
}
function reportNav(entries){const n=el('nav',undefined,'ta-report-nav ta-client-nav');n.setAttribute('aria-label','Seções do relatório');for(const [id,t] of entries){const a=el('a',t);a.href='#'+id;n.append(a);}return n;}
const reportNavControls=new WeakMap();
export function activateReportNav(root,nav){
 reportNavControls.get(root)?.abort();
 const view=document.defaultView;
 if(!view?.addEventListener||!nav.querySelectorAll)return;
 const entries=[...nav.querySelectorAll('a[href^="#ta-"]')].map(link=>[link,root.querySelector(link.getAttribute('href'))]).filter(([,section])=>section);
 if(!entries.length)return;
 const controller=new AbortController();reportNavControls.set(root,controller);
 const update=()=>{
  const boundary=nav.getBoundingClientRect().bottom+24;
  let active=entries[0][0];
  for(const [link,section] of entries)if(section.getBoundingClientRect().top<=boundary)active=link;
  const page=document.scrollingElement||document.documentElement;
  if(page&&page.scrollHeight>view.innerHeight+4&&page.scrollTop+view.innerHeight>=page.scrollHeight-4)active=entries.at(-1)[0];
  for(const [link] of entries)if(link===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
 };
 let queued=false;
 const schedule=()=>{if(queued)return;queued=true;const run=()=>{queued=false;if(!controller.signal.aborted)update();};if(view.requestAnimationFrame)view.requestAnimationFrame(run);else setTimeout(run,0);};
 view.addEventListener('scroll',schedule,{passive:true,capture:true,signal:controller.signal});
 view.addEventListener('resize',schedule,{signal:controller.signal});update();
}
function globalLossChart(pr){const s=svg('svg',{viewBox:'0 0 220 190',role:'img','aria-label':'Desempenho e perdas globais'}),circ=2*Math.PI*60;for(const [v,color,offset] of [[1,'#e3e9e3',0],[pr,'#26463e',0],[1-pr,'#FA4100',pr*circ]])if(v>0){const e=svg('circle',{cx:110,cy:90,r:60,fill:'none',stroke:color,'stroke-width':22,'stroke-dasharray':v*circ+' '+(circ-v*circ),'stroke-dashoffset':-offset,transform:'rotate(-90 110 90)'});s.append(e);}label(s,110,86,fmt(pr*100,1)+'%',{'text-anchor':'middle','font-size':25,'font-weight':800,fill:'#172123'});label(s,110,105,'desempenho',{'text-anchor':'middle'});return s;}
function equipmentIcon(kind){const s=svg('svg',{viewBox:'0 0 160 105',role:'img','aria-label':'Ilustração genérica: '+kind});const rect=(x,y,w,h,fill,rx=3)=>s.append(svg('rect',{x,y,width:w,height:h,fill,rx,stroke:'#65776e','stroke-width':1}));const line=(x1,y1,x2,y2)=>s.append(svg('line',{x1,y1,x2,y2,stroke:'#a5b7ac','stroke-width':1}));if(kind==='Módulo'){rect(52,5,56,94,'#172123');for(let i=1;i<5;i++)line(52+i*11.2,5,52+i*11.2,99);for(let i=1;i<8;i++)line(52,5+i*11.75,108,5+i*11.75);}else if(kind==='Estrutura'){s.append(svg('polygon',{points:'20,45 130,19 139,29 29,55',fill:'#172123',stroke:'#FA4100','stroke-width':2}),svg('path',{d:'M45 51V94M115 35V94M30 95H137M45 80L115 56',stroke:'#65776e','stroke-width':5,fill:'none'}));}else{rect(35,12,90,77,kind==='Inversor'?'#fff':'#172123',7);rect(46,22,68,17,'#172123');s.append(svg('circle',{cx:55,cy:30,r:3,fill:'#81F002'}));for(let i=0;i<4;i++)rect(46+i*20,89,8,9,i%2?'#FA4100':'#65776e');}return s;}

// Mesma regra comercial do catálogo (cliente-core.js).
// A referência não substitui as séries técnicas de irradiação e geração.
function commercialGeneration(dcKwp){
 const monthlyKwh=Math.round(dcKwp*128*100)/100;
 return {monthlyKwh,annualKwh:Math.round(monthlyKwh*12*100)/100};
}
const fmtCommercialKwh=value=>value.toLocaleString('pt-BR',{maximumFractionDigits:2});
function proposalOverview({project,generation,quote},detailed=false){
 const proposal=el('article',undefined,'ta-proposal');
 const monthlyKwh=detailed?commercialGeneration(project.dcKwp).monthlyKwh:generation.averageMonthlyKwh;
 const cover=el('header',undefined,'ta-proposal-cover');
 const heading=el('div');
 heading.append(el('p','Proposta de energia solar','ta-proposal-kicker'),el('h2',project.customerName),
  el('p',project.municipality+' · '+project.state,'ta-proposal-location'));
 const price=el('div',undefined,'ta-proposal-price');
 price.append(el('span','Investimento total'),
  el('strong',quote.priceStatus==='on_request'?'Sob consulta':money(quote.salePriceCents)));
 cover.append(heading,price);

 const specs=el(detailed?'div':'dl',undefined,'ta-proposal-specs');
 for(const [label,value,target,icon] of [
  ['Potência do sistema',fmt(project.dcKwp,2)+' kWp','ta-equipment','module'],
  [detailed?'Geração média mensal estimada':'Geração média estimada',(detailed?fmtCommercialKwh(monthlyKwh):fmt(monthlyKwh))+' kWh/mês','ta-energy','sun']
 ]){
  if(!detailed){const item=el('div');item.append(el('dt',label),el('dd',value));specs.append(item);continue;}
  const item=el('a',undefined,'ta-proposal-stat');item.href='#'+target;
  const symbol=svg('svg',{viewBox:'0 0 32 32','aria-hidden':'true'});
  if(icon==='module'){
   symbol.append(svg('rect',{x:5,y:6,width:22,height:18,rx:2,fill:'none',stroke:'currentColor','stroke-width':2}),svg('path',{d:'M12 6v18M19 6v18M5 15h22M12 24l-2 4m9-4 2 4M8 28h16',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round'}));
  }else{
   symbol.append(svg('circle',{cx:16,cy:15,r:6,fill:'none',stroke:'currentColor','stroke-width':2}),svg('path',{d:'M16 2v4m0 18v4M3 15h4m18 0h4M6.8 5.8l2.8 2.8m12.8 12.8 2.8 2.8M25.2 5.8l-2.8 2.8M9.6 21.4l-2.8 2.8',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round'}));
  }
  const text=el('span',undefined,'ta-proposal-stat-text');text.append(el('span',label),el('strong',value));
  if(icon==='sun')text.append(el('small','Estimativa comercial. A geração pode variar conforme as condições climáticas e de instalação.','ta-monthly-average-note'));
  item.append(symbol,text);specs.append(item);
 }
 proposal.append(cover,specs);
 return proposal;
}

function areaEstimateBlock(moduleCount,contextLabel){
 const area=estimateKitArea(moduleCount);
 if(!area){
  console.warn('WW Solar: quantidade de módulos ausente ou inválida para estimativa de área (revisar proposta):',contextLabel||'');
  return null;
 }
 const box=el('div',undefined,'ta-area-estimate');
 box.append(el('strong',area.label),el('p',area.disclaimer));
 return box;
}

function proposalBrand(){
 const brand=el('div',undefined,'preview-brand ta-proposal-brand');
 const icon=svg('svg',{viewBox:'0 0 44 44',width:40,height:40,fill:'none','aria-hidden':'true'});
 icon.append(svg('circle',{cx:22,cy:22,r:12,stroke:'currentColor','stroke-width':4}),
  svg('path',{d:'M22 2v7M22 35v7M2 22h7M35 22h7M8 8l5 5M31 31l5 5M36 8l-5 5M13 31l-5 5',stroke:'currentColor','stroke-width':3.5,'stroke-linecap':'round'}));
 const text=el('span'),name=el('strong','WW');
 name.append(el('span','SOLAR'));text.append(name,el('small','PROPOSTA DE ENERGIA SOLAR'));
 brand.append(icon,text);return brand;
}

// Apresentação comercial resumida. Os dados vêm da mesma proposta validada.
export function renderSimpleProposal(root,s,synthetic=false){
 const {project:p,quote:q}=s;
 const wrap=el('article',undefined,'ta-demo ta-simple-proposal');
 const header=el('header',undefined,'ta-simple-cover');
 const identity=el('div',undefined,'ta-simple-identity');
 // O relatório compartilhado já apresenta a marca no cabeçalho externo.
 if(root.id!=='technical-report-root')identity.append(proposalBrand());
 identity.append(el('h2','Energia solar para '+p.customerName),el('p',p.municipality+' / '+p.state));
 header.append(identity);
 const price=el('div',undefined,'ta-simple-price');
 price.append(el('span','Investimento total'),el('strong',q.priceStatus==='on_request'?'Sob consulta':money(q.salePriceCents)),el('p','Frete grátis.'));
 header.append(price);wrap.append(header);
 const highlights=el('div',undefined,'ta-simple-highlights');
 for(const [title,value,explanation] of [
  ['Geração média estimada',fmtCommercialKwh(commercialGeneration(p.dcKwp).monthlyKwh)+' kWh/mês','Energia que o sistema pode gerar em média. A produção varia ao longo do ano.'],
  ['Tamanho do sistema',fmt(p.dcKwp,2)+' kWp','Potência instalada dos painéis solares.'],
  ['Painéis solares',fmt(q.equipment.find(e=>e.kind==='Módulo')?.quantity||0)+' unidades','Os painéis transformam a luz do sol em energia elétrica.']
 ]){
  const card=el('section');card.append(el('h3',title),el('strong',value),el('p',explanation));highlights.append(card);
 }
 wrap.append(highlights);
 const equipment=el('section',undefined,'ta-simple-section'),list=el('ul');
 equipment.append(el('h3','O que vem no sistema'));
 for(const item of q.equipment){
  const label=({'Módulo':'Painel solar','Inversor':'Inversor de energia','Estrutura':'Fixação dos painéis','Proteção CC':'Proteção elétrica'})[item.kind]||item.kind;
  list.append(el('li',fmt(item.quantity)+' × '+label));
 }
 equipment.append(list,el('p','A composição detalhada pode ser consultada na versão completa.'));
 wrap.append(equipment);
 const warning=el('p',s.technical?.status?.includes('constraint_exceeded')
  ?'Atenção: há uma restrição técnica no estudo. Consulte a equipe antes de contratar.'
  :'A geração é uma estimativa. A instalação depende da avaliação técnica do imóvel.','ta-simple-note');
 wrap.append(warning);
 const conditions=el('section',undefined,'ta-simple-section');
 conditions.append(el('h3','Condições'),el('p',synthetic?'Demonstração sem validade comercial.':
  'Frete grátis. Projeto elétrico de homologação incluso. Instalação à parte. TRT paga pelo contratante. Estoque sujeito a confirmação. A validade é informada no link da proposta.'));
 wrap.append(conditions);root.replaceChildren(wrap);
}

export function renderProposal(root,snapshot,synthetic=false){
 if(snapshot.proposalDetail==='simple'){renderSimpleProposal(root,snapshot,synthetic);return;}
 if(snapshot.schemaVersion===4){renderCustomer(root,snapshot,synthetic);return;}
 // Previously issued summary links have no historical technical data.
 const proposal=proposalOverview(snapshot),equipment=el('section',undefined,'ta-proposal-equipment');
 const list=el('ul');
 const names={'Módulo':['Módulo solar','Módulos solares'],'Inversor':['Inversor fotovoltaico','Inversores fotovoltaicos'],
  'Estrutura':['Conjunto de fixação','Conjuntos de fixação'],'Proteção CC':['Proteção elétrica','Proteções elétricas']};
 for(const item of snapshot.quote.equipment){
  const row=el('li'),name=el('div'),label=names[item.kind]?.[item.quantity===1?0:1]??item.kind;
  name.append(el('strong',label));
  if(!/^fabricante (não identificado|a confirmar)$/i.test(item.manufacturer))name.append(el('span',item.manufacturer));
  row.append(name,el('span',fmt(item.quantity)+' un.','ta-proposal-quantity'));list.append(row);
 }
 equipment.append(el('h3','Equipamentos incluídos'),list);
 const mod=snapshot.quote.equipment.find(e=>e.kind==='Módulo');
 const areaBox=areaEstimateBlock(mod?.quantity,snapshot.project?.title);
 const conditions=el('footer',undefined,'ta-proposal-conditions');
 conditions.append(el('p','Frete grátis. Instalação a combinar.'),el('p','Proposta de teste com geração ilustrativa e sem validade comercial.'));
 proposal.append(equipment);
 if(areaBox)proposal.append(areaBox);
 proposal.append(conditions);root.replaceChildren(proposal);
}

export function renderCustomer(root,s,synthetic=false,engineering=null,structureAnalysis=null){
 const wrap=el('div',undefined,'ta-demo ta-customer'),p=s.project,g=s.generation,q=s.quote;
 const electrical=engineering||s.technical||null,structure=structureAnalysis||s.structureAnalysis||null;
 const named=s.schemaVersion===4;
 const hero=named?proposalOverview(s,true):el('header',undefined,'ta-hero');
 if(!named)hero.append(el('small',s.publication==='official_pilot'?'WW SOLAR · ESTUDO PRELIMINAR':'WW SOLAR · PROPOSTA DEMONSTRATIVA'),el('h2',p.title),el('p',p.municipality+' · '+p.state+' | Estudo preliminar'));
 const nav=reportNav([['ta-summary','Visão geral'],['ta-energy','Geração'],['ta-equipment','Equipamentos'],['ta-electrical','Strings e diagrama'],['ta-structure','Estruturas'],['ta-security','Segurança'],['ta-technical','Detalhes'],['ta-conclusion','Condições']]);
 hero.id='ta-summary';wrap.append(hero,nav);
 if(named&&s.publication==='official_pilot'){
  const status=s.technical?.status;
  const exceeded=status==='constraint_exceeded'||status==='micro_constraint_exceeded';
  const missing=!s.technical||status==='needs_configuration'||status==='micro_pending_limits';
  const note=exceeded
   ?'Atenção: o arranjo ilustrado excede um limite elétrico do equipamento no cenário analisado. A geração estimada não considera a possível limitação. Consulte os detalhes antes de definir o equipamento.'
   :missing?'A compatibilidade elétrica ainda depende dos datasheets. O desenho de strings é ilustrativo.'
    :'Arranjo de strings preliminar; o projeto executivo pode ajustar as ligações.';
  wrap.append(el('p',note,'ta-generation-alert'));
 }
 const metrics=el('div',undefined,named?'ta-metrics ta-metrics-summary':'ta-metrics');
 if(named){metrics.setAttribute('role','group');metrics.setAttribute('aria-label','Indicadores do sistema fotovoltaico');}
 const module=q.equipment.find(e=>e.kind==='Módulo');
 const weighted=g.months.reduce((a,m)=>a+m.hsp*m.days,0)/g.months.reduce((a,m)=>a+m.days,0);
 if(!named)metrics.append(metric('Potência instalada',fmt(p.dcKwp,2),'kWp'));
 metrics.append(metric('Potência dos inversores',fmt(p.acKw,2)+'\u00a0kW',''),metric('Quantidade de módulos',fmt(module.quantity),'unidades'),metric('Relação CC/CA',fmt(p.dcKwp/p.acKw*100,1)+'%',''),metric('Fator de desempenho',fmt(g.pr*100,1)+'%','PR estimado'));
 if(!named)metrics.append(metric('Geração média mensal',fmt(g.averageMonthlyKwh),'kWh/mês'));
 metrics.append(metric(named?'Geração anual estimada':'Geração anual',named?fmtCommercialKwh(commercialGeneration(p.dcKwp).annualKwh):fmt(g.annualKwh),'kWh/ano'),metric('Irradiação média',fmt(weighted,3),'kWh/m²/dia'));
 wrap.append(metrics);
 const areaBox=areaEstimateBlock(module?.quantity,p.title);
 if(areaBox)wrap.append(areaBox);
 if(!named){
  const price=el('section',undefined,'ta-investment');price.append(el('small','INVESTIMENTO TOTAL'),el('strong',q.priceStatus==='on_request'?'Valor sob consulta':money(q.salePriceCents)),el('p',q.priceStatus==='on_request'?'Prévia técnica sem preço fechado. A proposta comercial deverá ter seu valor confirmado antes de ser apresentada como oferta.':s.publication==='official_pilot'?'Frete grátis. Projeto elétrico de homologação incluso. Instalação à parte.':'Orçamento único · valor de homologação · instalação conforme condições específicas. Frete grátis.'));wrap.append(price);
 }
 const energy=section('Quanto o sistema pode gerar?','A produção varia durante o ano. Barras: energia em kWh. Linha laranja: irradiação média diária.');const info=el('p',undefined,'ta-detail');const select=i=>{const m=g.months[i];info.textContent=months[i]+' · '+m.days+' dias · '+fmt(m.kwh,1)+' kWh · '+fmt(m.hsp,3)+' HSP';};energy.append(chart(g.months.map((m,i)=>({label:months[i],value:m.kwh,hsp:m.hsp})),{dual:true,onSelect:select,name:'Geração e irradiação mensal'}),info);select(0);if(named)energy.append(el('p','As projeções técnicas consideram a irradiação solar local e as variações sazonais, podendo diferir da estimativa comercial.','ta-detail'));energy.id='ta-energy';const losses=section('Desempenho e perdas globais','A parcela total de perdas é estimada pelo PR. A divisão por componentes exige dados técnicos específicos.');losses.append(globalLossChart(g.pr),el('p',fmt((1-g.pr)*100,1)+'% de perdas estimadas'));const energyGrid=el('div',undefined,'ta-energy-layout');energyGrid.append(energy,losses);wrap.append(energyGrid);
 const equipments=section('Equipamentos incluídos'),grid=el('div',undefined,'ta-equipment-grid');
 for(const e of q.equipment){
  const c=el('div',undefined,'ta-option'),pic=el('div',undefined,'ta-illustration');
  pic.append(equipmentIcon(e.kind));
  c.append(el('small',e.kind),pic,el('strong',equipmentTitle(e,structure)),el('span',e.quantity+' un.'),renderEquipmentFacts(e,s,synthetic,electrical,structure));
  grid.append(c);
 }
 equipments.id='ta-equipment';equipments.append(grid);
 if(q.composition?.length){const list=el('ul',undefined,'ta-composition-list');q.composition.forEach(x=>list.append(el('li',x)));equipments.append(detail('Ver composição completa do kit',list));}
 const technical=section('Detalhes da análise');
 const insights=buildGenerationInsights(g),chartGrid=el('div',undefined,'ta-two ta-generation-explained');
 const addHighlights=(target,items)=>{
  const n=el('div',undefined,'ta-generation-highlights');
  for(const [title,value] of items){const item=el('div');item.append(el('small',title),el('strong',value));n.append(item);}
  target.append(n);
 };
 const makeTable=(summary,headers,lines)=>{
  const scroll=el('div',undefined,'ta-scroll ta-generation-table'),table=el('table');
  const hrow=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';hrow.append(th);}
  const thead=el('thead');thead.append(hrow);table.append(thead);
  const tbody=el('tbody');for(const cells of lines){const tr=el('tr');for(const v of cells)tr.append(el('td',String(v)));tbody.append(tr);}table.append(tbody);
  scroll.append(table);return reportModal(summary,scroll);
 };
 const accCard=section('Geração acumulada no ano','Evolução acumulada mês a mês.');
 addHighlights(accCard,[['Maior geração mensal',months[insights.peakMonth.month-1]+' · '+fmt(insights.peakMonth.kwh,1)+' kWh']]);
 const accSelection=el('p',undefined,'ta-generation-selection');accSelection.setAttribute('role','status');accSelection.setAttribute('aria-live','polite');
 const accSelect=i=>{const m=insights.months[i];accSelection.textContent=months[i]+' · '+fmt(m.kwh,1)+' kWh no mês · '+fmt(m.cumulativeKwh/1000,2)+' MWh acumulados';};
 const acc=chart(insights.months.map((m,i)=>({label:months[i],value:m.cumulativeKwh/1000})),{line:true,unit:'MWh',name:'Energia acumulada de janeiro a cada mês, em MWh',onSelect:accSelect});
 accCard.append(acc,accSelection,makeTable('Ver tabela mensal',
  ['Mês','Geração do mês (kWh)','Acumulado desde janeiro (kWh)','Participação no ano'],
  insights.months.map((m,i)=>[months[i],fmt(m.kwh,1),fmt(m.cumulativeKwh,1),fmt(m.percentageOfYear,1)+'%'])));
 accSelect(11);
 const longCard=section('Geração anual projetada por 30 anos','Projeção ilustrativa com redução gradual do desempenho.');
 addHighlights(longCard,[['Total estimado nos 30 anos',fmt(insights.total30Kwh/1000,1)+' MWh']]);
 const yearSelection=el('p',undefined,'ta-generation-selection');yearSelection.setAttribute('role','status');yearSelection.setAttribute('aria-live','polite');
 const yearSelect=i=>{const y=insights.projection[i];yearSelection.textContent='Ano '+y.year+' · '+fmt(y.kwh/1000,2)+' MWh gerados · '+fmt(y.fraction*100,1)+'% de retenção';};
 const long=chart(insights.projection.map(y=>({label:String(y.year),value:y.kwh/1000})),{line:true,unit:'MWh',name:'Geração anual individual ao longo de 30 anos, cenário hipotético',onSelect:yearSelect});
 longCard.append(long,yearSelection,makeTable('Ver tabela de 30 anos',
  ['Ano','Retenção ilustrativa','Geração no ano (kWh)','Acumulado até o ano (MWh)'],
  insights.projection.map(y=>[String(y.year),fmt(y.fraction*100,1)+'%',fmt(y.kwh,1),fmt(y.cumulativeKwh/1000,2)])));
 yearSelect(0);
 chartGrid.append(accCard,longCard);wrap.append(chartGrid);
 if(g.basis==='synthetic'||/sint[eé]tic|exemplo|demonstra/i.test(g.source))wrap.append(el('p','Estimativas ilustrativas com dados de irradiação de homologação.','ta-generation-alert'));
 wrap.append(equipments);
 technical.id='ta-technical';
 const irradianceDetails=[el('p','Fonte: '+g.source)];
 if(g.basis==='municipal_climatology'){
  irradianceDetails.push(el('p','Estimativa com médias climatológicas da sede municipal. A projeção do imóvel depende da inclinação, orientação e sombras do local.'));
  if(typeof g.sourceUrl==='string'&&g.sourceUrl.startsWith('https://power.larc.nasa.gov/')){
   const link=el('a','Consultar série da NASA POWER');
   link.href=g.sourceUrl;
   link.target='_blank';link.rel='noopener noreferrer';
   irradianceDetails.push(link);
  }
 }
 const analysisCards=el('div',undefined,'ta-analysis-cards');
 analysisCards.append(analysisCard('Irradiação e perdas','Fonte dos dados e desempenho estimado','Dados do estudo',...irradianceDetails,el('p','PR: '+fmt(g.pr*100,1)+'% · perdas globais estimadas: '+fmt((1-g.pr)*100,1)+'%.')),
  analysisCard('Premissas de cálculo','Como estimamos geração e retenção','Metodologia',el('p','Geração mensal = potência CC × irradiação média diária (HSP) × dias do mês × fator de desempenho (PR).'),
   el('p','Projeção ilustrativa com 99% de retenção no primeiro ano e redução de 0,4 ponto percentual por ano depois disso. Retenção estimada no ano 30: '+fmt(insights.lastYear.fraction*100,1)+'%.')));
 technical.append(analysisCards);
 wrap.append(technicalPanel(s,synthetic,electrical),structurePanel(s,structure));
 if(named&&s.connectionKit&&globalThis.WWSolarPadraoEntrada){
  const connection=section('Referência de conexão e cabo de saída','Consulta preliminar da rede aérea Enel Ceará. O simulador trata o alimentador após o disjuntor geral, não o circuito exclusivo do inversor.');
  connection.className+=' ta-connection-panel';
  connection.append(globalThis.WWSolarPadraoEntrada.renderKit(document,s.connectionKit));
  wrap.append(connection);
 }
 wrap.append(securityPanel(),technical);
 const conclusion=section('Condições da proposta',s.publication==='official_pilot'?null:s.disclaimer);
 conclusion.id='ta-conclusion';
 if(s.publication==='official_pilot'){
  conclusion.className+=' ta-conditions-official';
  const grid=el('div',undefined,'ta-conditions-grid');
  for(const [title,description,contact] of [
   ['Equipamentos','Valor para os itens listados. Substituições serão informadas antes da contratação.'],
   ['Validade','Proposta e preço válidos até a data e hora indicadas no topo.'],
   ['Estoque e cotação','Sem reserva de estoque. Confirme a disponibilidade e peça uma cotação atualizada pelo ',true],
   ['Serviços e geração','Frete grátis. Projeto elétrico de homologação incluso. Instalação à parte. TRT paga pelo contratante. Geração estimada para a cidade, sujeita às condições do imóvel.']
  ]){
   const card=el('div',undefined,'ta-condition-item'),descriptionNode=el('p',description);
   if(contact){const link=el('a','WhatsApp (85) 99272-3637');link.href='https://wa.me/5585992723637?text='+encodeURIComponent(availabilityMessage(s));link.target='_blank';link.rel='noopener noreferrer';descriptionNode.append(link);}
   card.append(el('strong',title),descriptionNode);grid.append(card);
  }
  conclusion.append(grid);
  const footer=el('div',undefined,'ta-conditions-footer'),supplier=el('p',undefined,'ta-supplier');
  supplier.append(el('strong','WW Solar'),el('span','70.097.847 Francisco Welingson Sales Silva · CNPJ 70.097.847/0001-11 · Rua Projetada 01, nº 1431, Conj. Jardim das Oliveira, Bela Vista, Canindé/CE, CEP 62700-000'));
  const links=el('div',undefined,'ta-conditions-links');
  for(const [label,url] of [
   ['Falar com WW Solar','https://wa.me/5585992723637'],
   ['Termos','https://catalogo.wwplatform.com.br/termos.html'],
   ['Privacidade','https://catalogo.wwplatform.com.br/privacidade.html']
  ]){
   const link=el('a',label);link.href=url;link.rel='noreferrer noopener';link.target='_blank';links.append(link);
  }
  footer.append(supplier,links);conclusion.append(footer);
 }else conclusion.append(el('p','Este ambiente apresenta dados fictícios. Não há envio ao cliente, validade comercial ou contratação ativa.'));
 wrap.append(conclusion);root.replaceChildren(wrap);activateReportNav(root,nav);
}
export function mountSingleQuoteDemo(root,{loadKits=async()=>syntheticKits,authenticatedCatalog=false,getAccessToken=null,pilot=null,sellerMode=false,canViewHistory=true,demo=false}={}){
 if(root.querySelector('.ta-single-root'))return;
 const outer=el('div',undefined,'ta-single-root ta-demo'),primary=el('div',undefined,'ta-primary-actions'),toolbar=el('div',undefined,'ta-filter'),newProposal=el('button','Nova proposta'),historyButton=el('button','Histórico'),edit=el('button','Editar detalhes'),view=el('button','Prévia da proposta'),tech=el('button','Análise técnica'),online=el('button','Orçamento online');
 newProposal.type=historyButton.type=edit.type=view.type=tech.type=online.type='button';newProposal.disabled=historyButton.disabled=!!pilot;primary.hidden=!pilot;online.hidden=true;historyButton.hidden=!pilot||!canViewHistory;historyButton.setAttribute('aria-expanded','false');primary.append(newProposal,historyButton);toolbar.append(edit,view,tech,online);outer.append(primary,toolbar);
 const panel=el('section',undefined,'ta-card'),customer=el('div');outer.append(panel,customer);root.replaceChildren(outer);
 panel.append(el('h3','Criar orçamento'),el('p',pilot?'Selecione o kit, o cliente e a cidade para preparar a proposta.':'Homologação. Use um nome fictício.'));
 const origin=el('div',undefined,'ta-origin');const modes=el('div',undefined,'ta-two'),catalogMode=el('button',undefined,'ta-origin-option'),customMode=el('button',undefined,'ta-origin-option');catalogMode.type=customMode.type='button';catalogMode.append(el('strong','Kit cadastrado'));customMode.append(el('strong','Kit personalizado'));modes.append(catalogMode,customMode);origin.append(modes);panel.append(origin);
 let quoteMode='custom',selectedReview=null;
 if(pilot)origin.hidden=true;
 const kitPanel=el('div',undefined,'ta-card ta-kit-import'),kitLabel=el('label','Selecionar kit cadastrado'),kitSelect=el('select'),kitStatus=el('p','Carregando kits…','ta-status'),kitDetail=el('details');kitDetail.append(el('summary','Composição original e referências técnicas'));const kitInfo=el('div');kitDetail.append(kitInfo);kitSelect.setAttribute('aria-label','Kit cadastrado');kitSelect.disabled=true;kitLabel.append(kitSelect);kitPanel.append(kitLabel,kitStatus,kitDetail);
 const auditBox=el('details',undefined,'ta-audit-box'),auditSummary=el('summary','Auditoria técnica de todos os kits — carregando…'),auditInfo=el('p'),auditList=el('div',undefined,'ta-scroll');
 auditBox.append(auditSummary,auditInfo,auditList);kitPanel.append(auditBox);
 if(authenticatedCatalog&&getAccessToken&&!pilot){
  const knowledge=el('details',undefined,'ta-kb-panel'),summary=el('summary','Base Técnica WW — pesquisar equipamentos e fontes candidatas');
  const note=el('p','Pesquisa exclusiva do Super Admin. Os registros da biblioteca ainda não estão aprovados para cálculos elétricos.');
  const searchForm=el('form',undefined,'ta-kb-search'),input=el('input'),go=el('button','Pesquisar'),status=el('p','Digite fabricante ou modelo (mínimo 2 caracteres).','ta-kb-status'),results=el('div',undefined,'ta-kb-results');
  input.type='search';input.maxLength=80;input.required=true;input.minLength=2;input.placeholder='Ex.: PU600DNM101, Deye, Solplanet';input.setAttribute('aria-label','Pesquisar base técnica');go.type='submit';searchForm.append(input,go);
  searchForm.addEventListener('submit',async event=>{
   event.preventDefault();const query=input.value.trim();if(query.length<2)return;
   go.disabled=true;status.textContent='Consultando o índice privado…';results.replaceChildren();
   try{
    const data=await shareRequest(getAccessToken,{action:'knowledge',query});
    status.textContent=data.candidates.length+' candidato(s) exibidos; '+data.total+' no índice DEV. Fontes sincronizadas: '+(data.coverage?.sources??0)+'; especificações sincronizadas: '+(data.coverage?.specifications??0)+(data.coverage?.complete?' · índice completo.':' · índice documental parcial.')+' Nenhuma ficha está aprovada para dimensionamento.';
    for(const item of data.candidates){
     const card=el('div',undefined,'ta-kb-result'),head=el('strong',item.manufacturer+' · '+item.model),info=el('small','Candidato não validado'),details=el('button','Consultar fontes');
     details.type='button';
     details.addEventListener('click',async()=>{
      details.disabled=true;
      try{
       const data=await shareRequest(getAccessToken,{action:'knowledge_detail',id:item.id});
       const panel=el('div',undefined,'ta-kb-detail');
       panel.append(el('p',data.sources.length+' fonte(s) sincronizada(s); '+data.specifications.length+' parâmetro(s) disponíveis no DEV. A ausência de fontes pode decorrer de sincronização parcial, não da inexistência de datasheet. Candidatos, não aprovados.'))
       for(const s of data.sources)panel.append(el('p',(s.source_type||'Fonte')+' · SHA '+s.source_sha+(s.source_page?' · página '+s.source_page:'')));
       if(data.specifications.length){
        const table=el('table'),thead=el('thead'),tr=el('tr');
        for(const h of ['Parâmetro','Valor original','Fonte'])tr.append(el('th',h));thead.append(tr);table.append(thead);
        const tbody=el('tbody');for(const val of data.specifications){
         const tr=el('tr');for(const value of [val.parameter,val.value_raw,(val.source_sha||'')+(val.source_page?' · p. '+val.source_page:'')])tr.append(el('td',String(value??'')));tbody.append(tr);
        }table.append(tbody);const scroll=el('div',undefined,'ta-scroll');scroll.append(table);panel.append(scroll);
       }
       card.append(panel);
      }catch(e){card.append(el('p',e.message||'Consulta indisponível.'));}
      finally{details.disabled=false;details.hidden=true;}
     });
     card.append(head,info,details);results.append(card);
    }
   }catch(e){status.textContent=e.message||'Consulta indisponível.';}
   finally{go.disabled=false;}
  });
  knowledge.append(summary,note,searchForm,status,results);kitPanel.append(knowledge);
 }
 panel.append(kitPanel);
 const form=el('form',undefined,'ta-form'),fields={};form.addEventListener('submit',e=>e.preventDefault());panel.append(form);const compositionLabel=el('label','Composição pública do kit (uma descrição por linha, revise antes da prévia)');const compositionInput=el('textarea');compositionInput.rows=6;compositionInput.maxLength=12000;compositionLabel.append(compositionInput);const compositionBox=el('details',undefined,'ta-customer-details');compositionBox.append(el('summary','Revisar lista completa de componentes'),compositionLabel);panel.append(compositionBox);
 function field(key,title,value,type='text',min,max,step){const l=el('label',title),i=el('input');i.type=type;i.value=String(value);i.required=true;if(min!==undefined)i.min=String(min);if(max!==undefined)i.max=String(max);if(step!==undefined)i.step=String(step);l.append(i);form.append(l);fields[key]=i;return i;}
 const n=(k,t,v,min,max,step)=>field(k,t,v,'number',min,max,step);
 const name=field('customerName','Nome do cliente',authenticatedCatalog?'':'Cliente Exemplo');
 name.maxLength=120;name.required=false;name.placeholder='Ex.: Cliente Exemplo';
 field('title','Título do kit','Kit fotovoltaico');
 const originalMunicipality=field('municipality','Município',''),municipalityField=el('select');
 municipalityField.required=true;municipalityField.setAttribute('aria-label','Município do Ceará');
 const placeholder=el('option','Selecione um município do Ceará');placeholder.value='';placeholder.disabled=true;
 municipalityField.append(placeholder);
 for(const {id,name} of CEARA_MUNICIPALITIES){if(pilot&&!COMMERCIAL_MUNICIPALITY_IDS.includes(id))continue;const option=el('option',name);option.value=name;option.dataset.ibge=id;municipalityField.append(option);}
 municipalityField.value=pilot||!authenticatedCatalog?'Canindé':'';originalMunicipality.replaceWith(municipalityField);fields.municipality=municipalityField;municipalityField.parentElement.classList.add('ta-municipality-field');
 const uf=field('state','UF','CE');uf.readOnly=true;uf.maxLength=2;uf.title='Estado fixo: Ceará';uf.parentElement.classList.add('ta-uf-field');
 n('year','Ano de referência',2027,1900,2200,1);
 n('moduleCount','Quantidade de módulos',20,1,100000,1);n('moduleWp','Potência por módulo (W)',500,1,2000,1);field('moduleManufacturer','Fabricante do módulo','Fabricante exemplo');field('moduleModel','Modelo do módulo','M500');
 const modelInfo=el('small',undefined,'ta-model-provenance');modelInfo.setAttribute('aria-live','polite');fields.moduleModel.parentElement.append(modelInfo);
 n('inverterCount','Quantidade de inversores',1,1,1000,1);n('inverterKw','Potência CA unitária (kW)',8,.01,100000,.01);field('inverterManufacturer','Fabricante do inversor','Fabricante exemplo');field('inverterModel','Modelo do inversor','I8');
 field('structureManufacturer','Fabricante da estrutura','Fabricante exemplo');field('structureModel','Modelo da estrutura','Solo');n('structureCount','Quantidade de estruturas',3,1,100000,1);n('protectionCount','Quantidade de proteções CC',1,0,100000,1);field('protectionManufacturer','Fabricante da proteção','Fabricante exemplo');field('protectionModel','Modelo da proteção','P1');
 const cost=n('costReais','Custo do kit personalizado (R$)',10000,.01,10000000,.01);const priceInfo=el('p',undefined,'ta-price-info');panel.append(priceInfo);n('pr','PR (%)',77,1,100,.1);field('source','Fonte da irradiação',DEMO_SOURCE);
 const hs=el('details',undefined,'ta-monthly');hs.append(el('summary','Irradiação média diária dos 12 meses (HSP)'));const hgrid=el('div',undefined,'ta-month-grid');const inputs=DEMO_HSP.map((v,i)=>{const l=el('label',months[i]),a=el('input');a.type='number';a.min='0';a.max='24';a.step='.0001';a.value=String(v);a.required=true;l.append(a);hgrid.append(l);return a;});hs.append(hgrid);
 if(authenticatedCatalog){
  const refreshIrradiance=()=>{
   const series=municipalIrradiance(municipalityField.value);
   fields.source.value=series.source;
   inputs.forEach((input,i)=>{input.value=String(series.monthlyHsp[i]);});
  };
  fields.source.readOnly=true;
  inputs.forEach(input=>{input.readOnly=true;});
  municipalityField.addEventListener('change',refreshIrradiance);
  if(pilot)refreshIrradiance();
 }
 const advanced=el('details',undefined,'ta-customer-details ta-proposal-advanced');
 advanced.append(el('summary','Equipamentos e parâmetros técnicos'));
 const group=(target,title,keys,extra=null)=>{
  const set=el('fieldset',undefined,'ta-form-group'),legend=el('legend',title),grid=el('div',undefined,'ta-field-grid');
  for(const key of keys){const input=fields[key];const label=input.parentElement;label.dataset.field=key;if(['customerName','title','moduleModel','inverterModel','structureModel','source'].includes(key))label.classList.add('ta-field-wide');grid.append(label);}
  if(extra)grid.append(extra);set.append(legend,grid);target.append(set);
 };
 group(form,'Dados da proposta',['customerName','municipality']);
 form.append(priceInfo,advanced);
 group(advanced,'Identificação e custo',['title','state','year','costReais']);
 group(advanced,'Módulos fotovoltaicos',['moduleCount','moduleWp','moduleManufacturer','moduleModel']);
 group(advanced,'Inversor ou microinversor',['inverterCount','inverterKw','inverterManufacturer','inverterModel']);
 group(advanced,'Estrutura e fixação',['structureCount','structureManufacturer','structureModel']);
 group(advanced,'Proteções CC',['protectionCount','protectionManufacturer','protectionModel']);
 group(advanced,'Geração',['pr','source'],hs);
 fields.structureCount.required=false;fields.structureCount.min='0';
 fields.structureManufacturer.required=false;fields.structureModel.required=false;
 const status=el('p',undefined,'ta-status');status.setAttribute('role','status');const action=el('button','Visualizar proposta','button');action.type='button';panel.append(status,action);
 function show(which){panel.hidden=which!=='edit';customer.hidden=which==='edit';toolbar.hidden=!!pilot&&which==='start';sharePanel.hidden=online.hidden=which!=='view'||!getAccessToken;edit.setAttribute('aria-pressed',String(which==='edit'));view.setAttribute('aria-pressed',String(which==='view'));tech.setAttribute('aria-pressed',String(which==='technical'));}
 const sharePanel=el('section',undefined,'ta-card ta-share-panel');sharePanel.hidden=true;outer.append(sharePanel);
 sharePanel.tabIndex=-1;
 const historyPanel=el('section',undefined,'ta-card ta-history-panel');historyPanel.hidden=true;
 let refreshHistory=()=>{},closeQuick=()=>{},historyOpen=false;
 if(pilot&&getAccessToken&&canViewHistory){
  const heading=el('h3','Histórico de propostas'),hint=el('p',sellerMode?'Consulte suas propostas emitidas.':'Acesso exclusivo do superadmin. Links anteriores a esta atualização podem não ter nome ou endereço recuperável.'),refresh=el('button','Atualizar histórico','button'),more=el('button','Ver propostas anteriores','button'),info=el('p',undefined,'ta-status'),list=el('div',undefined,'ta-history-list');
  refresh.type=more.type='button';more.hidden=true;
  let nextOffset=null,loading=false;
  const date=value=>new Date(value).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short'});
  const load=async(append=false)=>{
   if(loading)return;
   loading=true;refresh.disabled=more.disabled=true;
   try{
    const data=await shareRequest(getAccessToken,{action:'history',offset:append?nextOffset:0});
    if(!append)list.replaceChildren();
    for(const item of data.items){
     const entry=el('div',undefined,'ta-history-entry'),name=el('strong',item.customerName||'Nome indisponível (link anterior)'),kit=el('p',(item.kitTitle||'Kit não identificado')+(item.kitId?' · '+item.kitId:'')),dates=el('p','Gerado: '+date(item.createdAt)+' · Expira: '+date(item.expiresAt)+(item.revokedAt?' · Revogado: '+date(item.revokedAt):'')),state=el('span',item.status==='ativo'?'Ativo':item.status==='revogado'?'Revogado':'Expirado','ta-history-state');
     entry.append(name,state,kit,dates);
     if(!sellerMode&&item.sellerName)entry.append(el('p','Vendedor: '+item.sellerName+(item.ownerId?' ('+item.ownerId.slice(0,8)+')':'')));
     else if(!sellerMode&&item.ownerId)entry.append(el('p','Autor: '+item.ownerId.slice(0,8)));
     if(item.token&&item.status==='ativo'){
      const link=el('a','Abrir proposta','ta-history-link');link.href=reportUrl(location.origin,item.token);link.target='_blank';link.rel='noopener noreferrer';entry.append(link);
     }else if(item.status==='ativo')entry.append(el('small','Link antigo indisponível no histórico.'));
     list.append(entry);
    }
    nextOffset=data.nextOffset;more.hidden=nextOffset===null;
    info.textContent=list.childElementCount?list.childElementCount+' proposta(s) exibida(s).':'Nenhuma proposta gerada até agora.';
    historyButton.disabled=false;historyPanel.hidden=!historyOpen;
   }catch(e){if(/histórico restrito|acesso não autorizado/i.test(e.message)){historyPanel.hidden=true;historyButton.hidden=true;}else{historyButton.disabled=false;historyPanel.hidden=!historyOpen;info.textContent=e.message;}}
   finally{loading=false;refresh.disabled=more.disabled=false;}
  };
  refresh.addEventListener('click',()=>void load());more.addEventListener('click',()=>void load(true));
  historyPanel.append(heading,hint,refresh,info,list,more);outer.insertBefore(historyPanel,toolbar);
  historyButton.addEventListener('click',()=>{historyOpen=!historyOpen;historyPanel.hidden=!historyOpen;historyButton.setAttribute('aria-expanded',String(historyOpen));if(historyOpen){closeQuick();historyPanel.scrollIntoView({block:'nearest'});}});
  refreshHistory=()=>void load();void load();
 }
 online.addEventListener('click',()=>{sharePanel.focus({preventScroll:true});sharePanel.scrollIntoView({block:'start'});});
 if(pilot){
  const quickPanel=el('section',undefined,'ta-card ta-quick-panel'),quick=el('form',undefined,'ta-quick-form'),title=el('h2','Nova proposta'),description=el('p','Escolha o kit, informe o cliente e selecione a cidade.'),kitLabel=el('label','Kit solar'),quickKit=el('select'),nameLabel=el('label','Nome do cliente'),quickName=el('input'),cityLabel=el('label','Cidade'),quickCity=el('select'),buttons=el('div',undefined,'ta-quick-actions'),cancel=el('button','Cancelar','button'),continueButton=el('button','Ver proposta','button'),modalStatus=el('p',undefined,'ta-status');
  quickPanel.hidden=true;quickPanel.id='ta-quick-panel';newProposal.setAttribute('aria-controls',quickPanel.id);newProposal.setAttribute('aria-expanded','false');
  quickKit.required=quickCity.required=quickName.required=true;quickName.maxLength=120;quickName.autocomplete='name';quickName.placeholder='Nome do cliente';
  const blank=el('option','Escolha um kit…');blank.value='';quickKit.append(blank);
  for(const {id,name} of CEARA_MUNICIPALITIES)if(COMMERCIAL_MUNICIPALITY_IDS.includes(id)){const option=el('option',name);option.value=name;quickCity.append(option);}
  quickCity.value='Canindé';
  kitLabel.append(quickKit);nameLabel.append(quickName);cityLabel.append(quickCity);cancel.type='button';continueButton.type='submit';buttons.append(cancel,continueButton);
  quick.append(title,description,kitLabel,nameLabel,cityLabel,buttons,modalStatus);quickPanel.append(quick);outer.insertBefore(quickPanel,toolbar);
  closeQuick=()=>{quickPanel.hidden=true;newProposal.setAttribute('aria-expanded','false');};
  newProposal.addEventListener('click',()=>{
   if(!quickPanel.hidden){closeQuick();return;}
   quickKit.replaceChildren(blank);for(const row of kitRows){const option=el('option',proposalKitLabel(row));option.value=row.id;option.disabled=!!row.commercial?.issue;quickKit.append(option);}
   quickKit.value='';quickName.value='';quickCity.value='Canindé';modalStatus.textContent='';
   historyOpen=false;historyPanel.hidden=true;historyButton.setAttribute('aria-expanded','false');quickPanel.hidden=false;newProposal.setAttribute('aria-expanded','true');quickPanel.scrollIntoView({block:'nearest'});quickKit.focus();
  });
  cancel.addEventListener('click',closeQuick);
  quick.addEventListener('submit',event=>{
   event.preventDefault();
   const row=kitRows.find(item=>item.id===quickKit.value);
   if(!row||row.commercial?.issue){modalStatus.textContent='Selecione um kit com preço liberado.';return;}
   if(!quickName.value.trim()){modalStatus.textContent='Informe o nome do cliente.';quickName.focus();return;}
   kitSelect.value=row.id;renderKit();
   fields.customerName.value=quickName.value.trim();municipalityField.value=quickCity.value;municipalityField.dispatchEvent(new Event('change'));
   closeQuick();edit.hidden=!!sellerMode;view.hidden=tech.hidden=false;chooseProposal();
  });
 }
 function applyMode(mode){
  quoteMode=mode;catalogMode.setAttribute('aria-pressed',String(mode==='catalog'));customMode.setAttribute('aria-pressed',String(mode==='custom'));
  cost.disabled=mode==='catalog';cost.parentElement.hidden=mode==='catalog';
  advanced.open=mode==='custom';
  for(const k of CATALOG_FIXED_FIELDS)fields[k].readOnly=mode==='catalog'&&!!selectedReview&&String(selectedReview.suggestions[k]??'')!=='';
  compositionInput.readOnly=mode==='catalog';
  priceInfo.textContent=mode==='catalog'?(selectedReview?.quoteOnly?'Valor sob consulta':selectedReview?.priceCents?'Valor do kit · '+money(selectedReview.priceCents):''):'Informe o custo em Equipamentos e parâmetros técnicos.';
  customer.replaceChildren();show('edit');
 }
 catalogMode.addEventListener('click',()=>applyMode('catalog'));
 customMode.addEventListener('click',()=>applyMode('custom'));
 function readDraft(){if(!findCearaMunicipality(fields.municipality.value)||fields.state.value!=='CE')throw Error('Selecione um município válido do Ceará.');if(quoteMode==='catalog'&&!selectedReview?.priceCents&&!selectedReview?.quoteOnly)throw Error('Selecione um kit com preço válido, ou personalize a cotação.');const hasProtection=Number(fields.protectionCount.value)>0;
 fields.protectionManufacturer.required=false;fields.protectionModel.required=false;
 fields.structureManufacturer.required=false;fields.structureModel.required=false;
 if(!form.checkValidity()){
  for(let parent=form.querySelector(':invalid')?.parentElement;parent&&parent!==form;parent=parent.parentElement){if(parent.tagName==='DETAILS')parent.open=true;}
  show('edit');form.reportValidity();throw Error('Confira os campos obrigatórios.');
 }const d={};for(const [k,i] of Object.entries(fields))d[k]=i.type==='number'?Number(i.value):i.value;d.costCents=Math.round(d.costReais*100);d.quoteMode=quoteMode;
 // Unidentified suppliers are labeled as pending, never fabricated.
 d.structureCount=fields.structureCount.value.trim()?Number(fields.structureCount.value):0;
 d.structureManufacturer=d.structureManufacturer.trim()||'Fabricante não identificado';
 d.structureModel=d.structureModel.trim()||'Modelo de fixação não identificado';
 if(hasProtection){d.protectionManufacturer=d.protectionManufacturer.trim()||'Fabricante a confirmar';d.protectionModel=d.protectionModel.trim()||'Modelo a confirmar';}d.municipalityIbgeId=findCearaMunicipality(d.municipality).id;if(quoteMode==='catalog'){d.projectPricing=selectedReview.projectPricing;d.catalogPriceCents=selectedReview.priceCents;d.catalogQuoteOnly=selectedReview.quoteOnly;d.sourceKitId=selectedReview.sourceKitId;for(const k of CATALOG_FIXED_FIELDS){const v=selectedReview.suggestions[k];if(v!==''&&v!==null&&v!==undefined&&String(d[k])!==String(v))throw Error('Composição alterada: use kit personalizado.');}}d.pr/=100;d.useMunicipalIrradiance=authenticatedCatalog;d.monthlyHsp=inputs.map(i=>Number(i.value));d.reviewedComposition=compositionInput.value.split('\n').map(x=>x.trim()).filter(Boolean);return d;}
 let currentDraft=null,currentProposalKey=null,proposalDetail='complete';
 const chooser=el('dialog',undefined,'ta-detail-chooser');
 const chooserTitle=el('h2','Como deseja ver a proposta?');
 chooserTitle.id='ta-detail-chooser-title';chooser.setAttribute('aria-labelledby',chooserTitle.id);
 chooser.append(chooserTitle,el('p','Escolha o formato para visualizar e gerar o link.'));
 for(const [level,title,description] of [
  ['simple','Proposta simples','Resumo em linguagem acessível para o cliente.'],
  ['complete','Proposta completa','Apresentação atual com todos os detalhes técnicos.']
 ]){
  const option=el('button',undefined,'ta-detail-option');option.type='button';
  option.append(el('strong',title),el('span',description));
  option.addEventListener('click',()=>{proposalDetail=level;chooser.close();preview();});
  chooser.append(option);
 }
 const cancelDetail=el('button','Cancelar','ta-detail-cancel');cancelDetail.type='button';
 cancelDetail.addEventListener('click',()=>chooser.close());chooser.append(cancelDetail);outer.append(chooser);
 function chooseProposal(){if(!chooser.open)chooser.showModal();}
 let refreshLink=()=>{};
 function preview(technical=false){
  try{
   if(pilot&&!technical&&selectedReview?.commercialIssue)throw Error('Kit em revisão: '+selectedReview.commercialIssue+' Consulte o estudo técnico enquanto a validação é concluída.');
   const draft=readDraft();if(!technical)draft.proposalDetail=proposalDetail;const snapshot=prepareQuote(draft);
   const engineering=quoteMode==='catalog'?selectedReview?.engineering:autoEngineeringForDraft(draft);
   const structure=quoteMode==='catalog'?selectedReview?.structureAnalysis:null;
   if(technical){
    renderCustomer(customer,pilot?{...snapshot,publication:'official_pilot'}:snapshot,!authenticatedCatalog,engineering,structure);
    show('technical');
   }else{
    const proposal=prepareProposal(draft,snapshot,engineering,structure,quoteMode==='catalog'?selectedReview?.connectionKit:null);
    if(pilot){proposal.publication='official_pilot';proposal.technicalReview={issue:selectedReview?technicalKitIssue(selectedReview):null};}
    renderProposal(customer,proposal,!authenticatedCatalog);
    currentDraft=draft;currentProposalKey=JSON.stringify(proposal);
    show('view');
    refreshLink();
   }
   status.textContent='';
  }catch(e){currentDraft=null;currentProposalKey=null;customer.replaceChildren();status.textContent=e.message;show('edit');}
 }
 if(typeof getAccessToken==='function'){
  const heading=el('h3','Orçamento online'),note=el('p',pilot?'A proposta e o link valem por 24 horas. Compartilhe o link apenas com o destinatário.':'O link de teste expira em 24 horas.');
  const confirmLabel=el('label',pilot?' Confirmo o valor dos equipamentos e as condições da proposta':' Confirmo que o nome e os dados são fictícios'),confirm=el('input');confirm.type='checkbox';confirmLabel.prepend(confirm);
  const generate=el('button',pilot?'Gerar link da proposta':'Gerar link de teste','button'),revoke=el('button','Revogar link','button'),copy=el('button','Copiar link','button'),output=el('input'),message=el('p',undefined,'ta-status'),open=el('a','Abrir proposta');
  const issued=new Map();let busy=false;
  let visibleKey=null;
  const activeLink=()=>{
   const link=issued.get(currentProposalKey);
   if(link&&Date.parse(link.expiresAt)>Date.now())return link;
   issued.delete(currentProposalKey);return null;
  };
  const actions=el('div',undefined,'ta-proposal-actions');
  actions.append(generate,open,copy,revoke);
  generate.type=revoke.type=copy.type='button';output.readOnly=true;output.setAttribute('aria-label','Link do orçamento');
  message.setAttribute('role','status');open.target='_blank';open.rel='noopener noreferrer';
  const updateButtons=()=>{generate.disabled=busy||!confirm.checked||!!activeLink();revoke.disabled=copy.disabled=busy;};
  refreshLink=()=>{
   if(visibleKey!==currentProposalKey){confirm.checked=false;visibleKey=currentProposalKey;}
   const link=activeLink();
   confirmLabel.hidden=generate.hidden=!!link;
   output.hidden=open.hidden=copy.hidden=revoke.hidden=!link;
   output.value=link?reportUrl(location.origin,link.token):'';
   if(link)open.href=output.value;else open.removeAttribute('href');
   message.textContent=link?'Válido até '+new Date(link.expiresAt).toLocaleString('pt-BR')+'.':'';
   updateButtons();
  };
  confirm.addEventListener('change',updateButtons);
  generate.addEventListener('click',async()=>{
   const key=currentProposalKey,draft=currentDraft;
   if(busy||!confirm.checked||activeLink()||!draft)return;
   busy=true;updateButtons();
   try{
    const confirmation=pilot?{officialConfirmed:true}:{demoConfirmed:true};
    const link=await shareRequest(getAccessToken,{action:'create',draft:{...draft,presentation:'proposal',...confirmation}});
    issued.set(key,link);refreshLink();refreshHistory();
   }catch(e){if(currentProposalKey===key)message.textContent=e.message;}
   finally{busy=false;updateButtons();}
  });
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output.value);message.textContent='Link copiado.';}catch{output.focus();output.select();message.textContent='Selecione e copie o endereço.';}});
  revoke.addEventListener('click',async()=>{
   const key=currentProposalKey,link=activeLink();
   if(busy||!link)return;
   busy=true;updateButtons();
   try{
    await shareRequest(getAccessToken,{action:'revoke',reportId:link.reportId});
    issued.delete(key);refreshLink();refreshHistory();
    if(currentProposalKey===key){confirm.checked=false;message.textContent='Link revogado.';}
   }catch(e){if(currentProposalKey===key)message.textContent=e.message;}
   finally{busy=false;updateButtons();}
  });
  sharePanel.append(heading,note,confirmLabel,actions,output,message);
  refreshLink();
 }
 let kitRows=[];
 function renderKit(){try{const row=kitRows.find(r=>r.id===kitSelect.value);if(!row){selectedReview=null;applyMode(quoteMode);return;}const review=reviewImportedKit(row);
 if(pilot){
  review.commercialIssue=row.commercial?.issue||null;
 review.technicalIssue=technicalKitIssue(review);
  if(!review.commercialIssue){review.priceCents=row.commercial.priceCents;review.quoteOnly=false;}
 }
 review.projectPricing=row.projectPricing||null;selectedReview=review;compositionInput.value=review.lines.join('\n');
 modelInfo.replaceChildren(el('span',review.moduleIdentity.source));
 if(review.moduleIdentity.url){const link=el('a','Consultar registro Inmetro');link.href=review.moduleIdentity.url;link.target='_blank';link.rel='noopener noreferrer';modelInfo.append(link);}for(const [k,v] of Object.entries(review.suggestions)){if(fields[k])fields[k].value=String(v??'');}
 // The isolated preview uses synthetic kits without a registered manufacturer.
 if(demo&&!authenticatedCatalog)for(const key of ['moduleManufacturer','moduleModel','inverterManufacturer','inverterModel'])if(!fields[key].value)fields[key].value='Exemplo demonstrativo';
 customer.replaceChildren();kitInfo.replaceChildren(el('p','Kit: '+(row.wwCode||wwReference(review.sourceKitId))),el('p','Módulo: '+(review.moduleDescription||'Descrição pendente')),el('p','Inversor: '+(review.inverterDescription||'Descrição pendente')),el('p','Fixação: '+(review.fixation||'Pendente')));const list=el('ul');review.lines.forEach(line=>list.append(el('li',line)));kitInfo.append(list);for(const ref of [review.moduleReference,review.inverterReference])if(ref)kitInfo.append(el('p',ref.sku+' · '+(ref.model||ref.manufacturer)+' · referência preliminar, variante não confirmada'));
 if(review.projectPricing)kitInfo.append(el('p','Projeto elétrico de homologação incluído · '+money(review.projectPricing.priceCents)+' · '+review.projectPricing.acKw.toLocaleString('pt-BR')+' kW CA. TRT paga pelo contratante.'));
 if(review.compositionSource)kitInfo.append(el('p',review.compositionSource));
 const readiness=review.readiness;
 kitInfo.append(el('p','Situação técnica: '+readiness.label),el('p','Estruturas: '+(readiness.structure==='sufficient'?'Capacidade nominal identificada':readiness.structure==='deficit'?'Capacidade nominal insuficiente':'Capacidade a confirmar')));
 const pending=readiness.requirements.filter(req=>!(pilot&&!review.commercialIssue&&req.startsWith('Valor comercial sob consulta:')));
 const checklist=el('details'),ul=el('ul');for(const req of pending)ul.append(el('li',req));
 checklist.append(el('summary','Documentos e verificações pendentes ('+pending.length+')'),ul);kitInfo.append(checklist);
 kitStatus.textContent=review.commercialIssue?'Preço não liberado: '+review.commercialIssue:'Proposta comercial disponível. O desenho de strings é preliminar.';
 applyMode(quoteMode);}catch(e){selectedReview=null;kitStatus.textContent=e.message;customer.replaceChildren();}}
 kitSelect.addEventListener('change',renderKit);const blank=el('button','Novo kit em branco','button');blank.type='button';kitPanel.append(blank);blank.addEventListener('click',()=>{selectedReview=null;kitSelect.value='';modelInfo.replaceChildren();for(const [k,input] of Object.entries(fields))if(!['municipality','state','year','pr','source'].includes(k))input.value='';compositionInput.value='';kitInfo.replaceChildren();kitDetail.open=false;applyMode('custom');});
 void loadKits().then(rows=>{if(!root.contains(outer))return;
 kitRows=sortProposalKits(rows);
 const report=auditCatalogKits(kitRows),summary=report.counts,coverage=report.layouts,empty=el('option','Escolher kit…');empty.value='';kitSelect.replaceChildren(empty);
 for(let i=0;i<kitRows.length;i++){const row=kitRows[i],audit=report.items[i],inv=String(row.payload?.inversor||'Inversor a identificar').slice(0,56);
 const opt=el('option',proposalKitLabel(row));opt.value=row.id;opt.title='Kit '+(row.wwCode||wwReference(row.id));kitSelect.append(opt);}
 kitSelect.disabled=false;kitStatus.textContent=rows.length+' kits com diagrama · '+(rows.length-coverage.pending)+' com distribuição de strings ou entradas · '+coverage.pending+' com distribuição a definir.';
 if(pilot){
  blank.hidden=true;
  newProposal.disabled=false;
  const eligible=kitRows.filter(row=>row.commercial?.priceCents);
  if(sellerMode){
   auditBox.hidden=true;
   kitStatus.textContent=eligible.length+' kits liberados para emissão de propostas.';
   return;
  }
  auditSummary.textContent='Publicação de propostas ('+eligible.length+' de '+kitRows.length+' kits)';
  auditInfo.textContent='Preço e composição seguem a versão aprovada do catálogo. Os desenhos de strings são preliminares; alertas elétricos aparecem nos detalhes da proposta.';
  const held=el('ul');
  for(const row of kitRows)if(row.commercial?.issue)held.append(el('li',row.id+' · '+row.commercial.issue));
  auditList.replaceChildren(held);
  kitStatus.textContent=eligible.length+' kits com preço liberado para emissão.';
  return;
 }
 auditSummary.textContent='Auditoria técnica dos '+summary.total+' kits cadastrados';
 const exceeded=report.items.filter(item=>item.layoutStatus==='restricted'||item.technical==='micro_constraint_exceeded');
 auditInfo.textContent=coverage.strings+' arranjos preliminares de strings · '+coverage.micro+' diagramas com entradas individuais · '+exceeded.length+' kits com limite excedido no cenário · '+coverage.pending+' com distribuição a definir · '+summary.structureKnown+' com capacidade estrutural identificada.';
 const priority=el('details'),prioritySummary=el('summary','Quais equipamentos e documentos validar primeiro?'),priorityList=el('div',undefined,'ta-audit-priority');
 if(exceeded.length){
  const section=el('details'),list=el('ul');
  for(const item of exceeded)list.append(el('li',item.id+' · '+item.label));
  section.append(el('summary','Kits com limite excedido no cenário ('+exceeded.length+')'),list);
  priorityList.append(section);
 }
 const pending=report.items.filter(item=>item.layoutStatus==='pending');
 if(pending.length){
  const list=el('ul');
  for(const item of pending)list.append(el('li',item.id+' · '+item.inverterFamily+'. '+item.requirements[0]));
  priorityList.append(el('strong','Kits com distribuição a definir'),list);
 }
 const pendingStructures=report.items.filter(item=>item.structure==='unknown');
 if(pendingStructures.length){
  const section=el('details'),list=el('ul');
  for(const item of pendingStructures)list.append(el('li',item.id));
  section.append(el('summary','Capacidade estrutural a confirmar ('+pendingStructures.length+')'),
   el('p','Conferir a quantidade de conjuntos e quantos módulos cabem em cada conjunto na composição do fornecedor.'),list);
  priorityList.append(section);
 }
 priorityList.append(el('strong','Famílias de módulos'));
 const mList=el('ol');for(const item of report.moduleFamilies)mList.append(el('li',item.name+' — '+item.quantity+' '+(item.quantity===1?'kit':'kits')));priorityList.append(mList,el('strong','Inversores mais frequentes'));
 const iList=el('ol');for(const item of report.inverterFamilies.slice(0,12))iList.append(el('li',item.name+' — '+item.quantity+' '+(item.quantity===1?'kit':'kits')));priorityList.append(iList);
 priority.append(prioritySummary,priorityList);auditList.replaceChildren(priority);
 const table=el('table'),head=el('tr');for(const txt of ['Kit','Família de módulo','Inversor','Situação','Estruturas'])head.append(el('th',txt));const thead=el('thead');thead.append(head);table.append(thead);
 const tbody=el('tbody');for(const item of report.items){const tr=el('tr');for(const txt of [item.id,item.moduleFamily,item.inverterFamily,item.label,item.structure==='sufficient'?'Capacidade identificada':item.structure==='deficit'?'Insuficiente':'Pendente'])tr.append(el('td',txt));tbody.append(tr);}
 table.append(tbody);auditList.append(table);
 }).catch(()=>{kitStatus.textContent='Consulta indisponível. Nenhum dado importado.';});
 compositionInput.addEventListener('input',()=>{customer.replaceChildren();status.textContent='';});edit.addEventListener('click',()=>show('edit'));view.addEventListener('click',chooseProposal);tech.addEventListener('click',()=>preview(true));action.addEventListener('click',chooseProposal);form.addEventListener('input',()=>{status.textContent='';customer.replaceChildren();});if(authenticatedCatalog||demo){for(const [key,input] of Object.entries(fields))if(!['year','pr','state','source'].includes(key)&&!(pilot&&key==='municipality'))input.value='';if(!pilot){fields.source.value=DEMO_SOURCE;inputs.forEach((input,i)=>{input.value=String(DEMO_HSP[i]);});}applyMode('catalog');if(pilot){edit.hidden=view.hidden=tech.hidden=true;const intro=section('Sua próxima proposta','Escolha Nova proposta para selecionar o kit, o cliente e a cidade.');intro.className+=' ta-start-card';customer.replaceChildren(intro);show('start');}}else{applyMode('custom');preview();}
}
