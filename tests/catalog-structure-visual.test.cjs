'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('filtros mantêm as categorias e aceitam estruturas mistas',()=>{
 const context={window:{}};
 vm.runInNewContext(fs.readFileSync('cliente-brand-filters.js','utf8'),context);
 const f=context.window.WWSolarBrandFilters;
 const p={payload:{inversor:'Deye',moduloFabricante:'TSUN',fixacao:'Cerâmica | Fibrometal'}};
 assert.deepEqual(Array.from(f.attributes(p).structure).sort(),['ceramica','fibrometal']);
 assert.equal(f.matches(p,'',{inverter:'deye',module:'tsun',structure:'fibrometal'}),true);
});
test('estrutura usa ilustrações e o mesmo movimento das marcas',()=>{
 const js=fs.readFileSync('cliente-brand-filters.js','utf8');
 const css=fs.readFileSync('cliente-brand-filters.css','utf8');
 const html=fs.readFileSync('cliente-dev.html','utf8');
 assert.match(js,/estrutura-icons\/.*\.webp/);
 assert.match(js,/enableBrandMotion\(button\)/);
 assert.match(css,/catalog-structure-button\.is-pointer-over/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/animation:catalog-brand-hop/);
 assert.match(html,/id="client-filters-clear"[^>]*>.*Limpar filtros/);
});

test('miniaturas públicas são WebP e entram no build',()=>{
 const build=fs.readFileSync('scripts/build-cliente-dev.mjs','utf8');
 assert.match(build,/estrutura-icons/);
 for(const id of ['ceramica','fibrocimento','fibrometal','metalica','mini-trilho','laje','solo']){
  const b=fs.readFileSync('estrutura-icons/'+id+'.webp');
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
 }
});
