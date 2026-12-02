import test from 'node:test';import assert from 'node:assert/strict';import {demoSpec,evaluateDemo,equipmentFacts} from '../technical-analysis/customer-technical.mjs';
const m={kind:'Módulo',manufacturer:'Fabricante exemplo',model:'M500',quantity:20},i={kind:'Inversor',manufacturer:'Fabricante exemplo',model:'I8',quantity:1};
const s={project:{dcKwp:10,acKw:8},quote:{equipment:[m,i]}};
test('demo electrical data only for exact synthetic equipment and quantity',()=>{const f=demoSpec(s,true);assert.equal(evaluateDemo(f).totalModules,20);assert.equal(demoSpec(s,false),null);assert.equal(demoSpec({...s,project:{dcKwp:11,acKw:8}},true),null);assert.equal(demoSpec({...s,quote:{equipment:[{...m,model:'Other'},i]}},true),null);});
test('real equipment remains pending, not assigned synthetic limits',()=>{assert.equal(equipmentFacts(m,s,false).find(x=>x[0]==='Voc / Vmp (STC)')[1],'Ficha exata pendente');assert.equal(equipmentFacts(m,s,false)[0][1],'500 W');});

import {technicalPanel} from '../technical-analysis/customer-technical.mjs';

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
