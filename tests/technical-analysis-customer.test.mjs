import test from 'node:test';import assert from 'node:assert/strict';import {demoSpec,evaluateDemo,equipmentFacts} from '../technical-analysis/customer-technical.mjs';
const m={kind:'Módulo',manufacturer:'Fabricante exemplo',model:'M500',quantity:20},i={kind:'Inversor',manufacturer:'Fabricante exemplo',model:'I8',quantity:1};
const s={project:{dcKwp:10,acKw:8},quote:{equipment:[m,i]}};
test('demo electrical data only for exact synthetic equipment and quantity',()=>{const f=demoSpec(s,true);assert.equal(evaluateDemo(f).totalModules,20);assert.equal(demoSpec(s,false),null);assert.equal(demoSpec({...s,project:{dcKwp:11,acKw:8}},true),null);assert.equal(demoSpec({...s,quote:{equipment:[{...m,model:'Other'},i]}},true),null);});
test('real equipment remains pending, not assigned synthetic limits',()=>{assert.equal(equipmentFacts(m,s,false).find(x=>x[0]==='Voc / Vmp (STC)')[1],'Ficha exata pendente');assert.equal(equipmentFacts(m,s,false)[0][1],'500 W');});

import {technicalPanel} from '../technical-analysis/customer-technical.mjs';
import {renderProposal} from '../technical-analysis/single-quote-demo.mjs';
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
 assert.match(text,/Érica Exemplo.*R\$\s*12\.000,00.*Geração média estimada/);
 assert.doesNotMatch(text,/1\.200 kWh\/mês/);
 assert.equal(text.match(/kWh\/mês/g).length,1);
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
});
