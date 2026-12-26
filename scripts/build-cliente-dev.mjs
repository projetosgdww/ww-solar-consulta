import {applyPublicStability,STABILITY_PREVIEW,STABILITY_RELEASE} from './public-experience-stability.mjs';
import { cp, mkdir, rm, writeFile, stat, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { publicCatalogHtml, seoHeaders, seoDiscoveryFiles } from './seo-output-policy.mjs';
import { routes, standalonePage } from './catalog-standalone-routes.mjs';
import { applyStableNavigation } from './dev-stable-navigation.mjs';
import { applyPerformancePreview } from './performance-preview.mjs';
import { applySoftNavigation, SOFT_BRANCH, OFFICIAL_BRANCH } from './catalogo-soft-navigation.mjs';

// A prévia reproduz a saída comercial em domínio de preview sem indexação.
const requestedBranch=process.env.CF_PAGES_BRANCH;
if(requestedBranch===STABILITY_PREVIEW)process.env.CF_PAGES_BRANCH=STABILITY_RELEASE;

execFileSync(process.execPath,['--test','tests/public-experience-stability.test.mjs'],{stdio:'inherit'});

// A geração por kWp e o filtro de kits devem passar nos testes antes do deploy.
execFileSync(process.execPath,['--test','--test-reporter=spec','tests/release-public-audit.test.cjs','tests/public-quote-whatsapp-dev.test.cjs','tests/admin-public-entry-dev.test.cjs','tests/admin-sidebar-layout.test.cjs','tests/sellers-access.test.cjs','tests/area-estimada.test.cjs','tests/cliente-core.test.cjs','tests/kit-line-commercial-v2.test.cjs','tests/kit-line-eight-review.test.cjs','tests/password-setup.test.cjs','tests/fotus-kits-presentation.test.cjs','tests/fotus-public-static-dev.test.cjs','tests/fotus-only-dev-vitrine.test.cjs','tests/projects-standalone.test.cjs','tests/single-cart-panel.test.cjs','tests/project-options-all-kits.test.cjs','tests/catalogo-preco-projeto.test.cjs','tests/project-pricing.test.cjs','tests/header-navigation-right.test.cjs','tests/brand-icon-color.test.cjs','tests/grouped-cart-project.test.cjs','tests/access-whatsapp-login.test.cjs','tests/public-vitrine-preview.test.cjs','tests/quote-project-associations.test.cjs','tests/checkout-commercial-readiness.test.cjs','tests/catalog-only-kits.test.cjs','tests/kit-cards-modelo-aprovado.test.cjs','tests/project-cards-visual.test.cjs','tests/seo-indexacao-local.test.cjs','tests/admin-composition-simple.test.cjs','tests/r2-condicoes-comerciais.test.cjs','tests/pwa-auto-update.test.cjs','tests/consumo-simple.test.cjs','tests/sku-exibicao-inversor.test.cjs','tests/detalhes-kit-ca-modulos.test.cjs','tests/economia-solar-core.test.cjs','tests/economia-solar-ecr.test.cjs','tests/economia-solar-hora-certa.test.cjs','tests/padrao-entrada-enel-ce.test.cjs','tests/auditoria-catalogo-dev.test.cjs','tests/referencia-tarifaria.test.cjs','tests/catalog-standalone-routes.test.cjs','tests/catalog-target-finder.test.cjs','tests/catalog-next-kit.test.cjs','tests/catalog-structure-filters.test.cjs','tests/catalog-structure-visual.test.cjs','tests/christmas-first-card-dev.test.cjs','tests/public-experience-ux.test.cjs','tests/fotus-modal-scroll.test.cjs','tests/artigos-gd.test.js','tests/tarifa-hora-certa.test.cjs','tests/bateria-autonomia.test.cjs','tests/fontes-artigos.test.cjs','tests/performance-preview.test.mjs'],{stdio:'inherit'});

execFileSync(process.execPath,['--check','cliente-dev.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','admin-dev.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','consumo-core.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','consumo-ui.js'],{stdio:'inherit'});
const root=process.cwd();
const out=resolve(root,'dist-cliente-dev');
const allowed=[
  'baterias-solares.html','bateria-autonomia.js','baterias-solares-ui.js','artigos.html','ampliacao-gd.webp','artigos-gd.css','artigos-gd.js','tarifa-hora-certa.html','tarifa-hora-certa.css','tarifa-hora-certa.js',
  'catalogo-precos-mobile.css','catalogo-mobile-nav.js','cliente-brand-logos.js','cliente-brand-filters.js','cliente-brand-filters.css','ww-platform-logo.png',
  'ww-platform-mark.svg',
  'cliente-dev.html','cliente-dev.js','cliente-dev.css','hero-solar-ww.webp','public-header-nav.js','palette-wwsolar.css','cliente-dev-config.js','cliente-pwa.js',
  'cliente-core.js','catalogo-publico.js','consumo-core.js','consumo-ui.js','manifest.webmanifest','sw.js','pwa-release.json','privacidade.html','termos.html','legal.css','admin-dev.html','admin-dev.js','admin-dev.css','styles.css','favicon.svg','economia-solar.html','economia-solar.js','economia-solar-ecr.js','economia-solar-hora-certa.js','economia-solar-hora-ui.js','economia-solar-core.js','economia-solar-tarifas.js','economia-solar-aneel.js','padrao-entrada-enel-ce.js'
];
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const file of allowed){
  const source=resolve(root,file);
  const info=await stat(source);
  if(!info.isFile())throw Error('Arquivo esperado não encontrado: '+file);
  await cp(source,join(out,file));
}
// Miniaturas públicas dos filtros de estrutura.
await mkdir(join(out,'estrutura-icons'),{recursive:true});
for(const id of ['ceramica','fibrocimento','fibrometal','metalica','mini-trilho','laje','solo']){
  await cp(resolve(root,'estrutura-icons',id+'.webp'),join(out,'estrutura-icons',id+'.webp'));
}
const PRICE_BRANCH='feat/preco-projeto-economia-dev-20261225';
if(process.env.CF_PAGES_BRANCH==='release/wwsolar-pecas-v1'||process.env.CF_PAGES_BRANCH===PRICE_BRANCH){
  execFileSync(process.execPath,['--test','tests/catalogo-publicacao.test.mjs'],{stdio:'inherit'});
  execFileSync(process.execPath,['scripts/catalogo-publicacao.mjs',join(out,'dados/catalogo-publicacao-v1.json')],{stdio:'inherit'});
}
// Snapshot público saneado: só é incluído nos dois destinos autorizados.
// O projeto Pages ww-solar vincula a branch oficial ao domínio catalogo.wwplatform.com.br;
// o cliente exige hostname exato para carregar o snapshot. Qualquer outra branch falha fechada.
if(process.env.CF_PAGES_BRANCH==='feat/vitrine-publica-controlada-v1'){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/vitrine-preview.json'),join(out,'dados/vitrine-preview.json'));
}
if(process.env.CF_PAGES_BRANCH==='feat/auditoria-catalogo-dev'){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/fotus-candidatos-dev.json'),join(out,'dados/fotus-candidatos-dev.json'));
}
if(['release/wwsolar-pecas-v1',SOFT_BRANCH,PRICE_BRANCH].includes(process.env.CF_PAGES_BRANCH)){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/fotus-candidatos-dev.json'),join(out,'dados/fotus-candidatos-dev.json'));
  await cp(resolve(root,'dados/soollar-cc-dev.json'),join(out,'dados/soollar-cc-dev.json'));
}
if(process.env.CF_PAGES_BRANCH==='feat/sou-kits-producao-20261219'){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/fotus-candidatos-dev.json'),join(out,'dados/fotus-candidatos-dev.json'));
}
if(['release/wwsolar-pecas-v1','feat/sou-kits-producao-20261219',SOFT_BRANCH,PRICE_BRANCH].includes(process.env.CF_PAGES_BRANCH)){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/ww-kits-sou-20261219.json'),join(out,'dados/ww-kits-sou-20261219.json'));
  execFileSync(process.execPath,['--test','tests/sou-public-catalog.test.cjs'],{stdio:'inherit'});
}
// Snapshot público da mesma vitrine, apenas na prévia de navegação.
if(['feat/nav-estavel-dev-20261219','feat/performance-mobile-dev-20261219','feat/logo-rodape-dev-20261219'].includes(process.env.CF_PAGES_BRANCH)){
  await mkdir(join(out,'dados'),{recursive:true});
  await cp(resolve(root,'dados/fotus-candidatos-dev.json'),join(out,'dados/fotus-candidatos-dev.json'));
  await cp(resolve(root,'dados/ww-kits-sou-20261219.json'),join(out,'dados/ww-kits-sou-20261219.json'));
}
execFileSync(process.execPath,['scripts/generate-wwsolar-icons.mjs'],{stdio:'inherit'});
// URLs comerciais limpas sem mudar IDs internos, scripts ou estilos já homologados.
// O HTML do cliente permanece noindex em qualquer preview. Somente o
// build da branch oficial remove o bloqueio, sem mexer na autenticação.
const branch=process.env.CF_PAGES_BRANCH;
const release=String(process.env.CF_PAGES_COMMIT_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
if(!/^[0-9a-f]{40}$/.test(release))throw Error('Versão do deploy ausente ou inválida');
await writeFile(join(out,'pwa-release.json'),JSON.stringify({version:release})+'\n');
const sourceCustomer=(await readFile(join(out,'cliente-dev.html'),'utf8'))
  .replaceAll('./admin-dev.html','./admin.html')
  .replace('__WW_SOLAR_RELEASE__',release);
const customer=publicCatalogHtml(sourceCustomer,branch);
const admin=(await readFile(join(out,'admin-dev.html'),'utf8'))
  .replaceAll('./cliente-dev.html','./cliente.html')
  .replace('Acesso restrito · DEV','Acesso restrito')
  .replace('<head>','<head><base href="/">');
const adminJs=(await readFile(join(out,'admin-dev.js'),'utf8'))
  .replaceAll("new URL('./cliente-dev.html',window.location.href)","new URL('./cliente.html',window.location.href)");
// Home comercial: manter DOM legado inerte para os controladores compartilhados.
const home=customer
  .replace('id="client-kits-link">','id="client-kits-link" aria-current="page">')
  .replace('<div class="shell client-welcome" id="client-welcome">','<div class="shell client-welcome" id="client-welcome" style="display:none!important" inert hidden>')
  .replace('href="#simulador">Simular meu sistema','href="./simular">Simular meu sistema')
  .replace(/<section\b[^>]*\bid="(?:simulador|consumo|projetos)"[^>]*>/g,tag=>tag.slice(0,-1)+' style="display:none!important" inert hidden>');
// A seção comercial aprovada deve permanecer visível antes do rodapé.
const infoTag=home.match(/<section\b[^>]*\bid="informacoes"[^>]*>/)?.[0];
if(!infoTag||/\b(?:hidden|inert)\b|display\s*:\s*none/i.test(infoTag)||home.indexOf(infoTag)>home.indexOf('<footer class="footer">'))throw Error('Home: condições comerciais ausentes ou ocultas');
await writeFile(join(out,'index.html'),home);
await writeFile(join(out,'cliente.html'),home);
for(const route of Object.keys(routes))await writeFile(join(out,route+'.html'),standalonePage(customer,route));
await writeFile(join(out,'admin.html'),admin);
await mkdir(join(out,'admin'),{recursive:true});
// Caminho dedicado, mesmo shell e autenticação; recursos relativos resolvem na raiz.
await writeFile(join(out,'admin','propostas.html'),admin.replace('<title>WW Solar | Clientes e Pedidos</title>','<title>WW Solar | Propostas</title>'));
await writeFile(join(out,'admin-dev.js'),adminJs);
const redirect=to=>'<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0; url='+to+'"><title>WW Solar</title></head><body><p><a href="'+to+'">Continuar para o WW Solar</a></p></body></html>\\n';
await writeFile(join(out,'cliente-dev.html'),redirect('./cliente.html'));
await writeFile(join(out,'admin-dev.html'),redirect('./admin.html'));
await writeFile(join(out,'404.html'),
  '<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="robots" content="noindex,nofollow"><title>Página não encontrada</title></head><body><h1>Página não encontrada</h1><p><a href="/">Abrir WW Solar</a></p></body></html>\\n');
// Política de robôs é testada para releases e previews; nenhum snapshot
// interno, preço de fornecedor, painel privado ou kit não aprovado é exposto.
await writeFile(join(out,'_headers'),seoHeaders(branch));
for(const [file,body] of Object.entries(seoDiscoveryFiles(branch))){
  await writeFile(join(out,file),body);
}
await applyStableNavigation(out,[SOFT_BRANCH,PRICE_BRANCH].includes(branch)?'release/wwsolar-pecas-v1':branch);
await applyPerformancePreview(out,branch===PRICE_BRANCH?OFFICIAL_BRANCH:branch);
if([SOFT_BRANCH,OFFICIAL_BRANCH,PRICE_BRANCH].includes(branch)){
  execFileSync(process.execPath,['--test','tests/catalogo-soft-navigation.test.mjs'],{stdio:'inherit'});
  await applySoftNavigation(out,branch===PRICE_BRANCH?OFFICIAL_BRANCH:branch);
}
console.log('Build V1 isolado concluído; nenhum arquivo consolidado privado foi copiado.');






// A prévia usa a mesma vitrine publicada, mantendo noindex e o fluxo DEV.
if(branch===PRICE_BRANCH){
  for(const page of ['index','cliente','simular','projetos','consumo','economia-solar','artigos']){
    const file=join(out,page+'.html');
    const html=await readFile(file,'utf8');
    await writeFile(file,html.replace('<html lang="pt-BR"','<html lang="pt-BR" data-ww-published-catalog="1"'));
  }
}


await applyPublicStability(out,requestedBranch);
if(requestedBranch===STABILITY_PREVIEW){
  for(const page of ['index','cliente','simular','artigos','economia-solar','projetos','consumo']){
    const file=join(out,page+'.html');
    let html=await readFile(file,'utf8');
    html=html.replace('<html lang="pt-BR"','<html lang="pt-BR" data-ww-published-catalog="1"')
      .replaceAll('<meta name="robots" content="index,follow">','<meta name="robots" content="noindex,nofollow">');
    await writeFile(file,html);
  }
  await writeFile(join(out,'_headers'),seoHeaders(STABILITY_PREVIEW));
}
