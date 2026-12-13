import test from 'node:test';import assert from 'node:assert/strict';import {demoSpec,evaluateDemo,equipmentFacts} from '../technical-analysis/customer-technical.mjs';
const m={kind:'Módulo',manufacturer:'Fabricante exemplo',model:'M500',quantity:20},i={kind:'Inversor',manufacturer:'Fabricante exemplo',model:'I8',quantity:1};
const s={project:{dcKwp:10,acKw:8},quote:{equipment:[m,i]}};
test('demo electrical data only for exact synthetic equipment and quantity',()=>{const f=demoSpec(s,true);assert.equal(evaluateDemo(f).totalModules,20);assert.equal(demoSpec(s,false),null);assert.equal(demoSpec({...s,project:{dcKwp:11,acKw:8}},true),null);assert.equal(demoSpec({...s,quote:{equipment:[{...m,model:'Other'},i]}},true),null);});
test('equipment without an associated document does not inherit synthetic limits',()=>{
 const facts=Object.fromEntries(equipmentFacts(m,s,false));
 assert.equal(facts['Dados elétricos'],'Confirmar ficha da variante');
 assert.equal(facts['Voc / Vmp (STC)'],undefined);
 assert.equal(facts['Potência unitária'],'500 W');
});

test('equipment cards use the same known data as structural and electrical sizing',()=>{
 const module={...m,manufacturer:'SOLAR N PLUS',model:'SP-N16B/132HG620W',quantity:127};
 const inverter={...i,manufacturer:'Solplanet',model:'ASW60K-LT-G3'};
 const structure={kind:'Estrutura',manufacturer:'PRATYC',model:'Estrutura de solo PRATYC para 8 módulos; confirmar variante',quantity:16};
 const protection={kind:'Proteção CC',manufacturer:'Clamper',model:'string box Clamper 6E/6S DC 1040 V (informada como pronta entrega)',quantity:2};
 const snapshot={project:{dcKwp:78.74,acKw:60},quote:{equipment:[module,inverter,structure,protection]},
  technical:{module:{voc:49.08,vmp:40.74,imp:15.22,isc:16.08},inverter:{maxDcV:1100,mpptMaxImp:[40,32,32,40,32]}},
  structureAnalysis:{capacityPerSet:8,totalCapacity:128,manual:{}}};
 assert.equal(Object.fromEntries(equipmentFacts(module,snapshot,false))['Voc / Vmp (STC)'],'49,08 / 40,74 V');
 assert.equal(Object.fromEntries(equipmentFacts(inverter,snapshot,false))['MPPTs'],'5');
 assert.equal(Object.fromEntries(equipmentFacts(structure,snapshot,false))['Capacidade nominal total'],'128 módulos');
 assert.equal(Object.fromEntries(equipmentFacts(protection,snapshot,false))['Ficha de referência'],'P36 · cód. 023446');
 const generic={...protection,manufacturer:'Embrastec',model:'string box Embrastec 3E/3S'};
 const facts=Object.fromEntries(equipmentFacts(generic,snapshot,false));
 assert.equal(facts['Ficha de referência'],'S1.10.4.03.03-02.03');
 assert.equal(facts['Corrente da referência'],undefined);
 assert.equal(facts['Limites da referência'],'1.040 Vcc · 32 A por entrada');
 assert.equal(facts['Limites da caixa do kit'],'Confirmar código na etiqueta');
 const single=Object.fromEntries(equipmentFacts({...generic,model:'string box Embrastec 1E/1S'},snapshot,false));
 assert.equal(single['Limites da referência'],'1.040 Vcc · 40 A por entrada');
});

import {technicalPanel,securityPanel} from '../technical-analysis/customer-technical.mjs';
import {renderProposal,activateReportNav,availabilityMessage} from '../technical-analysis/single-quote-demo.mjs';
import {prepareProposal,prepareQuote} from '../technical-analysis/quote-core.mjs';

test('the report draws documented, unresolved and microinverter kits using their own counts',t=>{
 function element(tag){
  return {tag,children:[],attrs:{},append(...nodes){this.children.push(...nodes);},
   setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},replaceChildren(...nodes){this.children=nodes;},get childElementCount(){return this.children.length;}};
 }
 const old=globalThis.document;
 globalThis.document={createElement:element,createElementNS:(_,tag)=>element(tag)};
 t.after(()=>{globalThis.document=old;});
 const descend=(root)=>[root,...root.children.flatMap(descend)];
 for(const [equipment,mark] of [
  [{...i,quantity:3,model:'Modelo a identificar'},'Strings e MPPTs'],
  [{...i,quantity:2,model:'SUN-M225G4-EU-Q0-I'},'Entradas individuais']
 ]){
  const report={project:{dcKwp:3.6,acKw:3},quote:{equipment:[{...m,quantity:6},equipment]}};
  const nodes=descend(technicalPanel(report,false));
  const svg=nodes.find(n=>n.tag==='svg');
  const drawing=descend(svg);
  assert.match(svg.attrs['aria-label'],/6 módulos/);
  assert.ok(drawing.some(n=>n.textContent===mark));
  assert.ok(drawing.some(n=>n.attrs['stroke-dasharray']));
  assert.ok(!drawing.some(n=>n.textContent==='MPPT 1'));
 }
 const demo=descend(technicalPanel(s,true)).find(n=>n.tag==='svg');
 assert.match(demo.attrs['aria-label'],/2 strings.*20 módulos.*2 MPPTs/);
});

test('previously issued summary links still show their original proposal data',t=>{
 const element=tag=>({tag,children:[],append(...nodes){this.children.push(...nodes);},
  replaceChildren(...nodes){this.children=nodes;}});
 const old=globalThis.document;
 globalThis.document={createElement:element};
 t.after(()=>{globalThis.document=old;});
 const root=element('main');
 const visibleText=node=>[node.textContent,...node.children.flatMap(visibleText)].filter(Boolean).join(' ');
 const proposal={project:{customerName:'Érica Exemplo',title:'Kit fotovoltaico',municipality:'Canindé',state:'CE',dcKwp:3.6},
  generation:{averageMonthlyKwh:420},quote:{priceStatus:'fixed',salePriceCents:400000,equipment:[m,i]}};
 renderProposal(root,proposal);
 assert.match(visibleText(root),/Érica Exemplo.*Canindé.*R\$\s*4\.000,00.*3,60 kWp.*420 kWh\/mês.*Equipamentos incluídos/);
 assert.doesNotMatch(visibleText(root),/HSP|Voc|Isc|MPPT|Relação CC\/CA/);
 renderProposal(root,{
  project:{...proposal.project,title:'Kit solar 700 kWh/mês · 5,625 kWp',dcKwp:5.625},
  generation:{averageMonthlyKwh:706},
  quote:{priceStatus:'on_request',salePriceCents:null,equipment:[
   {...m,manufacturer:'DMEGC',quantity:9},{...i,manufacturer:'SAJ'},
   {kind:'Estrutura',manufacturer:'Fabricante não identificado',quantity:3}
  ]}
 });
 const text=visibleText(root);
 assert.match(text,/Sob consulta.*5,63 kWp.*706 kWh\/mês.*DMEGC 9 un\..*SAJ 1 un\..*Conjuntos de fixação 3 un\./);
 assert.doesNotMatch(text,/R\$|700 kWh\/mês|5,625 kWp/);
 assert.equal(text.match(/kWh\/mês/g).length,1);
});

test('full named proposal shows every technical section with one headline generation estimate',t=>{
 const element=tag=>({tag,children:[],attrs:{},style:{},append(...nodes){this.children.push(...nodes);},
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},replaceChildren(...nodes){this.children=nodes;},
  get childElementCount(){return this.children.length;}});
 const old=globalThis.document;
 globalThis.document={createElement:element,createElementNS:(_,tag)=>element(tag)};
 t.after(()=>{globalThis.document=old;});
 const draft={customerName:'Érica Exemplo',title:'Kit solar 1.200 kWh/mês',municipality:'Canindé',state:'CE',
  year:2027,pr:.77,source:'Sintético',monthlyHsp:Array(12).fill(5),costCents:900000,
  moduleCount:20,moduleWp:500,moduleManufacturer:m.manufacturer,moduleModel:m.model,
  inverterCount:1,inverterKw:8,inverterManufacturer:i.manufacturer,inverterModel:i.model,
  structureManufacturer:'CCM',structureModel:'Cobertura',reviewedComposition:['5 × kit estrutura de cobertura para 4 módulos']};
 const structure={brand:'CCM',installation:'Cobertura',suppliedSets:5,capacityPerSet:4,requiredSets:5,totalCapacity:20,
  modules:20,remainingPositions:0,nominalStatus:'sufficient',warnings:[]};
 const root=element('main');
 const proposal=prepareProposal(draft,prepareQuote(draft),null,structure);
 renderProposal(root,proposal,true);
 const descendants=node=>[node,...node.children.flatMap(descendants)];
 const nodes=descendants(root),text=nodes.map(node=>node.textContent||'').join(' ');
 const summary=nodes.find(node=>node.className==='ta-metrics ta-metrics-summary');
 assert.ok(summary);assert.equal(summary.attrs['aria-label'],'Indicadores do sistema fotovoltaico');
 assert.equal(summary.children.length,6);
 assert.deepEqual(summary.children.map(node=>node.children[0].textContent),['Potência dos inversores','Quantidade de módulos','Relação CC/CA','Fator de desempenho','Geração anual estimada','Irradiação média']);
 const inverterMetric=nodes.find(node=>node.className==='ta-metric'&&node.children[0]?.textContent==='Potência dos inversores');
 assert.equal(inverterMetric.children[1].textContent,'8,00\u00a0kW');
 assert.equal(inverterMetric.children[2].textContent,'');
 assert.match(text,/Érica Exemplo.*R\$\s*12\.000,00.*Geração média mensal estimada/);
 const avgText=descendants(nodes.find(node=>node.className==='ta-proposal-stat'&&node.href==='#ta-energy')).find(node=>node.tag==='strong').textContent;
 const annualText=summary.children.find(node=>node.children[0].textContent==='Geração anual estimada').children[1].textContent;
 assert.equal(avgText,'1.280 kWh/mês');
 assert.equal(annualText,'15.360');
 assert.match(text,/Estimativa comercial\. A geração pode variar conforme as condições climáticas e de instalação\./);
 assert.match(text,/As projeções técnicas consideram a irradiação solar local e as variações sazonais, podendo diferir da estimativa comercial\./);
 assert.equal(proposal.generation.annualKwh,14052.5);
 const monthlyChart=nodes.find(node=>node.tag==='svg'&&node.attrs['aria-label']==='Geração e irradiação mensal');
 assert.ok(descendants(monthlyChart).some(node=>node.tag==='title'&&node.textContent==='Jan · 1.193,50 kWh · 5,000 HSP'));
 const shortcuts=nodes.filter(node=>node.tag==='a'&&node.className==='ta-proposal-stat');
 assert.deepEqual(shortcuts.map(node=>node.href),['#ta-equipment','#ta-energy']);
 assert.ok(shortcuts.every(node=>descendants(node).some(child=>child.tag==='svg'&&child.attrs['aria-hidden']==='true')));
 const dialogs=nodes.filter(node=>node.tag==='dialog'&&node.className==='ta-report-modal');
 assert.equal(dialogs.length,6);
 assert.ok(nodes.some(node=>node.tag==='h3'&&node.textContent==='Pendências e verificações estruturais'));
 assert.equal(nodes.filter(node=>node.className?.endsWith(' ta-analysis-card')).length,2);
 assert.match(text,/Fonte dos dados e desempenho estimado.*Como estimamos geração e retenção/);
 assert.ok(dialogs.every(node=>node.attrs['aria-labelledby']));
 assert.ok(nodes.filter(node=>node.tag==='button'&&node.className==='ta-modal-trigger').every(node=>node.attrs['aria-haspopup']==='dialog'));
 assert.doesNotMatch(text,/1\.200 kWh\/mês/);
 assert.equal(text.match(/kWh\/mês/g).length,1);
 assert.doesNotMatch(text,/Total de janeiro a dezembro|Geração ilustrativa — ano 1/);
 assert.match(text,/Maior geração mensal/);
 assert.match(text,/Total estimado nos 30 anos/);
 assert.equal((text.match(/pendentes de validação documental/g)||[]).length,1);
 assert.doesNotMatch(text,/Pendente de validação|Verificar fixação, ambiente e cargas|Vincular fichas e validar dimensionamento/);
 for(const name of ['Geração e irradiação mensal','Desempenho e perdas globais',
  'Energia acumulada de janeiro a cada mês, em MWh','Geração anual individual ao longo de 30 anos, cenário hipotético']){
  assert.ok(nodes.some(node=>node.tag==='svg'&&node.attrs['aria-label']===name),name);
 }
 assert.ok(nodes.some(node=>node.tag==='svg'&&/2 strings.*20 módulos/.test(node.attrs['aria-label'])));
 for(const id of ['ta-equipment','ta-electrical','ta-structure','ta-security','ta-technical','ta-conclusion']){
  assert.ok(nodes.some(node=>node.id===id),id);
 }
 assert.match(text,/Ver composição completa do kit.*5 × kit estrutura de cobertura para 4 módulos/);
 assert.match(text,/Capacidade nominal 20 módulos/);
 const details=descendants(nodes.find(node=>node.id==='ta-technical')).map(node=>node.textContent||'').join(' ');
 assert.match(details,/Geração mensal = potência CC/);
 assert.match(details,/99% de retenção/);
 renderProposal(root,{...proposal,publication:'official_pilot',technical:{status:'constraint_exceeded'},technicalReview:{issue:'Limite elétrico excedido'}},true);
 assert.match(descendants(root).map(node=>node.textContent||'').join(' '),/arranjo ilustrado excede um limite elétrico/);
 renderProposal(root,{...proposal,publication:'official_pilot',technical:null,technicalReview:{issue:'Arranjo ou limites elétricos pendentes'}},true);
 assert.match(descendants(root).map(node=>node.textContent||'').join(' '),/compatibilidade elétrica ainda depende dos datasheets/);
 renderProposal(root,{...proposal,publication:'official_pilot',technical:{status:'preliminary_unvalidated'},technicalReview:{issue:'Confirmar capacidade nominal da estrutura'}},true);
 const officialText=descendants(root).map(node=>node.textContent||'').join(' ');
 assert.match(officialText,/projeto executivo pode ajustar as ligações/);
 assert.match(officialText,/Condições da proposta.*Equipamentos.*Validade.*Estoque e cotação.*WhatsApp \(85\) 99272-3637.*Serviços e geração.*Falar com WW Solar.*Termos.*Privacidade/);
 const cards=descendants(root).filter(node=>node.className==='ta-condition-item');
 assert.equal(cards.length,4);
 const contact=new URL(descendants(cards[2]).find(node=>node.tag==='a')?.href);
 assert.equal(contact.origin+contact.pathname,'https://wa.me/5585992723637');
 assert.equal(contact.searchParams.get('text'),availabilityMessage(proposal));
 assert.match(contact.searchParams.get('text'),/Érica Exemplo.*Canindé\/CE.*R\$\s*12\.000,00/);
 assert.doesNotMatch(officialText,/O nome serve para identificar o destinatário/);
 assert.ok(descendants(root).some(node=>node.className?.includes('ta-conditions-grid')));
});

test('report navigation follows the visible section and reaches conditions at the bottom',t=>{
 const old=globalThis.document,events={};
 const view={innerHeight:800,requestAnimationFrame(fn){fn();},addEventListener(name,fn){events[name]=fn;}};
 const page={scrollTop:0,scrollHeight:2400};
 globalThis.document={defaultView:view,scrollingElement:page};
 t.after(()=>{globalThis.document=old;});
 const tops=[-300,240,1500];
 const links=['ta-summary','ta-energy','ta-conclusion'].map(id=>({href:'#'+id,attrs:{},getAttribute(k){return k==='href'?this.href:this.attrs[k];},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}}));
 const sections=tops.map((_,i)=>({getBoundingClientRect(){return {top:tops[i]};}}));
 const root={querySelector(selector){return sections[links.findIndex(link=>link.href===selector)];}};
 const nav={querySelectorAll(){return links;},getBoundingClientRect(){return {bottom:60};}};
 activateReportNav(root,nav);
 assert.deepEqual(links.map(link=>link.attrs['aria-current']),['location',undefined,undefined]);
 tops[1]=40;events.scroll();
 assert.deepEqual(links.map(link=>link.attrs['aria-current']),[undefined,'location',undefined]);
 page.scrollTop=1600;events.scroll();
 assert.deepEqual(links.map(link=>link.attrs['aria-current']),[undefined,undefined,'location']);
});

test('documented arrangement keeps calculated limits and removes repeated nameplate facts',t=>{
 const element=tag=>({tag,children:[],attrs:{},style:{},append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},replaceChildren(...nodes){this.children=nodes;},get childElementCount(){return this.children.length;}});
 const old=globalThis.document;globalThis.document={createElement:element,createElementNS:(_,tag)=>element(tag)};t.after(()=>{globalThis.document=old;});
 const nodes=n=>[n,...n.children.flatMap(nodes)];
 const labels=n=>nodes(n).filter(x=>x.tag==='dt').map(x=>x.textContent);
 const module={wp:500,voc:50,vmp:40,imp:12.5,isc:13,model:'M500'};
 const inverter={model:'I8',maxDcV:550,maxDcW:12000,mpptMinV:40,mpptMaxV:520,startupV:40,mpptMaxImp:[18]};
 const engineering={module,inverter,layout:{status:'preliminary',strings:1,totalModules:20,mppts:[{mppt:1,strings:1,modulesPerString:20,modules:20,vocCold:520,vmpStc:400,impTotal:15,iscTotal:16,maxImp:18,maxIsc:22,utilizationImpPercent:83.3,utilizationIscPercent:72.7}],minCellC:10,alerts:[]},documentSources:[]};
 const nominal=Object.fromEntries(equipmentFacts(m,s,false,engineering));
 assert.equal(nominal['Potência unitária'],'500 W');
 assert.ok(nominal['Voc / Vmp (STC)']);assert.ok(nominal['Imp / Isc (STC)']);
 assert.equal(Object.fromEntries(equipmentFacts(i,s,false,engineering))['Tensão CC máxima'],'550 V');
 const electrical=labels(technicalPanel(s,false,engineering));
 for(const label of ['Potência instalada','Potência nominal CA','Relação CC/CA','Potência unitária do módulo','Tensão CC máxima','Voc / Vmp do módulo (STC)','Imp / Isc do módulo (STC)'])assert.ok(!electrical.includes(label),label);
 for(const label of ['Total de strings','MPPTs utilizados','Faixa de operação MPPT','Voc corrigida (cenário frio)','Vmp por string (STC)','Corrente de operação','Isc do datasheet por MPPT'])assert.ok(electrical.includes(label),label);
 const safety=nodes(securityPanel());
 assert.equal(safety.filter(x=>x.className==='ta-security-notice').length,1);
 assert.equal(safety.filter(x=>x.className==='ta-option').length,0);
 const rows=safety.filter(x=>x.className==='ta-security-row');
 assert.equal(rows.length,6);
 assert.deepEqual(rows.map(x=>x.children[1].textContent),['Registro Inmetro','Garantia dos módulos','Proteções do inversor','Proteção CC e CA','Estrutura e corrosão','Documentação técnica']);
 for(const row of rows){
  assert.equal(row.tag,'li');assert.equal(row.children.length,3);
  assert.equal(row.children[0].tag,'svg');assert.equal(row.children[0].attrs['aria-hidden'],'true');
  assert.equal(row.children[1].tag,'strong');assert.ok(row.children[2].textContent.length>10);
 }
 assert.equal(new Set(rows.map(x=>JSON.stringify(x.children[0].children.map(y=>y.attrs.d)))).size,6);
});
