import {execFileSync} from 'node:child_process';
import {mkdir,rm,copyFile,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {buildTechnicalWorker} from './build-worker.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const repo=await (async()=>{try{await readFile(join(here,'tests/technical-analysis-core.test.mjs'));return here;}catch{return join(here,'..');}})();
const branch=process.env.CF_PAGES_BRANCH;
const stagingOfficial=branch==='feat/vendedores-propostas-servico';
const modalPreview=branch==='feat/modais-viewport-dev-20261220';
const official=branch==='release/wwsolar-propostas'||stagingOfficial||modalPreview;
if(!official&&!['feat/wwsolar-analise-tecnica-dev','feat/propostas-conteudo-dev','feat/mppt-multi-inversor-dev-20261219','feat/mppt-marcas-30kw-dev-20261220','feat/rda-multi-inversores-dev-20261220'].includes(branch))throw Error('Branch de propostas não autorizada');
execFileSync(process.execPath,['--test','tests/dialog-viewport.test.mjs','tests/public-kit-catalog.test.mjs','tests/fotus-catalog-sync.test.mjs','tests/technical-analysis-core.test.mjs','tests/technical-analysis-share.test.mjs','tests/technical-analysis-history.test.mjs','tests/technical-analysis-sellers.test.mjs','tests/technical-analysis-area.test.mjs','tests/technical-analysis-demo.test.mjs','tests/technical-analysis-extras.test.mjs','tests/technical-analysis-quote.test.mjs','tests/technical-analysis-import.test.mjs','tests/technical-analysis-detailed.test.mjs','tests/technical-analysis-modes.test.mjs','tests/technical-analysis-customer.test.mjs','tests/technical-analysis-api.test.mjs','tests/technical-analysis-ceara.test.mjs','tests/technical-analysis-diagram.test.mjs','tests/technical-analysis-structures.test.mjs','tests/technical-analysis-readiness.test.mjs','tests/technical-analysis-module-models.test.mjs','tests/technical-analysis-generation-insights.test.mjs'],{cwd:repo,stdio:'inherit'});
for(const file of ['dialog-viewport.mjs','public-kit-catalog.mjs','core.mjs','share-core.mjs','quote-core.mjs','catalog-import.mjs','ceara-municipios.mjs','municipal-irradiance.mjs','module-identification.mjs','generation-insights.mjs','electrical-profiles.mjs','auto-engineering.mjs','wiring-diagram-model.mjs','wiring-visual.mjs','structure-engineering.mjs','fotus-composition-evidence.mjs','kit-readiness.mjs','technical-inventory.mjs','report-modal.mjs','customer-technical.mjs','single-quote-demo.mjs','share-client.mjs','preview-entry.mjs','admin-entry.mjs','report-entry.mjs','share-service.mjs'])execFileSync(process.execPath,['--check',join(here,file)],{stdio:'inherit'});
const out=join(here,'dist-preview');await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const file of ['dialog-viewport.mjs','fotus-catalog.mjs','public-kit-catalog.mjs','admin-demo.css','core.mjs','share-core.mjs','quote-core.mjs','catalog-import.mjs','ceara-municipios.mjs','municipal-irradiance.mjs','module-identification.mjs','generation-insights.mjs','electrical-profiles.mjs','auto-engineering.mjs','wiring-diagram-model.mjs','wiring-visual.mjs','structure-engineering.mjs','fotus-composition-evidence.mjs','kit-readiness.mjs','technical-inventory.mjs','report-modal.mjs','customer-technical.mjs','single-quote-demo.mjs','share-client.mjs','preview.css','admin-entry.mjs','report-entry.mjs'])await copyFile(join(here,file),join(out,file));
await copyFile(join(here,'report.html'),join(out,'report.html'));
await copyFile(join(repo,'padrao-entrada-enel-ce.js'),join(out,'padrao-entrada-enel-ce.js'));
if(official){
 execFileSync(process.execPath,['--check',join(here,'integracao-entry.mjs')],{stdio:'inherit'});
 for(const file of ['integracao.html','integracao-entry.mjs'])await copyFile(join(here,file),join(out,file));
 const admin=(await readFile(join(here,'technical-admin.html'),'utf8'))
  .replace('Análise Técnica — Homologação','Emissão de propostas')
  .replace('SUPER ADMIN · DEV','ADMINISTRAÇÃO · PROPOSTAS')
  .replace('Super Admin / Análise Técnica','WW Solar / Propostas')
  .replace(/<div class="preview-notice"[^>]*>.*?<\/div>/,
   '<div class="preview-notice" role="note"><strong>Propostas de equipamentos no Ceará.</strong> Selecione o kit, o cliente e uma cidade atendida. Use o link individual para enviar a proposta.</div>')
  .replace('Protótipo de homologação · Não é proposta comercial','Emissão de propostas comerciais');
 await writeFile(join(out,'admin.html'),admin);
 await writeFile(join(out,'index.html'),'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=https://catalogo.wwplatform.com.br/admin"><title>WW Solar | Painel comercial</title></head><body><p>Abra as propostas no <a href="https://catalogo.wwplatform.com.br/admin">painel comercial da WW Solar</a>.</p></body></html>');
}else{
 for(const file of ['multi-inversores.html','multi-inversores.mjs'])await copyFile(join(here,file),join(out,file));
 await copyFile(join(here,'preview-entry.mjs'),join(out,'preview-entry.mjs'));
 await copyFile(join(here,'preview.html'),join(out,'index.html'));
 await copyFile(join(here,'technical-admin.html'),join(out,'admin.html'));
}
const worker=await buildTechnicalWorker(here,{official});
const mod=await import('data:text/javascript;base64,'+Buffer.from(worker).toString('base64'));
const env={TECHNICAL_DB:{prepare:()=>({first:async()=>({ok:1})})},CATALOG_PUBLISHABLE_KEY:'test'};
const probe=await mod.default.fetch(new Request('https://dev.example/api/technical-health'),env);
if(probe.status!==200||!(await probe.json()).database)throw Error('Worker health probe failed');
const unauthorized=await mod.default.fetch(new Request('https://dev.example/api/technical-share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'session'})}),env);
if(unauthorized.status!==401)throw Error('Worker authorization probe failed');
await writeFile(join(out,'_worker.js'),worker);
await writeFile(join(out,'_routes.json'),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
console.log('Worker explicit routing checks passed.');
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://drutoqwkjzdsirqthdux.supabase.co; base-uri 'none'; form-action 'none'; frame-ancestors ";
const standaloneHeaders="/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Content-Security-Policy: "+csp+"'none'\n";
const allowedFrameAncestors=modalPreview?'https://catalogo.wwplatform.com.br https://feat-modais-catalogo-viewport-dev-20261220.ww-solar.pages.dev':stagingOfficial?'https://catalogo.wwplatform.com.br https://feat-vendedores-propostas-pa.ww-solar.pages.dev':'https://catalogo.wwplatform.com.br';
const integrationHeaders=official?['/integracao','/integracao.html'].map(path=>path+"\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: "+csp+allowedFrameAncestors+"\n").join('\n'):'';
await writeFile(join(out,'_headers'),standaloneHeaders+integrationHeaders);
if(modalPreview){
 for(const file of ['modal-demo.html','modal-demo.mjs','modal-demo-frame.html','modal-demo-frame.mjs'])
  await copyFile(join(here,file),join(out,file));
 const demoHeaders=["/modal-demo","/modal-demo.html"].map(path=>path+"\n  ! Content-Security-Policy\n  Content-Security-Policy: "+csp+"'none'; frame-src 'self'\n").join("")+
  ["/modal-demo-frame","/modal-demo-frame.html"].map(path=>path+"\n  ! X-Frame-Options\n  ! Content-Security-Policy\n  Content-Security-Policy: "+csp+"'self'\n").join("");
 await writeFile(join(out,'_headers'),standaloneHeaders+integrationHeaders+demoHeaders);
}
await writeFile(join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(join(out,'404.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Não encontrado</title><h1>Página não encontrada</h1><a href="/">Voltar</a></html>');
console.log(official?'Propostas comerciais: emissão exige autorização, preço e versão aprovados no catálogo; alertas técnicos permanecem visíveis.':'DEV: visualizador temporário e API isolada; emissão exige autorização.');
