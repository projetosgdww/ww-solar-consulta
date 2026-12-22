import test from 'node:test';
import assert from 'node:assert/strict';
import {viewFor,fragmentFor,shellFor,applySoftNavigation} from '../scripts/catalogo-soft-navigation.mjs';
test('rotas públicas e caminhos fora do catálogo',()=>{
 for(const [path,hash,view] of [
  ['/','', 'home'],['/','#catalogo','kits'],['/simular','', 'simular'],
  ['/artigos','', 'artigos'],['/economia-solar','', 'economia'],
  ['/projetos','', 'projetos'],['/consumo/','', 'consumo'],['/admin','',null]
 ])assert.equal(viewFor(path,hash),view);
});
test('fragmentos preservam conteúdo e ordenam dependências',()=>{
 const html='<main id="conteudo">Texto</main><style>p{color:red}</style>'+
  '<script src="./artigos-gd.js" defer></script><script src="./economia-solar-tarifas.js" defer></script>';
 const fragment=fragmentFor(html,'artigos');
 assert.equal(fragment.main,'<main id="conteudo">Texto</main>');
 assert.deepEqual(fragment.scripts,['./economia-solar-tarifas.js','./artigos-gd.js']);
 assert.deepEqual(fragment.css,['/artigos-gd.css']);
 assert.throws(()=>fragmentFor('<main></main>','artigos'));
 assert.throws(()=>shellFor('<html></html>'));
});
test('release oficial não recebe a navegação experimental',async()=>{
 await applySoftNavigation('/diretorio-inexistente','release/wwsolar-pecas-v1');
});
