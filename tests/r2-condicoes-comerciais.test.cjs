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
 assert.match(js,/Venda exclusiva dos equipamentos fotovoltaicos\. Projeto elétrico e instalação não inclusos\./);
 assert.match(js,/Frete grátis. Preços e disponibilidade sujeitos à cotação e confirmação comercial/);
 assert.match(js,/'ww-kit-disclaimer'/);
 assert.match(js,/A geração real varia conforme a localidade/);
 assert.match(html,/Projetos são opcionais e cobrados separadamente/);
 assert.match(quote,/Projetos opcionais, quando selecionados, são cobrados separadamente/);
 assert.match(quote,/Total de referência/);
});
