const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync('cliente-dev.html','utf8');
const js=fs.readFileSync('cliente-dev.js','utf8');
const out='dist-cliente-dev';
test('área de cliente exige sessão e oferece somente kits; vitrine pública separada não exige login',()=>{
  for(const name of ['id="client-login-form"','id="client-app" hidden','class="catalogue-section"','class="kit-grid client-product-grid"'])
    assert(src.includes(name),name);
  assert(!src.includes('data-kind="piece"'),'a área cliente não oferece peças avulsas');
  assert(!js.includes("kind:'piece',category:'all'"),'a área cliente não consulta peças avulsas');
  const publicPage=fs.readFileSync('index.html','utf8'),publicJs=fs.readFileSync('app.js','utf8');
  assert(publicPage.includes('id="simulador"')&&publicPage.includes('id="kit-grid"'));
  assert(!publicPage.includes('id="client-login-form"')&&!publicPage.includes('id="client-app"'));
  assert(publicJs.includes("fetch('./dados/catalogo-publico.json'"),'vitrine pública usa snapshot permitido');
});
test('build público só contém arquivos permitidos',()=>{
  const files=fs.readdirSync(out).sort();
  const expected=['404.html','_headers','admin','admin-dev.css','admin-dev.html','admin-dev.js','admin.html',
    'cliente-core.js','cliente-dev-config.js','cliente-dev.css','cliente-dev.html',
    'cliente-dev.js','cliente.html','cliente-pwa.js','consumo-core.js','consumo-ui.js','consumo.html','economia-solar-aneel.js',
    'economia-solar-core.js','economia-solar-ecr.js','economia-solar-tarifas.js','economia-solar.html','economia-solar.js','favicon.svg','hero-solar-ww.webp',
    'icons','index.html','legal.css','manifest.webmanifest','padrao-entrada-enel-ce.js','palette-wwsolar.css','privacidade.html',
    'projetos.html','public-header-nav.js','pwa-release.json','simular.html','styles.css','sw.js','termos.html'];
  if(['feat/auditoria-catalogo-dev','release/wwsolar-pecas-v1'].includes(process.env.CF_PAGES_BRANCH)){
    expected.push('dados');
    const dataDir=path.join(out,'dados');
    assert.deepEqual(fs.readdirSync(dataDir),['catalogo-publicacao-v1.json','fotus-candidatos-dev.json','soollar-cc-dev.json','ww-kits-sou-20261219.json'],
      'o build DEV inclui somente o snapshot Fotus explicitamente autorizado');
    const snapshot=JSON.parse(fs.readFileSync(path.join(dataDir,'fotus-candidatos-dev.json'),'utf8'));
    assert.equal(snapshot.count,1219);
    assert.equal(snapshot.items.length,1219);
    assert.ok(snapshot.items.every(item=>item.payload.fixacao!=='Sem estrutura'));
  }
  if(process.env.CF_PAGES_BRANCH==='release/wwsolar-pecas-v1')expected.push('robots.txt','sitemap.xml');
  expected.push(...["ampliacao-gd.webp","artigos-gd.css","artigos-gd.js","artigos.html",
    "bateria-autonomia.js","baterias-solares-ui.js","baterias-solares.html","catalogo-mobile-nav.js",
    "catalogo-precos-mobile.css","cliente-brand-filters.css",
    "cliente-brand-filters.js","cliente-brand-logos.js","economia-solar-hora-certa.js","economia-solar-hora-ui.js",
    "estrutura-icons","tarifa-hora-certa.css","tarifa-hora-certa.html",
    "tarifa-hora-certa.js","ww-platform-logo.png","ww-platform-mark.svg"]);
  if(process.env.CF_PAGES_BRANCH==="release/wwsolar-pecas-v1")
    expected.push("catalogo-soft-nav.css","catalogo-soft-nav.js","hero-solar-mobile.webp","ww-stable-navigation.css","ww-views");
  expected.sort();
  assert.deepEqual(files,expected);
  assert.deepEqual(fs.readFileSync(path.join(out,'public-header-nav.js')),fs.readFileSync('public-header-nav.js'));
  assert.deepEqual(fs.readFileSync(path.join(out,'hero-solar-ww.webp')),fs.readFileSync('hero-solar-ww.webp'));
  for(const p of ['auditoria-fatura.html','auditoria.css','auditoria.js','dados/catalogo-publico.json','dados/pecas-publicas.json','app.js','pecas.html','kit-builder-core.js',
    'admin-composition-core.js','kit-line-commercial-v2.js','kit-line-eight-review.js','kits-admin-dev.html','kits-admin-dev.js','kits-admin-dev.css','montador-dev.html','montador-dev.js',
    'scripts/build-kits-3600-preview.mjs','catalog/preflight-kits-3600-20261115.json','supabase/wwsolar-dev-schema.sql'])
    assert(!fs.existsSync(path.join(out,p)),p+' não deve ir para Pages DEV');
  const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):e.name.endsWith('.map')?[path.join(dir,e.name)]:[]);
  assert.deepEqual(walk(out),[],'o build não deve publicar source maps');
});
test('versão de login não acessa arquivos públicos de preços',()=>{
  for(const name of ['dados/catalogo-publico.json','dados/pecas-publicas.json'])
    assert(!js.includes(name));
  assert(js.includes("from('wwsolar_catalog')"));
});

test('release apresenta URLs limpas e legado redirecionado',()=>{
  const home=fs.readFileSync(path.join(out,'index.html'),'utf8');
  const customer=fs.readFileSync(path.join(out,'cliente.html'),'utf8');
  const admin=fs.readFileSync(path.join(out,'admin.html'),'utf8');
  const oldCustomer=fs.readFileSync(path.join(out,'cliente-dev.html'),'utf8');
  const oldAdmin=fs.readFileSync(path.join(out,'admin-dev.html'),'utf8');
  assert(home.includes('id="client-login-form"')&&home.includes('id="client-app" hidden'));
  assert.equal(home.slice(home.indexOf("<body>")),customer.slice(customer.indexOf("<body>")));
  if(process.env.CF_PAGES_BRANCH==='release/wwsolar-pecas-v1'){
    assert.equal((home.match(/name="robots"/g)||[]).length,1);
    assert(home.includes('name="robots" content="index,follow"'));
  }
  assert.match(home,/id="client-kits-link" aria-current="page">Ver kits/);
  assert(customer.includes('./admin.html')&&!customer.includes('./admin-dev.html'));
  assert(admin.includes('./cliente.html')&&!admin.includes('./cliente-dev.html'));
  assert(oldCustomer.includes('url=./cliente.html'));
  assert(oldAdmin.includes('url=./admin.html'));
  assert(fs.readFileSync(path.join(out,'admin-dev.js'),'utf8').includes("new URL('/admin',location.origin)"));
});

test('limpar carrinho no drawer requer confirmacao e esvazia pelo fluxo persistente',()=>{
  const html=fs.readFileSync('cliente-dev.html','utf8');
  assert(/id="client-drawer-clear"[^>]*disabled>[^<]*Limpar carrinho/.test(html));
  assert(js.includes("$('client-drawer-clear').disabled=S.lines.length===0"));
  assert(js.includes("$('client-drawer-clear').addEventListener('click'"));
  assert(js.includes("window.confirm('Limpar todos os itens do carrinho?"));
  assert(js.includes("void save([],'Carrinho limpo.')"));
});
