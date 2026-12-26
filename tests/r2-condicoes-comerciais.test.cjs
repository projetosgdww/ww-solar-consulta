'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('cliente-dev.js','utf8');
const quote=fs.readFileSync('supabase/functions/wwsolar-quote/index.ts','utf8');
const preview=fs.readFileSync('supabase/functions/wwsolar-quote-preview/index.ts','utf8');

test('Frete sob consulta nos kits Soollar com inversor SAJ',async()=>{
 const C=require('../cliente-core.js');
 const edge=await import('../supabase/functions/wwsolar-quote/quote-links.mjs');
 const previewEdge=await import('../supabase/functions/wwsolar-quote-preview/quote-links.mjs');
 const cases=[
  [{id:'WW-SOO-025',payload:{inversor:'Inversor SAJ 3K-R5 mono 220 V'}},true],
  [{id:'WW-SOO-075',title:'Kit solar SOOLLAR · Inversor SAJ 7.3K-R5'},true],
  [{id:'WW-SOO-024',title:'Kit solar SOOLLAR · Inversor Deye'},false],
  [{id:'FOTUS-DEV-123',title:'Inversor SAJ'},false],
  [{sku:'WW-SOO-025',title:'Inversor SAJ'},true]
 ];
 for(const [item,expected] of cases)for(const policy of [C,edge,previewEdge])
  assert.equal(policy.freightOnRequest(item),expected);
 assert.match(js,/C\.freightOnRequest\(p\)\?'Frete sob consulta':'Frete grátis'/);
 assert.match(quote,/Frete sob consulta para kits Soollar com inversor SAJ/);
 assert.match(preview,/Frete sob consulta para kits Soollar com inversor SAJ/);
});
test('R2: card apresenta limites da venda sem mudar a tipografia',()=>{
 assert.match(js,/Instalação não inclusa\. '\+freightLabel/);
 assert.match(js,/Valor do kit/);
 assert.match(js,/Valor com projeto elétrico de homologação/);
 assert.match(js,/freightLabel\+'\. Preços e disponibilidade sujeitos à cotação e confirmação/);
 assert.match(js,/'ww-kit-disclaimer'/);
 assert.match(js,/Geração estimada; varia conforme local, instalação e clima/);
 assert.match(html,/O valor do projeto elétrico é calculado pela potência CA total dos inversores/);
 assert.match(quote,/Kits com projeto elétrico incluído/);
 assert.match(quote,/Total de referência/);
});
