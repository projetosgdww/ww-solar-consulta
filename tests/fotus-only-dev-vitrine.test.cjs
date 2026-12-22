'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');

const client=readFileSync('cliente-dev.js','utf8');
const fotus=JSON.parse(readFileSync('dados/fotus-candidatos-dev.json','utf8'));
const {missingComponents}=require('../scripts/kit-completeness.cjs');
const host='feat-auditoria-catalogo-dev.ww-solar.pages.dev';
const immutableHost='5dc45365.ww-solar.pages.dev';

test('vitrine pública DEV mostra somente os 1.219 kits Fotus elegíveis e preserva outros tipos',()=>{
  assert.equal(fotus.status,'HOMOLOGACAO');
  assert.equal(fotus.count,1219);
  assert.equal(fotus.items.length,1219);
  assert.equal(new Set(fotus.items.map(item=>item.id)).size,1219);
  assert.ok(fotus.items.every(item=>item.payload.fixacao!=='Sem estrutura'));
  assert.ok(fotus.items.every(item=>item.kind==='kit'&&item.id.startsWith('FOTUS-')));
  assert.ok(client.includes('const FOTUS_DEV_PREVIEW_HOST='));
  assert.ok(client.includes("const FOTUS_PRODUCTION_HOST=window.location.hostname==='catalogo.wwplatform.com.br'"));
  const previewHost = value => /^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\.ww-solar\.pages\.dev$/.test(value);
  assert.equal(previewHost(host),true);
  assert.equal(previewHost(immutableHost),true);
  assert.equal(previewHost('catalogo.wwplatform.com.br'),false);
  assert.equal(previewHost('ww-solar.pages.dev'),false);
  assert.match(client,/items=\[\.\.\.items\.filter\(item=>item\.kind!==['"]kit['"]\),\.\.\.await readFotusPublicSnapshot\(\),\.\.\.approvedFotus30to70\]/);
  assert.match(client,/const approvedFotus30to70=items\.filter\(item=>item\.kind==='kit'&&item\.approved===true&&/);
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
  assert.match(helper,/if\(FOTUS_PUBLIC_CATALOG_HOST\)/);
  assert.doesNotMatch(helper,/delete\s+from|\.delete\(|\.remove\(|\.update\(/i);
  assert.doesNotMatch(helper,/wwsolar_public_catalog_v2\s*\([^)]*\)/i);
  assert.match(client,/async function readPublicCatalog\(\)/);
});

test('produção permite solicitar cotação mediante confirmação',()=>{
 assert.match(client,/FOTUS_PRODUCTION_HOST&&!window.confirm/);
 assert.match(client,/const whatsappUrl='https:\/\/wa.me\//);
});
test('identidade técnica do kit e paginação são preservadas sem busca textual',()=>{
 assert.match(client,/pageSize=60/);
 assert.match(client,/client-pagination/);
 assert.match(client,/displaySku\(p.id\)/);
});

test('composição exige MC4, cabos CC, estrutura e trilhos',()=>{
 assert.ok(fotus.items.every(item=>missingComponents(item).length===0));
});
