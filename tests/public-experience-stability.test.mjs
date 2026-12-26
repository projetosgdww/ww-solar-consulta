import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stabilizeHtml,applyPublicStability,STABILITY_PREVIEW} from '../scripts/public-experience-stability.mjs';
import {seoHeaders} from '../scripts/seo-output-policy.mjs';

const source=await readFile('cliente-dev.html','utf8');
test('a vitrine reserva espaço antes da resposta do catálogo',()=>{
 const html=stabilizeHtml(source);
 assert.match(html,/<section id="client-app">/);
 assert.match(html,/data-ww-stable-shell="1"/);
 assert.match(html,/id="client-product-grid" aria-busy="true"/);
 assert.equal((html.match(/class="ww-load-placeholder ww-load-card"/g)||[]).length,60);
 assert.match(html,/id="client-brand-filters"[^>]*><div class="ww-load-placeholder" aria-hidden="true"/);
 assert.match(html,/id="client-structure-filters"[^>]*><div class="ww-load-placeholder" aria-hidden="true"/);
 assert.match(html,/id="client-startup-error"[^>]*hidden/);
 assert.throws(()=>stabilizeHtml(html),/Marcador/);
});
test('não modifica builds fora das branches autorizadas',async()=>{
 await applyPublicStability('/diretorio-inexistente','outra-branch');
});
test('proteções básicas ativas e política de recursos em observação',()=>{
 for(const branch of ['release/wwsolar-pecas-v1',STABILITY_PREVIEW]){
  const headers=seoHeaders(branch);
  assert.match(headers,/Strict-Transport-Security: max-age=31536000/);
  assert.match(headers,/X-Frame-Options: DENY/);
  assert.match(headers,/Content-Security-Policy: object-src 'none'; base-uri 'self'; frame-ancestors 'none'/);
  assert.match(headers,/Content-Security-Policy-Report-Only:.*connect-src 'self' https:\/\/drutoqwkjzdsirqthdux\.supabase\.co/);
  assert.doesNotMatch(headers,/includeSubDomains|preload/);
 }
 assert.match(seoHeaders(STABILITY_PREVIEW),/X-Robots-Tag: noindex, nofollow/);
});
test('falha de carregamento encerra a reserva e informa o visitante',async()=>{
 const js=await readFile('cliente-dev.js','utf8');
 assert.match(js,/function clearPublicLoading\(\)/);
 assert.match(js,/grid.replaceChildren\(\);grid.setAttribute\('aria-busy','false'\)/);
 assert.match(js,/clearPublicLoading\(\);[\s\S]*?client-startup-error/);
});
test('carrinho usa diálogo acessível e paginação tem contraste explícito',async()=>{
 const css=await readFile('cliente-dev.css','utf8');
 assert.match(source,/<div id="client-cart-drawer"[^>]*role="dialog"/);
 assert.match(css,/#client-app #catalogo \.client-pagination span\{color:#43564e\}/);
});
