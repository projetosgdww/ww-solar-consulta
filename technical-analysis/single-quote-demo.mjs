import {prepareQuote} from './quote-core.mjs';
import {CEARA_MUNICIPALITIES,findCearaMunicipality} from './ceara-municipios.mjs';
import {shareRequest,reportUrl} from './share-client.mjs';
import {renderEquipmentFacts,technicalPanel,securityPanel,structurePanel} from './customer-technical.mjs';
import {reviewImportedKit,syntheticKits} from './catalog-import.mjs';
import {auditCatalogKits} from './kit-readiness.mjs';
import {buildGenerationInsights} from './generation-insights.mjs';
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const el=(t,v,c)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=String(v);if(c)n.className=c;return n;};
const fmt=(v,d=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const svg=(t,a={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v] of Object.entries(a))e.setAttribute(k,String(v));return e;};
function label(s,x,y,v,a={}){const n=svg('text',{x,y,fill:'#536962','font-size':11,...a});n.textContent=v;s.append(n);}
function section(t,sub){const n=el('section',undefined,'ta-card');n.append(el('h3',t));if(sub)n.append(el('p',sub));return n;}
function detail(t,...nodes){const d=el('details',undefined,'ta-customer-details');d.append(el('summary',t),...nodes);return d;}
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
function globalLossChart(pr){const s=svg('svg',{viewBox:'0 0 220 190',role:'img','aria-label':'Desempenho e perdas globais'}),circ=2*Math.PI*60;for(const [v,color,offset] of [[1,'#e3e9e3',0],[pr,'#26463e',0],[1-pr,'#FA4100',pr*circ]])if(v>0){const e=svg('circle',{cx:110,cy:90,r:60,fill:'none',stroke:color,'stroke-width':22,'stroke-dasharray':v*circ+' '+(circ-v*circ),'stroke-dashoffset':-offset,transform:'rotate(-90 110 90)'});s.append(e);}label(s,110,86,fmt(pr*100,1)+'%',{'text-anchor':'middle','font-size':25,'font-weight':800,fill:'#172123'});label(s,110,105,'desempenho',{'text-anchor':'middle'});return s;}
function equipmentIcon(kind){const s=svg('svg',{viewBox:'0 0 160 105',role:'img','aria-label':'Ilustração genérica: '+kind});const rect=(x,y,w,h,fill,rx=3)=>s.append(svg('rect',{x,y,width:w,height:h,fill,rx,stroke:'#65776e','stroke-width':1}));const line=(x1,y1,x2,y2)=>s.append(svg('line',{x1,y1,x2,y2,stroke:'#a5b7ac','stroke-width':1}));if(kind==='Módulo'){rect(52,5,56,94,'#172123');for(let i=1;i<5;i++)line(52+i*11.2,5,52+i*11.2,99);for(let i=1;i<8;i++)line(52,5+i*11.75,108,5+i*11.75);}else if(kind==='Estrutura'){s.append(svg('polygon',{points:'20,45 130,19 139,29 29,55',fill:'#172123',stroke:'#FA4100','stroke-width':2}),svg('path',{d:'M45 51V94M115 35V94M30 95H137M45 80L115 56',stroke:'#65776e','stroke-width':5,fill:'none'}));}else{rect(35,12,90,77,kind==='Inversor'?'#fff':'#172123',7);rect(46,22,68,17,'#172123');s.append(svg('circle',{cx:55,cy:30,r:3,fill:'#81F002'}));for(let i=0;i<4;i++)rect(46+i*20,89,8,9,i%2?'#FA4100':'#65776e');}return s;}

export function renderCustomer(root,s,synthetic=false,engineering=null,structureAnalysis=null){
 const wrap=el('div',undefined,'ta-demo ta-customer'),p=s.project,g=s.generation,q=s.quote;
 const hero=el('header',undefined,'ta-hero');hero.append(el('small','WW SOLAR · PROPOSTA DEMONSTRATIVA'),el('h2',p.title),el('p',p.municipality+' · '+p.state+' | Estudo preliminar'));hero.id='ta-summary';wrap.append(hero,reportNav([['ta-summary','Visão geral'],['ta-energy','Geração'],['ta-equipment','Equipamentos'],['ta-electrical','Dimensionamento'],['ta-structure','Estruturas'],['ta-security','Segurança'],['ta-technical','Detalhes'],['ta-conclusion','Conclusão']]));
 const metrics=el('div',undefined,'ta-metrics');const module=q.equipment.find(e=>e.kind==='Módulo');const weighted=g.months.reduce((a,m)=>a+m.hsp*m.days,0)/g.months.reduce((a,m)=>a+m.days,0);metrics.append(metric('Potência instalada',fmt(p.dcKwp,2),'kWp'),metric('Potência dos inversores',fmt(p.acKw,2),'kW CA'),metric('Quantidade de módulos',fmt(module.quantity),'unidades'),metric('Relação CC/CA',fmt(p.dcKwp/p.acKw*100,1)+'%',''),metric('Fator de desempenho',fmt(g.pr*100,1)+'%','PR estimado'),metric('Geração média mensal',fmt(g.averageMonthlyKwh),'kWh/mês'),metric('Geração anual',fmt(g.annualKwh),'kWh/ano'),metric('Irradiação média',fmt(weighted,3),'kWh/m²/dia'));wrap.append(metrics);const price=el('section',undefined,'ta-investment');price.append(el('small','INVESTIMENTO EM EQUIPAMENTOS'),el('strong',q.priceStatus==='on_request'?'Valor sob consulta':money(q.salePriceCents)),el('p',q.priceStatus==='on_request'?'Prévia técnica sem preço fechado. A proposta comercial deverá ter seu valor confirmado antes de ser apresentada como oferta.':'Orçamento único · valor de homologação · instalação e frete conforme condições específicas.'));wrap.append(price);
 const energy=section('Quanto o sistema pode gerar?','A produção varia durante o ano. Barras: energia em kWh. Linha laranja: irradiação média diária.');const info=el('p',undefined,'ta-detail');const select=i=>{const m=g.months[i];info.textContent=months[i]+' · '+m.days+' dias · '+fmt(m.kwh,1)+' kWh · '+fmt(m.hsp,3)+' HSP';};energy.append(chart(g.months.map((m,i)=>({label:months[i],value:m.kwh,hsp:m.hsp})),{dual:true,onSelect:select,name:'Geração e irradiação mensal'}),info);select(0);energy.id='ta-energy';const losses=section('Desempenho e perdas globais','A parcela total de perdas é estimada pelo PR. A divisão por componentes exige dados técnicos específicos.');losses.append(globalLossChart(g.pr),el('p',fmt((1-g.pr)*100,1)+'% de perdas estimadas'));const energyGrid=el('div',undefined,'ta-energy-layout');energyGrid.append(energy,losses);wrap.append(energyGrid);
 const equipments=section('O que está incluído','Equipamentos e quantidades deste orçamento.');const grid=el('div',undefined,'ta-equipment-grid');q.equipment.forEach(e=>{const c=el('div',undefined,'ta-option');const pic=el('div',undefined,'ta-illustration');pic.append(equipmentIcon(e.kind));c.append(el('small',e.kind),pic,el('strong',e.manufacturer+' · '+e.model),el('span',e.quantity+' un.'),renderEquipmentFacts(e,s,synthetic));grid.append(c);});equipments.id='ta-equipment';equipments.append(grid);if(q.composition?.length){const list=el('ul',undefined,'ta-composition-list');q.composition.forEach(x=>list.append(el('li',x)));equipments.append(detail('Ver composição completa do kit',list));}wrap.append(equipments);
 const technical=section('Detalhes da análise','Abra apenas as informações que desejar consultar.');
 const insights=buildGenerationInsights(g),chartGrid=el('div',undefined,'ta-two ta-generation-explained');
 const addHighlights=(target,items)=>{
  const n=el('div',undefined,'ta-generation-highlights');
  for(const [title,value] of items){const item=el('div');item.append(el('small',title),el('strong',value));n.append(item);}
  target.append(n);
 };
 const makeTable=(summary,headers,lines)=>{
  const container=el('details',undefined,'ta-generation-table');
  const caption=el('summary',summary),scroll=el('div',undefined,'ta-scroll'),table=el('table');
  const hrow=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';hrow.append(th);}
  const thead=el('thead');thead.append(hrow);table.append(thead);
  const tbody=el('tbody');for(const cells of lines){const tr=el('tr');for(const v of cells)tr.append(el('td',String(v)));tbody.append(tr);}table.append(tbody);
  scroll.append(table);container.append(caption,scroll);return container;
 };
 const accCard=section('Geração acumulada no ano','Cada ponto soma a produção desde janeiro até aquele mês. A curva não indica a geração individual de cada mês.');
 addHighlights(accCard,[['Total de janeiro a dezembro',fmt(insights.annualKwh,0)+' kWh'],['Maior geração mensal',months[insights.peakMonth.month-1]+' · '+fmt(insights.peakMonth.kwh,1)+' kWh']]);
 const accSelection=el('p',undefined,'ta-generation-selection');accSelection.setAttribute('role','status');accSelection.setAttribute('aria-live','polite');
 const accSelect=i=>{const m=insights.months[i];accSelection.textContent=months[i]+': '+fmt(m.kwh,1)+' kWh produzidos no mês; '+fmt(m.cumulativeKwh,1)+' kWh acumulados desde janeiro ('+fmt(m.cumulativeKwh/1000,3)+' MWh).';};
 const acc=chart(insights.months.map((m,i)=>({label:months[i],value:m.cumulativeKwh/1000})),{line:true,unit:'MWh',name:'Energia acumulada de janeiro a cada mês, em MWh',onSelect:accSelect});
 accCard.append(acc,accSelection,makeTable('Ver tabela mês a mês: geração individual e acumulada',
  ['Mês','Geração do mês (kWh)','Acumulado desde janeiro (kWh)','Participação no ano'],
  insights.months.map((m,i)=>[months[i],fmt(m.kwh,1),fmt(m.cumulativeKwh,1),fmt(m.percentageOfYear,1)+'%'])));
 accCard.append(el('p','Cálculo mensal: potência CC × HSP diária × dias reais do mês × PR. Fonte da irradiação: '+g.source,'ta-generation-method'));
 accSelect(11);
 const longCard=section('Geração anual projetada por 30 anos','Cada ponto representa somente a geração daquele ano; não é a soma dos anos anteriores.');
 addHighlights(longCard,[['Geração ilustrativa — ano 1',fmt(insights.firstYear.kwh/1000,2)+' MWh'],['Total estimado nos 30 anos',fmt(insights.total30Kwh/1000,1)+' MWh']]);
 const yearSelection=el('p',undefined,'ta-generation-selection');yearSelection.setAttribute('role','status');yearSelection.setAttribute('aria-live','polite');
 const yearSelect=i=>{const y=insights.projection[i];yearSelection.textContent='Ano '+y.year+': '+fmt(y.kwh,1)+' kWh naquele ano · retenção de '+fmt(y.fraction*100,1)+'% · acumulado em '+y.year+' anos: '+fmt(y.cumulativeKwh/1000,2)+' MWh.';};
 const long=chart(insights.projection.map(y=>({label:String(y.year),value:y.kwh/1000})),{line:true,unit:'MWh',name:'Geração anual individual ao longo de 30 anos, cenário hipotético',onSelect:yearSelect});
 longCard.append(long,yearSelection,makeTable('Ver tabela dos 30 anos: geração anual, retenção e total acumulado',
  ['Ano','Retenção ilustrativa','Geração no ano (kWh)','Acumulado até o ano (MWh)'],
  insights.projection.map(y=>[String(y.year),fmt(y.fraction*100,1)+'%',fmt(y.kwh,1),fmt(y.cumulativeKwh/1000,2)])));
 longCard.append(el('p','Hipótese aplicada: 99% de retenção no primeiro ano, reduzindo 0,4 ponto percentual por ano após isso. Ano 30: '+fmt(insights.lastYear.fraction*100,1)+'% de retenção. Não é garantia do fabricante nem previsão validada de degradação.','ta-generation-method'));
 yearSelect(0);
 chartGrid.append(accCard,longCard);wrap.append(chartGrid);
 if(/sint[eé]tic|exemplo|demonstra/i.test(g.source))chartGrid.after(el('p','Atenção: os dois gráficos usam irradiação sintética de homologação. Os valores apresentados são demonstrativos e não devem ser divulgados como previsão de geração validada para '+p.municipality+'.','ta-generation-alert'));
 technical.id='ta-technical';technical.append(detail('Irradiação e perdas',el('p','Fonte: '+g.source),el('p','PR: '+fmt(g.pr*100,1)+'% · perdas globais estimadas: '+fmt((1-g.pr)*100,1)+'%.')),detail('Premissas de cálculo',el('p','Estimativa baseada em potência CC, irradiação diária, dias do mês e PR. Não representa garantia de geração.')));wrap.append(technicalPanel(s,synthetic,engineering||s.technical||null),structurePanel(s,structureAnalysis),securityPanel(),technical);
 const conclusion=section('Conclusão e condições da proposta',s.disclaimer);conclusion.id='ta-conclusion';conclusion.append(el('p','Este ambiente apresenta dados fictícios. Não há envio ao cliente, validade comercial ou contratação ativa.'));wrap.append(conclusion);root.replaceChildren(wrap);
}
export function mountSingleQuoteDemo(root,{loadKits=async()=>syntheticKits,authenticatedCatalog=false,getAccessToken=null}={}){
 if(root.querySelector('.ta-single-root'))return;
 const outer=el('div',undefined,'ta-single-root ta-demo');const toolbar=el('div',undefined,'ta-filter'),edit=el('button','Definir informações'),view=el('button','Prévia do cliente');edit.type=view.type='button';toolbar.append(edit,view);outer.append(toolbar);
 const panel=el('section',undefined,'ta-card'),customer=el('div');outer.append(panel,customer);root.replaceChildren(outer);
 panel.append(el('h3','Criar orçamento detalhado'),el('p',authenticatedCatalog?'Homologação administrativa. Emissão temporária somente com acesso autorizado e dados fictícios.':'Use somente informações fictícias nesta homologação. Não há persistência. Margem interna padrão: 25%.'));
 const origin=el('div',undefined,'ta-origin');origin.append(el('h4','Como deseja preparar este kit?'));const modes=el('div',undefined,'ta-two'),catalogMode=el('button',undefined,'ta-origin-option'),customMode=el('button',undefined,'ta-origin-option');catalogMode.type=customMode.type='button';catalogMode.append(el('strong','Kit cadastrado'),el('span','Aproveitar a composição e o preço de venda do catálogo.'));customMode.append(el('strong','Kit personalizado'),el('span','Montar do zero ou adaptar uma cópia de um kit existente.'));modes.append(catalogMode,customMode);origin.append(modes);panel.append(origin);
 let quoteMode='custom',selectedReview=null;
 const kitPanel=el('div',undefined,'ta-card ta-kit-import'),kitLabel=el('label','Selecionar kit cadastrado'),kitSelect=el('select'),kitStatus=el('p','Carregando kits…','ta-status'),kitDetail=el('details');kitDetail.append(el('summary','Composição original e referências técnicas'));const kitInfo=el('div');kitDetail.append(kitInfo);kitSelect.setAttribute('aria-label','Kit cadastrado');kitSelect.disabled=true;kitLabel.append(kitSelect);kitPanel.append(kitLabel,kitStatus,kitDetail);
 const auditBox=el('details',undefined,'ta-audit-box'),auditSummary=el('summary','Auditoria técnica de todos os kits — carregando…'),auditInfo=el('p'),auditList=el('div',undefined,'ta-scroll');
 auditBox.append(auditSummary,auditInfo,auditList);kitPanel.append(auditBox);
 if(authenticatedCatalog&&getAccessToken){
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
 field('title','Título','Kit fotovoltaico de solo — exemplo');
 const originalMunicipality=field('municipality','Município',''),municipalityField=el('select');
 municipalityField.required=true;municipalityField.setAttribute('aria-label','Município do Ceará');
 const placeholder=el('option','Selecione um município do Ceará');placeholder.value='';placeholder.disabled=true;
 municipalityField.append(placeholder);
 for(const {id,name} of CEARA_MUNICIPALITIES){const option=el('option',name);option.value=name;option.dataset.ibge=id;municipalityField.append(option);}
 municipalityField.value=authenticatedCatalog?'':'Canindé';originalMunicipality.replaceWith(municipalityField);fields.municipality=municipalityField;municipalityField.parentElement.classList.add('ta-municipality-field');
 const uf=field('state','UF','CE');uf.readOnly=true;uf.maxLength=2;uf.title='Estado fixo: Ceará';uf.parentElement.classList.add('ta-uf-field');
 n('year','Ano de referência',2027,1900,2200,1);
 n('moduleCount','Quantidade de módulos',20,1,100000,1);n('moduleWp','Potência por módulo (W)',500,1,2000,1);field('moduleManufacturer','Fabricante do módulo','Fabricante exemplo');field('moduleModel','Modelo do módulo','M500');
 const modelInfo=el('small',undefined,'ta-model-provenance');modelInfo.setAttribute('aria-live','polite');fields.moduleModel.parentElement.append(modelInfo);
 n('inverterCount','Quantidade de inversores',1,1,1000,1);n('inverterKw','Potência CA unitária (kW)',8,.01,100000,.01);field('inverterManufacturer','Fabricante do inversor','Fabricante exemplo');field('inverterModel','Modelo do inversor','I8');
 field('structureManufacturer','Fabricante da estrutura','Fabricante exemplo');field('structureModel','Modelo da estrutura','Solo');n('structureCount','Quantidade de estruturas',3,1,100000,1);n('protectionCount','Quantidade de proteções CC',1,0,100000,1);field('protectionManufacturer','Fabricante da proteção','Fabricante exemplo');field('protectionModel','Modelo da proteção','P1');
 const cost=n('costReais','Custo do kit personalizado (R$)',10000,.01,10000000,.01);const priceInfo=el('p',undefined,'ta-price-info');panel.append(priceInfo);n('pr','PR (%)',77,1,100,.1);field('source','Fonte da irradiação','Série sintética de homologação');
 const DEMO_HSP=[5,5.2,5.1,4.8,4.9,5,5.3,5.9,6.1,6,5.8,5.2];
 const DEMO_SOURCE='Série sintética de homologação (exemplo; NÃO representa irradiância real do município)';
 const hs=el('details',undefined,'ta-monthly');hs.append(el('summary','Irradiação média diária dos 12 meses (HSP)'));const hgrid=el('div',undefined,'ta-month-grid');const inputs=[5,5.2,5.1,4.8,4.9,5,5.3,5.9,6.1,6,5.8,5.2].map((v,i)=>{const l=el('label',months[i]),a=el('input');a.type='number';a.min='0';a.max='24';a.step='.001';a.value=String(v);a.required=true;l.append(a);hgrid.append(l);return a;});hs.append(hgrid);
 // The public draft is organized by the origin of its data, not by raw database column order.
 const group=(title,subtitle,keys,extra=null)=>{
  const set=el('fieldset',undefined,'ta-form-group'),legend=el('legend',title),caption=el('p',subtitle,'ta-form-hint'),grid=el('div',undefined,'ta-field-grid');
  for(const key of keys){const input=fields[key];if(!input)throw Error('Campo desconhecido: '+key);const label=input.parentElement;label.dataset.field=key;if(['title','moduleModel','inverterModel','structureModel','source'].includes(key))label.classList.add('ta-field-wide');grid.append(label);}
  if(extra)grid.append(extra);set.append(legend,caption,grid);form.append(set);
 };
 group('1. Local do estudo e proposta','Confirme o município: os dados reais de geração dependem da localização.',['title','municipality','state','year']);
 group('2. Módulos fotovoltaicos','Informações recuperadas do cadastro; códigos candidatos precisam ser validados pelo datasheet.',['moduleCount','moduleWp','moduleManufacturer','moduleModel']);
 group('3. Inversor ou microinversor','A potência e a descrição vêm da composição. Microinversores usam análise própria de MLPE.',['inverterCount','inverterKw','inverterManufacturer','inverterModel']);
 group('4. Estrutura e fixação','Quantidade e capacidade são extraídas da lista. Se não houver fabricante, a informação permanece pendente.',['structureCount','structureManufacturer','structureModel']);
 group('5. Proteções CC','Quando não houver string box cadastrada, não é necessário informar fabricante nem modelo.',['protectionCount','protectionManufacturer','protectionModel']);
 group('6. Geração e condições comerciais','PR e HSP são premissas de homologação até associarmos fontes meteorológicas validadas.',['pr','source','costReais'],hs);
 fields.structureCount.required=false;fields.structureCount.min='0';
 fields.structureManufacturer.required=false;fields.structureModel.required=false;
 const status=el('p',undefined,'ta-status');status.setAttribute('role','status');const action=el('button','Visualizar orçamento', 'button');action.type='button';panel.append(status,action);
 function show(which){panel.hidden=which==='view';customer.hidden=which!=='view';sharePanel.hidden=which!=='view'||!getAccessToken;edit.setAttribute('aria-pressed',String(which==='edit'));view.setAttribute('aria-pressed',String(which==='view'));}
 const sharePanel=el('section',undefined,'ta-card ta-share-panel');sharePanel.hidden=true;outer.append(sharePanel);
 const protectedKeys=['moduleCount','moduleWp','moduleManufacturer','inverterCount','structureCount','protectionCount'];
 function applyMode(mode){
  quoteMode=mode;catalogMode.setAttribute('aria-pressed',String(mode==='catalog'));customMode.setAttribute('aria-pressed',String(mode==='custom'));
  cost.disabled=mode==='catalog';cost.parentElement.hidden=mode==='catalog';
  for(const k of protectedKeys)fields[k].readOnly=mode==='catalog'&&!!selectedReview&&String(selectedReview.suggestions[k]??'')!=='';
  compositionInput.readOnly=mode==='catalog';
  priceInfo.textContent=mode==='catalog'?(selectedReview?.quoteOnly?'Kit marcado como somente cotação · prévia técnica disponível com valor sob consulta.':selectedReview?.priceCents?'Preço cadastrado: '+money(selectedReview.priceCents)+' · sem reaplicar margem.':'Escolha um kit com preço de venda disponível, ou use o modo personalizado.'):'Kit personalizado · custo informado + cálculo da margem de 25%.';
  customer.replaceChildren();show('edit');
 }
 catalogMode.addEventListener('click',()=>applyMode('catalog'));
 customMode.addEventListener('click',()=>applyMode('custom'));
 function readDraft(){if(!findCearaMunicipality(fields.municipality.value)||fields.state.value!=='CE')throw Error('Selecione um município válido do Ceará.');if(quoteMode==='catalog'&&!selectedReview?.priceCents&&!selectedReview?.quoteOnly)throw Error('Selecione um kit com preço válido, ou personalize a cotação.');const hasProtection=Number(fields.protectionCount.value)>0;
 fields.protectionManufacturer.required=false;fields.protectionModel.required=false;
 fields.structureManufacturer.required=false;fields.structureModel.required=false;
 if(!form.checkValidity()){const first=form.querySelector(':invalid');if(first&&typeof first.scrollIntoView==='function')first.scrollIntoView({block:'center'});form.reportValidity();throw Error('Confira os campos obrigatórios, especialmente o município do estudo.');}const d={};for(const [k,i] of Object.entries(fields))d[k]=i.type==='number'?Number(i.value):i.value;d.costCents=Math.round(d.costReais*100);d.quoteMode=quoteMode;
 // Unidentified suppliers are labeled as pending, never fabricated.
 d.structureCount=fields.structureCount.value.trim()?Number(fields.structureCount.value):0;
 d.structureManufacturer=d.structureManufacturer.trim()||'Fabricante não identificado';
 d.structureModel=d.structureModel.trim()||'Modelo de fixação não identificado';
 if(hasProtection){d.protectionManufacturer=d.protectionManufacturer.trim()||'Fabricante a confirmar';d.protectionModel=d.protectionModel.trim()||'Modelo a confirmar';}d.municipalityIbgeId=findCearaMunicipality(d.municipality).id;if(quoteMode==='catalog'){d.catalogPriceCents=selectedReview.priceCents;d.catalogQuoteOnly=selectedReview.quoteOnly;d.sourceKitId=selectedReview.sourceKitId;for(const k of protectedKeys){const v=selectedReview.suggestions[k];if(v!==''&&v!==null&&v!==undefined&&String(d[k])!==String(v))throw Error('Composição alterada: use kit personalizado.');}}d.pr/=100;d.monthlyHsp=inputs.map(i=>Number(i.value));d.reviewedComposition=compositionInput.value.split('\n').map(x=>x.trim()).filter(Boolean);return d;}
 function preview(){try{renderCustomer(customer,prepareQuote(readDraft()),!authenticatedCatalog,quoteMode==='catalog'?selectedReview?.engineering:null,quoteMode==='catalog'?selectedReview?.structureAnalysis:null);status.textContent='Prévia atualizada.';show('view');}catch(e){customer.replaceChildren();status.textContent=e.message;show('edit');}}
 let issued=null;
 if(typeof getAccessToken==='function'){
  const heading=el('h3','Compartilhamento temporário'),note=el('p','Homologação: não utilize dados pessoais, custos reais ou orçamentos de clientes. Link disponível por 24 horas, com revogação antecipada.');
  const confirmLabel=el('label',' Confirmo que os dados são fictícios'),confirm=el('input');confirm.type='checkbox';confirmLabel.prepend(confirm);
  const generate=el('button','Gerar link de 24 horas','button'),revoke=el('button','Revogar link','button'),copy=el('button','Copiar link','button'),output=el('input'),message=el('p',undefined,'ta-status'),open=el('a','Abrir relatório de teste');
  generate.type=revoke.type=copy.type='button';output.readOnly=true;output.setAttribute('aria-label','Link temporário');output.hidden=true;copy.hidden=revoke.hidden=open.hidden=true;message.setAttribute('role','status');generate.disabled=true;
  confirm.addEventListener('change',()=>{generate.disabled=!confirm.checked||!!issued;});
  const setBusy=b=>{generate.disabled=b||!confirm.checked||!!issued;revoke.disabled=b;copy.disabled=b;};
  generate.addEventListener('click',async()=>{if(!confirm.checked||issued)return;setBusy(true);try{const draft=readDraft();prepareQuote(draft);const r=await shareRequest(getAccessToken,{action:'create',draft:{...draft,demoConfirmed:true}});issued=r;output.value=reportUrl(location.origin,r.token);open.href=output.value;open.target='_blank';open.rel='noopener noreferrer';output.hidden=copy.hidden=revoke.hidden=open.hidden=false;message.textContent='Validade até '+new Date(r.expiresAt).toLocaleString('pt-BR')+'.';}catch(e){message.textContent=e.message;}finally{setBusy(false);}});
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output.value);message.textContent='Link copiado.';}catch{output.focus();output.select();message.textContent='Selecione e copie o endereço.';}});
  revoke.addEventListener('click',async()=>{if(!issued)return;setBusy(true);try{await shareRequest(getAccessToken,{action:'revoke',reportId:issued.reportId});issued=null;output.value='';output.hidden=copy.hidden=revoke.hidden=open.hidden=true;open.removeAttribute('href');message.textContent='Link revogado.';}catch(e){message.textContent=e.message;}finally{setBusy(false);}});
  sharePanel.append(heading,note,confirmLabel,generate,output,copy,open,revoke,message);
 }
 let kitRows=[];
 function renderKit(){try{const row=kitRows.find(r=>r.id===kitSelect.value);if(!row){selectedReview=null;applyMode(quoteMode);return;}const review=reviewImportedKit(row);selectedReview=review;compositionInput.value=review.lines.join('\n');
 modelInfo.replaceChildren(el('span',review.moduleIdentity.confidence==='candidate'?'Modelo candidato — confirmar etiqueta/SKU. ':review.moduleIdentity.confidence==='commercial'?'Referência comercial; código técnico pendente. ':'Identificação importada; validar ficha técnica. '));
 if(review.moduleIdentity.url){const link=el('a','Consultar registro Inmetro');link.href=review.moduleIdentity.url;link.target='_blank';link.rel='noopener noreferrer';modelInfo.append(link);}compositionBox.open=true;for(const [k,v] of Object.entries(review.suggestions)){if(fields[k])fields[k].value=String(v??'');}customer.replaceChildren();kitInfo.replaceChildren(el('p','Kit: '+review.sourceKitId),el('p','Módulo: '+(review.moduleDescription||'Descrição pendente')),el('p','Inversor: '+(review.inverterDescription||'Descrição pendente')),el('p','Fixação: '+(review.fixation||'Pendente')));const list=el('ul');review.lines.forEach(line=>list.append(el('li',line)));kitInfo.append(list);for(const ref of [review.moduleReference,review.inverterReference])if(ref)kitInfo.append(el('p',ref.sku+' · '+(ref.model||ref.manufacturer)+' · referência preliminar, variante não confirmada'));kitDetail.open=true;
 const readiness=review.readiness;
 kitInfo.append(el('p','Situação técnica: '+readiness.label),el('p','Estruturas: '+(readiness.structure==='sufficient'?'Capacidade nominal identificada':readiness.structure==='deficit'?'Capacidade nominal insuficiente':'Capacidade a confirmar')));
 const checklist=el('details'),ul=el('ul');for(const req of readiness.requirements)ul.append(el('li',req));
 checklist.append(el('summary','Documentos e verificações pendentes ('+readiness.requirements.length+')'),ul);kitInfo.append(checklist);
 kitStatus.textContent=readiness.label+' · '+(readiness.quoteOnly?'valor sob consulta':'verificar preço comercial')+'. Consulte a Base Técnica WW e valide modelos e documentos antes dos cálculos.';
 applyMode(quoteMode);}catch(e){kitStatus.textContent=e.message;customer.replaceChildren();}}
 kitSelect.addEventListener('change',renderKit);const blank=el('button','Novo kit em branco','button');blank.type='button';kitPanel.append(blank);blank.addEventListener('click',()=>{selectedReview=null;kitSelect.value='';modelInfo.replaceChildren();for(const [k,input] of Object.entries(fields))if(!['municipality','state','year','pr','source'].includes(k))input.value='';compositionInput.value='';kitInfo.replaceChildren();kitDetail.open=false;applyMode('custom');});
 void loadKits().then(rows=>{if(!root.contains(outer))return;kitRows=rows;
 const report=auditCatalogKits(rows),summary=report.counts,empty=el('option','Escolher kit…');empty.value='';kitSelect.replaceChildren(empty);
 for(let i=0;i<rows.length;i++){const row=rows[i],audit=report.items[i],inv=String(row.payload?.inversor||'Inversor a identificar').slice(0,56);
 const opt=el('option',row.title+' · '+inv+' · '+audit.label+' · '+row.id);opt.value=row.id;opt.title='Kit '+row.id;kitSelect.append(opt);}
 kitSelect.disabled=false;kitStatus.textContent=rows.length+' kits disponíveis · '+summary.preliminary+' com pré-dimensionamento documental · '+(summary.missing_documents+summary.mlpe)+' aguardando vínculo e validação técnica.';
 auditSummary.textContent='Auditoria técnica dos '+summary.total+' kits cadastrados';
 auditInfo.textContent=summary.preliminary+' pré-dimensionamentos preliminares · '+summary.missing_documents+' sem associação técnica aprovada para inversores convencionais · '+summary.mlpe+' MLPE · '+summary.invalid+' cadastros inconsistentes · '+summary.structureKnown+' com capacidade estrutural identificada · '+summary.quoteOnly+' com valor sob consulta. Atualizado a cada login.';
 const priority=el('details'),prioritySummary=el('summary','Quais equipamentos e documentos validar primeiro?'),priorityList=el('div',undefined,'ta-audit-priority');
 const intro=el('p','Priorize as famílias com mais kits. Para cada módulo, confirmar o código completo e dados STC/térmicos; para cada inversor, confirmar a variante e limites individuais de entradas/MPPT.');
 priorityList.append(intro,el('strong','Famílias de módulos'));
 const mList=el('ol');for(const item of report.moduleFamilies)mList.append(el('li',item.name+' — '+item.quantity+' '+(item.quantity===1?'kit':'kits')));priorityList.append(mList,el('strong','Inversores mais frequentes'));
 const iList=el('ol');for(const item of report.inverterFamilies.slice(0,12))iList.append(el('li',item.name+' — '+item.quantity+' '+(item.quantity===1?'kit':'kits')));priorityList.append(iList);
 priority.append(prioritySummary,priorityList);auditList.replaceChildren(priority);
 const table=el('table'),head=el('tr');for(const txt of ['Kit','Família de módulo','Inversor','Situação','Estruturas'])head.append(el('th',txt));const thead=el('thead');thead.append(head);table.append(thead);
 const tbody=el('tbody');for(const item of report.items){const tr=el('tr');for(const txt of [item.id,item.moduleFamily,item.inverterFamily,item.label,item.structure==='sufficient'?'Capacidade identificada':item.structure==='deficit'?'Insuficiente':'Pendente'])tr.append(el('td',txt));tbody.append(tr);}
 table.append(tbody);auditList.append(table);
 }).catch(()=>{kitStatus.textContent='Consulta indisponível. Nenhum dado importado.';});
 compositionInput.addEventListener('input',()=>{customer.replaceChildren();status.textContent='Composição alterada. Gere uma nova prévia.';});edit.addEventListener('click',()=>show('edit'));view.addEventListener('click',preview);action.addEventListener('click',preview);form.addEventListener('input',()=>{status.textContent='Dados alterados. Gere uma nova prévia.';customer.replaceChildren();});if(authenticatedCatalog){for(const [key,input] of Object.entries(fields))if(!['year','pr','state','source'].includes(key))input.value='';fields.source.value=DEMO_SOURCE;inputs.forEach((input,i)=>{input.value=String(DEMO_HSP[i]);});applyMode('catalog');}else{applyMode('custom');preview();}
}
