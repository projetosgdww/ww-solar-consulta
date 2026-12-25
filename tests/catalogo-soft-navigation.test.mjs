import test from 'node:test';
import assert from 'node:assert/strict';
import {viewFor,fragmentFor,shellFor,applySoftNavigation,preserveMetadata,withInitialView,softCss} from '../scripts/catalogo-soft-navigation.mjs';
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
test('outras branches permanecem intactas',async()=>{
 await applySoftNavigation('/diretorio-inexistente','feat/outra');
});
test('metadados e conteúdo inicial são preservados',()=>{
 const shell='<head><meta name="description" content="Home"><meta name="robots" content="noindex"></head><div id="ww-extra-views"></div>';
 const original='<head><meta name="description" content="Artigo"><link rel="canonical" href="/artigos"></head>';
 const html=preserveMetadata(shell,original);
 assert.ok(html.includes('content="Artigo"')&&!html.includes('content="Home"'));
 assert.ok(html.includes('index,follow')&&html.includes('href="/artigos"'));
 assert.ok(withInitialView(html,'artigos',{main:'<main>Artigo</main>',css:['/a.css'],styles:[]}).includes('<main>Artigo</main>'));
});

test('artigos e economia começam após o cabeçalho em qualquer largura',()=>{
 assert.match(softCss,/html:is\(\[data-ww-view="artigos"\],\[data-ww-view="economia"\]\) #client-main\{\s*min-height:0!important;padding:0!important/);
 assert.match(softCss,/#client-app\{\s*min-height:0!important/);
 assert.match(softCss,/#client-welcome\{\s*display:none!important/);
 assert.ok(!softCss.includes('@media'));
});
