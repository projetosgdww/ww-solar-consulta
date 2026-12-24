const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const client=readFileSync('cliente-dev.js','utf8');
const quote=readFileSync('supabase/functions/wwsolar-quote/index.ts','utf8');
test('kits prontos exibem condições sem afetar kits calculados',()=>{
  assert.match(client,/if\(x\.origemKit==='fotus_pronto'\)/);
  assert.match(client,/Frete grátis para todas as cidades, inclusive Canindé\/CE/);
  assert.match(client,/até 15 dias úteis/);
  assert.match(client,/até 5 dias úteis/);
});
test('mensagem de cotação informa frete grátis para kits Fotus',()=>{
  assert.match(quote,/order\.items\.some\(x=>x\.sku\.startsWith\("FOTUS-"\)\)/);
  assert.match(quote,/Kits prontos Fotus: frete grátis para todas as cidades, inclusive Canindé\/CE/);
  assert.match(quote,/Entrega prevista em até 15 dias úteis/);
});
