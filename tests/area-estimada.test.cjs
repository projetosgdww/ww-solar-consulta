'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../cliente-core.js');
const js=fs.readFileSync('cliente-dev.js','utf8');
const css=fs.readFileSync('cliente-dev.css','utf8');

test('estimativa de área usa quantidade de módulos × 2,69 m² arredondada para 1 casa decimal',()=>{
 assert.equal(core.AREA_PER_MODULE_M2,2.69);
 assert.equal(core.AREA_DISCLAIMER,'Estimativa de referência. Não substitui vistoria ou avaliação técnica. A área necessária pode variar conforme as dimensões dos módulos, o layout, o telhado e os afastamentos da instalação.');
 const cases=[
  [4,10.8,'10,8'],
  [6,16.1,'16,1'],
  [8,21.5,'21,5'],
  [9,24.2,'24,2'],
  [10,26.9,'26,9'],
  [15,40.4,'40,4'],
  [26,69.9,'69,9'],
  [32,86.1,'86,1'],
  [127,341.6,'341,6']
 ];
 for(const [count,expectedM2,expectedBr] of cases){
  const res=core.estimatedArea(count);
  assert.ok(res,'esperado resultado para '+count);
  assert.equal(res.moduleCount,count);
  assert.equal(res.areaM2,expectedM2);
  assert.equal(res.formatted,expectedBr);
  assert.equal(res.label,'Área estimada: aproximadamente '+expectedBr+' m²');
  assert.equal(res.disclaimer,core.AREA_DISCLAIMER);
 }
});

test('quantidade de módulos ausente ou inválida retorna null sem inventar área',()=>{
 for(const invalid of [undefined,null,0,-4,4.5,'4',NaN,Infinity,{}]){
  assert.equal(core.estimatedArea(invalid),null);
 }
});

test('detalhe do kit no catálogo usa C.estimatedArea(x.placas) e registra aviso quando ausente',()=>{
 const detailBlock=js.slice(js.indexOf('detailPanel.append(detailSpecs);'),js.indexOf('if(window.WWSolarPadraoEntrada)'));
 assert.match(detailBlock,/C\.estimatedArea\(x\.placas\)/);
 assert.doesNotMatch(detailBlock,/potenciaKwp|kwp/i);
 assert.match(detailBlock,/ww-kit-area-estimate/);
 assert.match(detailBlock,/console\.warn\(/);
 assert.match(css,/\.ww-kit-area-estimate/);
});
