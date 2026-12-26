'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('cliente-dev.js','utf8');
const quote=fs.readFileSync('supabase/functions/wwsolar-quote/index.ts','utf8');
const preview=fs.readFileSync('supabase/functions/wwsolar-quote-preview/index.ts','utf8');

test('Frete grátis em todos os canais, inclusive Canindé',()=>{
 for(const s of [html,js,quote,preview]) {
   assert.doesNotMatch(s,/frete sob consulta|frete à parte/i);
 }
 assert.match(js,/freightText\.append\(el\('strong','Frete grátis'\)\)/);
 assert.match(js,/Frete grátis para todas as cidades, inclusive Canindé\/CE/);
 assert.match(quote,/frete grátis para todas as cidades, inclusive Canindé\/CE/);
 assert.match(preview,/frete grátis para todas as cidades, inclusive Canindé\/CE/);
});
test('R2: card apresenta limites da venda sem mudar a tipografia',()=>{
 assert.match(js,/Projeto elétrico de homologação incluído · /);
 assert.match(js,/commercial.append\(el\('span','Valor do kit','ww-kit-price-label'\)\)/);
 assert.match(js,/Frete grátis. Preços e disponibilidade sujeitos à cotação e confirmação/);
 assert.match(js,/'ww-kit-disclaimer'/);
 assert.match(js,/Geração estimada; varia conforme local, instalação e clima/);
 assert.match(html,/O valor do projeto elétrico de homologação é calculado pela potência CA total dos inversores/);
 assert.match(quote,/Kits com projeto elétrico de homologação incluído/);
 assert.match(quote,/Total de referência/);
});
