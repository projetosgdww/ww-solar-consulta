import test from 'node:test';
import assert from 'node:assert/strict';
import {AREA_PER_MODULE_M2,AREA_DISCLAIMER,estimateKitArea,prepareProposal,prepareQuote} from '../technical-analysis/quote-core.mjs';
import {renderProposal} from '../technical-analysis/single-quote-demo.mjs';

test('estimateKitArea calculates moduleCount × 2.69 rounded to 1 decimal place',()=>{
 assert.equal(AREA_PER_MODULE_M2,2.69);
 assert.equal(AREA_DISCLAIMER,'Estimativa de referência. Não substitui vistoria ou avaliação técnica. A área necessária pode variar conforme as dimensões dos módulos, o layout, o telhado e os afastamentos da instalação.');
 for(const [count,expectedM2,expectedBr] of [
  [4,10.8,'10,8'],
  [6,16.1,'16,1'],
  [8,21.5,'21,5'],
  [9,24.2,'24,2'],
  [10,26.9,'26,9'],
  [15,40.4,'40,4'],
  [26,69.9,'69,9'],
  [32,86.1,'86,1'],
  [127,341.6,'341,6']
 ]){
  const res=estimateKitArea(count);
  assert.ok(res);
  assert.equal(res.moduleCount,count);
  assert.equal(res.areaM2,expectedM2);
  assert.equal(res.formatted,expectedBr);
  assert.equal(res.label,'Área estimada: aproximadamente '+expectedBr+' m²');
  assert.equal(res.disclaimer,AREA_DISCLAIMER);
 }
 for(const invalid of [undefined,null,0,-1,6.5,'6',NaN,Infinity]){
  assert.equal(estimateKitArea(invalid),null);
 }
});

test('renderProposal displays area estimate and disclaimer in full and summary proposals and warns when invalid',t=>{
 const element=tag=>({tag,children:[],attrs:{},style:{},append(...nodes){this.children.push(...nodes);},
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},replaceChildren(...nodes){this.children=nodes;},
  get childElementCount(){return this.children.length;}});
 const oldDoc=globalThis.document;
 const oldWarn=console.warn;
 const warnings=[];
 console.warn=(...args)=>warnings.push(args.join(' '));
 globalThis.document={createElement:element,createElementNS:(_,tag)=>element(tag)};
 t.after(()=>{globalThis.document=oldDoc;console.warn=oldWarn;});
 const descend=node=>[node,...(node.children||[]).flatMap(descend)];
 const textOf=node=>descend(node).map(n=>n.textContent||'').join(' ');

 // 1) Proposta completa (schemaVersion 4) — 4 módulos -> 10,8 m²
 const draft={customerName:'Cliente Exemplo',title:'Kit 2,40 kWp',municipality:'Canindé',state:'CE',
  year:2027,pr:.77,source:'Sintético',monthlyHsp:Array(12).fill(5),costCents:500000,
  moduleCount:4,moduleWp:600,moduleManufacturer:'PULLING ENERGY',moduleModel:'PU600',
  inverterCount:1,inverterKw:3,inverterManufacturer:'Auxsol',inverterModel:'ASN-3SL',
  structureManufacturer:'CCM',structureModel:'Cobertura',reviewedComposition:['4 × módulo 600 W']};
 const proposal=prepareProposal(draft,prepareQuote(draft));
 const root=element('main');
 renderProposal(root,proposal,true);
 const nodes=descend(root);
 const areaNode=nodes.find(n=>n.className==='ta-area-estimate');
 assert.ok(areaNode,'bloco .ta-area-estimate esperado na proposta completa');
 assert.match(textOf(areaNode),/Área estimada: aproximadamente 10,8 m²/);
 assert.match(textOf(areaNode),/Estimativa de referência\. Não substitui vistoria ou avaliação técnica\./);

 // 2) Proposta resumida legada — 15 módulos -> 40,4 m²
 renderProposal(root,{
  project:{customerName:'Cliente Legado',title:'Kit 9,45 kWp',municipality:'Canindé',state:'CE',dcKwp:9.45},
  generation:{averageMonthlyKwh:1200},
  quote:{priceStatus:'fixed',salePriceCents:1944705,equipment:[{kind:'Módulo',manufacturer:'PULLING',model:'630W',quantity:15}]}
 });
 const legacyArea=descend(root).find(n=>n.className==='ta-area-estimate');
 assert.ok(legacyArea,'bloco .ta-area-estimate esperado na proposta resumida');
 assert.match(textOf(legacyArea),/Área estimada: aproximadamente 40,4 m²/);

 // 3) Quantidade inválida -> não renderiza área inventada e registra console.warn
 renderProposal(root,{
  project:{customerName:'Cliente Revisão',title:'Kit sem placas',municipality:'Canindé',state:'CE',dcKwp:3.6},
  generation:{averageMonthlyKwh:450},
  quote:{priceStatus:'fixed',salePriceCents:800000,equipment:[{kind:'Módulo',manufacturer:'X',model:'Y',quantity:0}]}
 });
 assert.equal(descend(root).find(n=>n.className==='ta-area-estimate'),undefined);
 assert.equal(warnings.length,1);
 assert.match(warnings[0],/quantidade de módulos ausente ou inválida/i);
});
