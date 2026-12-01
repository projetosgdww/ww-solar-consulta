import test from 'node:test';import assert from 'node:assert/strict';import {demoSpec,evaluateDemo,equipmentFacts} from '../technical-analysis/customer-technical.mjs';
const m={kind:'Módulo',manufacturer:'Fabricante exemplo',model:'M500',quantity:20},i={kind:'Inversor',manufacturer:'Fabricante exemplo',model:'I8',quantity:1};
const s={project:{dcKwp:10,acKw:8},quote:{equipment:[m,i]}};
test('demo electrical data only for exact synthetic equipment and quantity',()=>{const f=demoSpec(s,true);assert.equal(evaluateDemo(f).totalModules,20);assert.equal(demoSpec(s,false),null);assert.equal(demoSpec({...s,project:{dcKwp:11,acKw:8}},true),null);assert.equal(demoSpec({...s,quote:{equipment:[{...m,model:'Other'},i]}},true),null);});
test('real equipment remains pending, not assigned synthetic limits',()=>{assert.equal(equipmentFacts(m,s,false).find(x=>x[0]==='Voc / Vmp (STC)')[1],'Ficha exata pendente');assert.equal(equipmentFacts(m,s,false)[0][1],'500 W');});
