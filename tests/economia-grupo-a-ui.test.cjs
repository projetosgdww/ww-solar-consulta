'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../economia-grupo-a-core.js'),F=require('../economia-grupo-a-financeiro.js'),R=require('../economia-grupo-a-regulatorio.js'),S=require('../economia-grupo-a-estudo.js');
const ref=require('../dados/economia-grupo-a-enel-ce-2026-08-26-referencia.json'),tab=require('../dados/economia-grupo-a-enel-ce-2026-08-26-scee-estudo.json');
const html=fs.readFileSync('economia-grupo-a.html','utf8'),js=fs.readFileSync('economia-grupo-a-ui.js','utf8');
async function setup(){
 const els={};
 for(const match of html.matchAll(/<(input|select|fieldset|form|button|div|p)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
  const tag=match[0],id=match[2];els[id]={value:tag.match(/\bvalue="([^"]*)"/)?.[1]||'',checked:/\schecked\b/.test(tag),events:{},options:[{},{}],addEventListener(k,fn){this.events[k]=fn;}};
 }
 Object.assign(els['ga-sub'],{value:'A4'});els['ga-mode'].value='verde';els['ga-regime'].value='GD II';els['ga-sizing'].value='manual';
 vm.runInNewContext(js,{document:{getElementById:id=>els[id]},window:{WWSolarGrupoA:C,WWSolarGrupoAFinanceiro:F,WWSolarGrupoAReg:R,WWSolarGrupoAEstudo:S},fetch:async url=>({ok:true,json:async()=>url.includes('scee')?tab:ref})});
 await new Promise(resolve=>setImmediate(resolve));
 const input=(id,value)=>{els[id].value=String(value);els['ga-form'].events.input();};
 const calculate=()=>{els['ga-confirm'].checked=true;els['ga-form'].events.submit({preventDefault(){}});assert.equal(els['ga-error'].textContent,'');return els['ga-result'].innerHTML;};
 return {els,input,calculate};
}
test('valores automáticos de referência preservam cenário de 100 kW e resultado original',async()=>{
 const {els,input,calculate}=await setup();
 assert.equal(els['ga-ratio'].value,'125');assert.equal(els['ga-prod'].value,'128');
 assert.match(els['ga-auto-preview'].textContent,/16[.\s]000 kWh/);
 assert.match(calculate(),/7\.557,84/);assert.match(els['ga-result'].innerHTML,/2\.579,18/);
 input('ga-ratio',123);assert.match(els['ga-auto-preview'].textContent,/15\.744 kWh/);assert.match(els['ga-auto-preview'].textContent,/7\.872 kWh/);
});
test('dimensionamento automático usa fator TE Energia e permite retorno manual',async()=>{
 const {els,input}=await setup();input('ga-sizing','auto');
 assert.equal(els['ga-ac'].readOnly,true);assert.equal(Number(els['ga-ac'].value),85.75);
 input('ga-cf',20000);assert.equal(Number(els['ga-ac'].value),135.75);
 input('ga-sizing','manual');assert.equal(els['ga-ac'].readOnly,false);
});
test('autoconsumo estimado limitado ao consumo e demanda depois acompanha antes',async()=>{
 const {els,input,calculate}=await setup();input('ga-direct-pct',100);assert.match(els['ga-auto-preview'].textContent,/12\.000 kWh \(limitado/);
 input('unica-contract-before',150);assert.equal(els['unica-contract-after'].value,'150');assert.equal(els['unica-contract-after'].readOnly,true);
 els['ga-same-demand'].checked=false;els['ga-same-demand'].events.change();input('unica-contract-after',120);input('unica-contract-before',160);
 assert.equal(els['unica-contract-after'].value,'120');assert.equal(els['unica-contract-after'].readOnly,false);calculate();
});
test('não dimensiona automaticamente com geração na ponta ou percentual inválido',async()=>{
 const {els,input}=await setup();input('ga-sizing','auto');input('ga-gp',1);assert.match(els['ga-auto-preview'].textContent,/somente fora ponta/);
 input('ga-sizing','manual');input('ga-direct-pct',101);assert.match(els['ga-auto-preview'].textContent,/percentual inválido/);
});

test('cada campo de dados possui orientação de preenchimento associada',()=>{
 const controls=[...html.matchAll(/<(?:input|select)\b[^>]*\bid="([^"]+)"[^>]*>/g)].filter(x=>x[1]!=='ga-confirm');
 assert.equal(controls.length,31);
 for(const [tag,id] of controls){
  assert.ok(tag.includes('aria-describedby="'+id+'-help"'),id);
  assert.ok(html.includes('id="'+id+'-help"'),id);
 }
 assert.match(html,/125 kWp ÷ 100 kW = 125%/);
 assert.match(html,/50% é apenas uma referência/);
});
