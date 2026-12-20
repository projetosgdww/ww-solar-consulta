'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('cliente-dev.html','utf8'),js=fs.readFileSync('cliente-dev.js','utf8');
const C=require('../cliente-core.js');

test('seletor aparece entre contagem e pesquisa, dentro da vitrine',()=>{
 const catalog=html.slice(html.indexOf('<section class="catalogue-section"'),html.indexOf('<section class="main-section shell client-projects"'));
 const order=['id="catalogo-title"','id="client-available-count"','id="client-filter-workspace"','id="client-search"','id="client-finder"','id="client-price-track"','id="client-brand-filters"','id="client-target-apply"','id="client-product-grid"'];
 let at=-1;for(const token of order){const next=catalog.indexOf(token);assert.ok(next>at,token);at=next;}
 for(const id of ['client-target','client-target-slider','client-target-apply','client-target-clear'])assert.equal((catalog.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
 assert.doesNotMatch(html,/<section\b[^>]*\bid="simulador"/);
 assert.doesNotMatch(html,/class="result-card"/);
});

test('resultados priorizam a geração atendida mais próxima e não ficam abaixo',()=>{
 const products=[
  {id:'below',kind:'kit',active:true,approved:true,price:500,payload:{potenciaKwp:3.6}},
  {id:'closest',kind:'kit',active:true,approved:true,price:800,payload:{potenciaKwp:3.75}},
  {id:'next',kind:'kit',active:true,approved:true,price:900,payload:{potenciaKwp:3.8}},
  {id:'inactive',kind:'kit',active:false,approved:true,price:10,payload:{potenciaKwp:3.7}},
  {id:'candidate',kind:'kit',active:true,approved:false,price:700,payload:{potenciaKwp:3.72,statusHomologacao:'CANDIDATO_STC'}}
 ];
 assert.deepEqual(C.matchingKits(products,461,{includeHomologationCandidates:true}).map(p=>p.id),['candidate','closest','next']);
 assert.ok(C.matchingKits(products,461,{includeHomologationCandidates:true}).every(p=>C.estimatedGeneration(p)>=461));
});

test('limpar remove filtro de geração e mantém lista pesquisável',()=>{
 assert.match(js,/function clearTarget\(\)\{[\s\S]*?S\.target=null;[\s\S]*?renderProducts\(\);/);
 assert.match(js,/const \{items:filtered,brandFallback\}=selectNextKits\(withinPriceAndSearch,S\.target/);
 assert.match(js,/\.filter\(p=>!q\|\|\[p\.id,p\.title,p\.payload\?\.inversor/);
 assert.match(js,/S\.target!==null\?' · geração estimada ≥ '/);
});

test('campo e controle deslizante atualizam resultados localmente após debounce',()=>{
 assert.match(js,/function queueTargetFilter\(value,\{preserveField=false\}=\{\}\)/);
 assert.match(js,/\},300\);/);
 assert.match(js,/\$\('client-target'\)\.addEventListener\('input',[\s\S]*?queueTargetFilter\(ev\.target\.value,\{preserveField:true\}\)/);
 assert.match(js,/\$\('client-target-slider'\)\.addEventListener\('input',[\s\S]*?queueTargetFilter\(ev\.target\.value\)/);
 assert.match(js,/\$\('client-target-apply'\)\.addEventListener\('click',\(\)=>\{\s*cancelTargetFilter\(\)/);
 const start=js.indexOf('  const TARGET_MIN='),end=js.indexOf('  function clearTarget(){',start);
 const timers=[],elements=new Map(),S={target:null,kind:'kit'};let renders=0;
 const $=id=>{if(!elements.has(id))elements.set(id,{value:id==='client-target-slider'?'750':'',min:'',max:'',textContent:'',style:{setProperty(){}}});return elements.get(id);};
 const rows=[{kind:'kit',active:true,approved:false,price:1,payload:{potenciaKwp:6.25,statusHomologacao:'CANDIDATO_STC'}}];
 const ctx={S,C,$,available:()=>rows,number:n=>String(n),renderProducts:()=>renders++,
  setTimeout:(fn,delay)=>{const timer={fn,delay,cancelled:false};timers.push(timer);return timer;},
  clearTimeout:timer=>{timer.cancelled=true;}};
 vm.runInNewContext(js.slice(start,end)+'\nthis.queueTargetFilter=queueTargetFilter;this.cancelTargetFilter=cancelTargetFilter;',ctx);
 $('client-target').value='900';ctx.queueTargetFilter('900',{preserveField:true});
 $('client-target').value='700';ctx.queueTargetFilter('700',{preserveField:true});
 assert.equal(timers[0].cancelled,true);assert.equal(timers[1].delay,300);assert.equal(renders,0);
 timers[1].fn();assert.equal(S.target,700);assert.equal(renders,1);
 assert.equal($('client-target').value,'700');assert.equal($('client-target-slider').value,'700');
 ctx.queueTargetFilter('9999',{preserveField:true});assert.equal(timers.length,3);timers[2].fn();
 assert.equal($('client-target').value,String(S.target));assert.equal($('client-target-slider').value,String(S.target));
 ctx.queueTargetFilter('',{preserveField:true});assert.equal(timers.length,3);
});

test('apresentação do seletor mantém o formato acessível, a busca e os controles',()=>{
 const catalog=html.slice(html.indexOf('<section class="catalogue-section"'),html.indexOf('<section class="main-section shell ww-consumo-section"'));
 const css=fs.readFileSync('cliente-dev.css','utf8');
 assert.doesNotMatch(catalog,/02 \/ KITS GERADORES SOLARES/);
 assert.match(catalog,/<label class="client-finder-label" for="client-target">Geração mensal desejada<\/label>/);
 assert.match(catalog,/id="client-target-apply" class="button button-accent"/);
 assert.match(catalog,/id="client-target-clear"[^>]*hidden/);
 assert.match(catalog,/id="client-target-slider"[^>]*aria-describedby="client-finder-help"/);
 assert.match(catalog,/id="client-target-max"[^>]*>[\s\S]*?id="client-finder-help"/);
 assert.match(catalog,/id="client-search"[^>]*placeholder="Pesquisar kit por potência, fabricante ou modelo/);
 assert.match(css,/#client-app #catalogo \.catalogue-counter\s*\{[\s\S]*?border-left:4px solid #81F002/);
 assert.match(css,/#client-app #catalogo #client-target-apply\s*\{[\s\S]*?background:#FA4100/);
 assert.match(css,/#client-app #catalogo #client-target-clear\[hidden\]\s*\{display:none!important;\}/);
 assert.match(js,/\$\('client-available-count'\)\.textContent=number\(available\(\)\.filter\(p=>p\.kind==='kit'\)\.length\)/);
});
