'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8'),js=fs.readFileSync('cliente-dev.js','utf8');
const C=require('../cliente-core.js');

test('seletor aparece entre contagem e pesquisa, dentro da vitrine',()=>{
 const catalog=html.slice(html.indexOf('<section class="catalogue-section"'),html.indexOf('<section class="main-section shell client-projects"'));
 const order=['id="catalogo-title"','id="client-available-count"','id="client-finder"','id="client-search"','id="client-product-grid"'];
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
 assert.match(js,/const targetResults=S\.target===null\?kits:C\.matchingKits\(kits,S\.target/);
 assert.match(js,/\.filter\(p=>!q\|\|\[p\.id,p\.title,p\.payload\?\.inversor/);
 assert.match(js,/S\.target!==null\?' · geração estimada ≥ '/);
});
