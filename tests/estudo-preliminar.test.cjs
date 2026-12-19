const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('catálogo e detalhes informam a natureza preliminar do estudo',()=>{
 const html=fs.readFileSync('cliente-dev.html','utf8');
 const js=fs.readFileSync('cliente-dev.js','utf8');
 for(const source of [html,js]){
  assert.match(source,/preliminares/);
  assert.match(source,/validação final depende da avaliação do técnico no local da instalação/i);
 }
});
