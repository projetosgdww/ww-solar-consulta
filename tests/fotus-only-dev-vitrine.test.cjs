'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');

const client=readFileSync('cliente-dev.js','utf8');
const fotus=JSON.parse(readFileSync('dados/fotus-candidatos-dev.json','utf8'));
const host='feat-auditoria-catalogo-dev.ww-solar.pages.dev';
const immutableHost='5dc45365.ww-solar.pages.dev';

test('vitrine pública DEV mostra somente os 2.672 kits Fotus e preserva outros tipos',()=>{
  assert.equal(fotus.status,'HOMOLOGACAO');
  assert.equal(fotus.count,2672);
  assert.equal(fotus.items.length,2672);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,2672);
  assert.ok(fotus.items.every(item=>item.kind==='kit'&&item.id.startsWith('FOTUS-')));
  assert.match(client,/const FOTUS_DEV_PREVIEW_HOST=\/\^\(\?:feat-auditoria-catalogo-dev\|\[a-f0-9\]\{8\}\)/);
  const previewHost = value => /^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\.ww-solar\.pages\.dev$/.test(value);
  assert.equal(previewHost(host),true);
  assert.equal(previewHost(immutableHost),true);
  assert.equal(previewHost('catalogo.wwplatform.com.br'),false);
  assert.equal(previewHost('ww-solar.pages.dev'),false);
  assert.match(client,/items=\[\.\.\.items\.filter\(item=>item\.kind!==['"]kit['"]\),\.\.\.await readFotusPreview\(\)\]/);
  assert.match(client,/async function publicGuestCatalog\(items\)/);
});

test('carga inicial, atualização de cotação e checkout usam a mesma vitrine DEV filtrada',()=>{
  assert.match(client,/publicItems=await publicGuestCatalog\(publicItems\)/);
  assert.match(client,/await publicGuestCatalog\(await readPublicCatalog\(\)\):await getFreshCatalog\(\)/);
  assert.match(client,/const latest=await publicGuestCatalog\(await readPublicCatalog\(\)\)/);
});

test('filtragem DEV não altera serviços nem remove dados do catálogo de origem',()=>{
  const helper=client.slice(client.indexOf('async function publicGuestCatalog'),client.indexOf('async function showPublicCatalog'));
  assert.match(helper,/items\.filter\(item=>item\.kind!=='kit'\)/);
  assert.doesNotMatch(helper,/delete\s+from|\.delete\(|\.remove\(|\.update\(/i);
  assert.doesNotMatch(helper,/wwsolar_public_catalog_v2\s*\([^)]*\)/i);
  assert.match(client,/async function readPublicCatalog\(\)/);
});
);
  assert.ok(domain.test(host));assert.ok(domain.test(immutableHost));
  assert.ok(!domain.test('catalogo.wwplatform.com.br'));
  assert.ok(!domain.test('ww-solar.pages.dev'));
  assert.match(client,/items=\[\.\.\.items\.filter\(item=>item\.kind!==['"]kit['"]\),\.\.\.await readFotusPreview\(\)\]/);
  assert.match(client,/async function publicGuestCatalog\(items\)/);
});

test('carga inicial, atualização de cotação e checkout usam a mesma vitrine DEV filtrada',()=>{
  assert.match(client,/publicItems=await publicGuestCatalog\(publicItems\)/);
  assert.match(client,/await publicGuestCatalog\(await readPublicCatalog\(\)\):await getFreshCatalog\(\)/);
  assert.match(client,/const latest=await publicGuestCatalog\(await readPublicCatalog\(\)\)/);
});

test('filtragem DEV não altera serviços nem remove dados do catálogo de origem',()=>{
  const helper=client.slice(client.indexOf('async function publicGuestCatalog'),client.indexOf('async function showPublicCatalog'));
  assert.match(helper,/items\.filter\(item=>item\.kind!=='kit'\)/);
  assert.doesNotMatch(helper,/delete\s+from|\.delete\(|\.remove\(|\.update\(/i);
  assert.doesNotMatch(helper,/wwsolar_public_catalog_v2\s*\([^)]*\)/i);
  assert.match(client,/async function readPublicCatalog\(\)/);
});
