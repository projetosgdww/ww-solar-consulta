(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const C=window.WWSolarClienteCore, cfg=window.WWSOLAR_CLIENTE_CONFIG||{};
  // O layout aprovado é permanente em todos os cards; só os adornos são sazonais.
  // Tema temporário: Natal de 16 a 25 de dezembro (horário local do visitante).
  // Desativa automaticamente a decoração em 26/12; o layout permanente continua ativo.
  const DEV_CHRISTMAS_CARD_TEST=(()=>{const now=new Date();return now.getMonth()===11&&now.getDate()>=16&&now.getDate()<=25;})();
  const S={db:null,user:null,admin:false,catalog:[],lines:[],kind:'kit',category:'all',query:'',page:0,target:200,cartUpdatedAt:null,cartInvalid:false,saveQueue:Promise.resolve(),timer:null,toastTimer:null,drawerOpen:false,expiryNotified:false,checkoutPending:false,orderKey:null,recoveryMode:false,pendingProductId:null};
  // Piloto público restrito à branch DEV; nenhuma alteração no PROD.
  // Gate de preview: permite o alias da branch e os deployments imutáveis de 8 hex do mesmo Pages.
  // A aplicação permanece no DEV; o domínio oficial continua com o fluxo existente.
  const PROJECT_BUNDLE_PREVIEW=window.location.hostname==='feat-projeto-incluso-dev-20261223.ww-solar.pages.dev' ||
    ((window.location.hostname==='localhost'||window.location.hostname==='127.0.0.1')&&new URLSearchParams(window.location.search).has('projeto_preview'));
  const FOTUS_DEV_PREVIEW_HOST=PROJECT_BUNDLE_PREVIEW||/^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\.ww-solar\.pages\.dev$/.test(window.location.hostname);
  const FOTUS_PRODUCTION_HOST=window.location.hostname==='catalogo.wwplatform.com.br';
  const FOTUS_PUBLIC_CATALOG_HOST=FOTUS_DEV_PREVIEW_HOST||FOTUS_PRODUCTION_HOST;
  const GUEST_QUOTE_MODE=cfg.publicQuoteEnabled===true && (FOTUS_DEV_PREVIEW_HOST || /(^localhost$|^127\.0\.0\.1$|(^|\.)ww-solar-composicao-dev\.pages\.dev$|(^|\.)ww-solar-economia-dev\.pages\.dev$|^catalogo\.wwplatform\.com\.br$)/.test(window.location.hostname));
  const dedicatedRoute=document.body.dataset.clientRoute||'';
  function openCatalogForTarget(target,sku){
    const url=new URL('./',window.location.href);
    url.searchParams.set('economia_kwh',String(Math.round(target)));
    if(sku)url.searchParams.set('economia_sku',sku);
    url.hash='catalogo';window.location.assign(url.href);
  }
  const GUEST_CART_KEY=PROJECT_BUNDLE_PREVIEW?'wwsolar:project-preview:v1':'wwsolar:guest-quote:v1';
  function loadGuestCart(){
    try{
      const raw=window.localStorage.getItem(GUEST_CART_KEY);
      if(!raw)return {lines:[],updatedAt:null};
      const saved=JSON.parse(raw);
      return {lines:C.cleanLines(saved.lines||[]),
        updatedAt:typeof saved.updatedAt==='string'?saved.updatedAt:null};
    }catch(_){return {lines:[],updatedAt:null};}
  }
  function storeGuestCart(){
    try{window.localStorage.setItem(GUEST_CART_KEY,JSON.stringify({
      lines:S.lines,updatedAt:S.cartUpdatedAt
    }));return true;}catch(_){return false;}
  }
  const status=(m,id='client-action-status')=>{$(id).textContent=m;};
  const show=(id,visible)=>{$(id).hidden=!visible;};
  function setMobileNavigation(open,returnFocus=false){
    const toggle=$('client-mobile-nav-trigger'),nav=$('client-nav');
    if(!toggle||!nav)return;
    const isMobile=window.matchMedia?.('(max-width: 1100px)').matches===true;
    const expanded=Boolean(open&&isMobile&&!nav.hidden);
    nav.classList.toggle('ww-mobile-nav-open',expanded);
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('aria-label',expanded?'Fechar navegação do catálogo':'Abrir navegação do catálogo');
    if(returnFocus)toggle.focus();
  }
  function showPrimaryNavigation(visible){
    if(document.documentElement.dataset.wwStableNavigation==='1')visible=true;
    show('client-nav',visible);
    show('client-mobile-nav-trigger',visible);
    if(!visible)setMobileNavigation(false);
  }
  const euro = v => C.money(v);
  function el(tag,text,cls){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=String(text);
    if(cls)node.className=cls;
    return node;
  }
  function btn(text,fn,cls='button button-outline'){
    const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;
  }
  const configOK=()=>/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.supabaseUrl||'')
     && /^(sb_publishable_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9._-]+)$/.test(cfg.publishableKey||'')
     && /^55\d{10,11}$/.test(cfg.whatsapp||'');
  // A vitrine oficial vende kits geradores; serviços PRJ-B continuam opcionais.
  // As peças avulsas permanecem no banco para o montador interno, jamais no checkout.
  const isSoollarReviewed=p=>p?.id==='WW-SOO-FOR-07'&&p?.payload?.statusHomologacao==='COMPOSICAO_CONFERIDA';
  const isSoollarDraft=p=>p?.payload?.statusHomologacao==='CANDIDATO_SOO_CC'||isSoollarReviewed(p);
  const quotableProduct=p=>!isSoollarDraft(p)&&(p?.kind==='kit' ||
    (p?.kind==='piece'&&p?.payload?.categoria==='projetos'&&/^PRJ-B-/.test(p.id)));
  const recommendableKit=p=>p?.kind==='kit'&&(quotableProduct(p)||isSoollarReviewed(p));
  function isFotusCandidate(p){return p?.payload?.statusHomologacao==='CANDIDATO_STC';}
  function isProductionFotusCandidate(p){return FOTUS_PRODUCTION_HOST&&isFotusCandidate(p);}
  function available(){return S.catalog.filter(p=>p.active===true&&Number(p.price)>0&&(((p.approved===true||isFotusCandidate(p))&&quotableProduct(p))||isSoollarDraft(p)));}
  // O mesmo título/geração pode corresponder a inversores de fabricantes ou potências diferentes.
  // O SKU é a fonte da identidade comercial da composição selecionada.
  // Só o rótulo público muda: ID canônico permanece nos pedidos e na base.
  function displaySku(id){
    const reference=C.publicKitCode(id);
    if(reference!==String(id||''))return reference;
    const match=/^FOTUS-(\d+)-([A-Z0-9]+)-([0-9]+(?:P[0-9]+)?(?:X[0-9]+)?)$/.exec(String(id||''));
    if(!match)return String(id||'');
    const [,panelWp,rawBrand,rawPower]=match;
    const brand=rawBrand==='TSUN'?'TSUNESS':rawBrand;
    const power=rawPower.replace(/X(\d+)$/,(_,n)=>'X'+n).replace(/P/g,',');
    return brand+'-'+power+'KW-'+panelWp;
  }
  function kitVariantLabel(kit){
    if(!kit||kit.kind!=='kit')return '';
    const inverter=typeof kit.payload?.inversor==='string'?kit.payload.inversor.trim():'';
    return (inverter?'Inversor: '+inverter+' · ':'')+'SKU: '+displaySku(kit.id);
  }
  async function authorized(user){
    if(user?.app_metadata?.wwsolar_role==='admin')return true;
    const {data,error}=await S.db.from('wwsolar_client_access')
      .select('active').eq('user_id',user.id).maybeSingle();
    return !error&&data?.active===true;
  }
  function showPasswordSetup(mode){
    show('client-entry',true);show('client-login',false);show('client-password-setup',true);
    show('client-app',false);showPrimaryNavigation(false);show('client-cart-top',false);
    show('client-logout',false);show('client-login-open',false);show('client-preview-disclaimer',false);
    S.recoveryMode=mode==='recovery';
    $('client-password-setup-title').textContent=S.recoveryMode?'Defina uma nova senha':'Crie sua senha pessoal';
    $('client-password-setup-description').textContent=S.recoveryMode
      ?'Escolha uma senha pessoal para recuperar o acesso à sua conta.'
      :'Antes de utilizar o catálogo, substitua a senha temporária por uma senha pessoal.';
    $('client-new-password').value='';$('client-confirm-password').value='';
    status('','client-password-setup-status');
  }
  function showLogin(){
    show('client-entry',true);show('client-login',true);show('client-password-setup',false);
    show('client-app',false);showPrimaryNavigation(false);show('client-cart-top',false);
    show('client-logout',false);show('client-login-open',false);show('client-preview-disclaimer',false);
    show('client-back-to-catalog',!S.user&&S.catalog.length>0);
  }
  // A vitrine só recebe os campos comerciais explicitamente públicos.
  // A RPC comercial foi ativada no Supabase; a tabela original permanece protegida.
  // Snapshot apenas para falhas temporárias na prévia DEV; produção falha fechada.
  const PUBLIC_KIT_FIELDS=['potenciaKwp','faixaGeracaoKwh','geracaoMensalKwh',
    'freteInclusoParaCaninde','prazoEntregaDiasUteis','prazoAdicionalDiasUteis','placas','moduloWp','moduloFabricante','inversor','tipoRede','fixacao','componentesIncluidos','statusHomologacao'];
  const PUBLIC_CATEGORIES=new Set(['projetos']);
  const PREVIEW_HOST=PROJECT_BUNDLE_PREVIEW||/(^localhost$|^127\.0\.0\.1$|^[a-f0-9]{8}\.ww-solar\.pages\.dev$|^feat-auditoria-catalogo-dev\.ww-solar\.pages\.dev$)/.test(window.location.hostname);
  function validatePublicItems(rows,max=200,allowHomologationCandidates=false){
    if(!Array.isArray(rows)||rows.length===0||rows.length>max)
      throw Error('Resposta pública inválida');
    const ids=new Set(),clean=[];
    for(const item of rows){
      if(!item||typeof item.id!=='string'||!/^[-A-Za-z0-9]+$/.test(item.id)||
         !['kit','piece'].includes(item.kind)||typeof item.title!=='string'||
         item.title.length>300||item.active!==true||
         (item.approved!==true&&!(allowHomologationCandidates&&item.approved===false&&item.payload?.statusHomologacao==='CANDIDATO_STC'))||
         !Number.isFinite(Number(item.price))||Number(item.price)<=0||
         ids.has(item.id))throw Error('Registro público não autorizado');
      // Compatibilidade durante o corte: ignora peças que possam vir de cache/RPC legado.
      if(item.kind==='piece'&&item.payload?.categoria!=='projetos')continue;
      if(item.kind==='piece'&&(
         !PUBLIC_CATEGORIES.has(item.payload?.categoria)||
         (item.payload.categoria==='projetos'&&!/^PRJ-B-/.test(item.id))
      ))throw Error('Serviço fora da vitrine permitida');
      if(item.kind==='kit'&&!/^([A-Z0-9]+-)/.test(item.id))
        throw Error('Kit com identificação inesperada');
      ids.add(item.id);
      const payload={};
      if(item.kind==='kit'){
        for(const field of PUBLIC_KIT_FIELDS){
          if(Object.prototype.hasOwnProperty.call(item.payload||{},field))
            payload[field]=item.payload[field];
        }
      }else payload.categoria=item.payload.categoria;
      clean.push({
        id:item.id,kind:item.kind,title:item.title,
        price:Number(item.price),payload,active:true,approved:item.approved===true
      });
    }
    return clean;
  }
  async function readPublicCatalog(){
    if(!S.db)throw Error('Conexão não configurada');
    const {data,error}=GUEST_QUOTE_MODE
      ?await S.db.rpc('wwsolar_public_catalog_v2')
      :await S.db.rpc('wwsolar_public_catalog');
    if(error)throw error;
    return validatePublicItems(data);
  }
  // Retorna apenas dados técnicos aprovados para demonstração no DEV.
  // O catálogo comercial e seus preços continuam vindo da RPC pública original.
  const TECH_FIELDS=['placas','moduloWp','moduloFabricante','tipoModulo',
    'inversor','tipoRede','fixacao','componentesIncluidos'];
  async function enrichDevKitDetails(items){
    if(!GUEST_QUOTE_MODE)return items;
    const {data,error}=await S.db.rpc('wwsolar_public_kit_details_dev');
    if(error||!Array.isArray(data))throw Error('Detalhes técnicos DEV indisponíveis');
    const details=new Map();
    for(const item of data){
      if(!item||typeof item.id!=='string'||!/^[-A-Za-z0-9]+$/.test(item.id)||
         !item.details||typeof item.details!=='object'||Array.isArray(item.details)||
         details.has(item.id))throw Error('Detalhes técnicos inválidos');
      const technical={};
      for(const field of TECH_FIELDS){
        const value=item.details[field];
        if(value===undefined||value===null)continue;
        if(field==='componentesIncluidos'){
          if(!Array.isArray(value)||value.length>45||
             value.some(v=>typeof v!=='string'||v.length>250))throw Error('Composição inválida');
          technical[field]=value;
        }else if(field==='placas'||field==='moduloWp'){
          if(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>5000)throw Error('Quantidade inválida');
          technical[field]=Number(value);
        }else{
          if(typeof value!=='string'||value.length>600)throw Error('Campo técnico inválido');
          technical[field]=value;
        }
      }
      details.set(item.id,technical);
    }
    return items.map(item=>item.kind!=='kit'?item:{
      ...item,payload:{...item.payload,...(details.get(item.id)||{})}
    });
  }
  async function readPreviewSnapshot(){
    const response=await fetch('./dados/vitrine-preview.json',{cache:'no-store'});
    if(!response.ok)throw Error('Vitrine de prévia indisponível');
    const snapshot=await response.json();
    if(snapshot.previewOnly!==true)throw Error('Snapshot não autorizado');
    return {items:validatePublicItems(snapshot.items),date:snapshot.generatedOn||'16/11/2026'};
  }
  async function readFotusPublicSnapshot(){
    if(!FOTUS_PUBLIC_CATALOG_HOST)return [];
    const response=await fetch('./dados/fotus-candidatos-dev.json',{cache:'no-store'});
    if(!response.ok)throw Error('Snapshot público Fotus indisponível');
    const body=await response.json();
    return validatePublicItems(C.fotusSnapshotItems(body),3000,true);
  }
  async function readSouPublicSnapshot(){
    if(!FOTUS_PUBLIC_CATALOG_HOST)return [];
    const response=await fetch('./dados/ww-kits-sou-20261219.json',{cache:'no-store'});
    if(!response.ok){
      if(!FOTUS_PRODUCTION_HOST)return [];
      throw Error('Snapshot público de kits indisponível');
    }
    return validatePublicItems(C.souSnapshotItems(await response.json()),3000,true);
  }
  async function readSoollarSnapshot(){
    try{
      const response=await fetch('./dados/soollar-cc-dev.json',{cache:'no-store'});
      if(!response.ok)throw Error('Prévia Soollar indisponível');
      const body=await response.json();
      if(body.status!=='HOMOLOGACAO_SOO'||!Array.isArray(body.items)||body.items.length!==20)throw Error('Prévia Soollar inválida');
      const ids=new Set();
      for(const p of body.items){
        if(!/^WW-SOO-FOR-\d{2}$/.test(p.id)||ids.has(p.id)||p.kind!=='kit'||p.active!==true||p.approved!==false||
          !isSoollarDraft(p)||!Number.isFinite(p.price)||p.price<=0||!Number.isInteger(p.payload.placas)||p.payload.placas<=0||
          Math.abs(p.payload.potenciaKwp-p.payload.placas*p.payload.moduloWp/1000)>0.001)throw Error('Kit Soollar inválido');
        ids.add(p.id);
      }
      return body.items;
    }catch(error){console.warn('Prévia Soollar indisponível',error);return [];}
  }
  async function readPublishedCatalogManifest(){
    const response=await fetch('./dados/catalogo-publicacao-v1.json',{cache:'no-store'});
    if(!response.ok)throw Error('Catálogo publicado indisponível');
    const manifest=await response.json();
    if(manifest.version!==1||!Array.isArray(manifest.groups)||typeof manifest.databaseIdPattern!=='string')
      throw Error('Publicação inválida');
    const {data:codes,error:codesError}=await S.db.rpc('wwsolar_public_kit_codes');
    if(codesError)throw Error('Códigos WW indisponíveis');
    C.registerKitCodes(codes);
    const snapshots=[];
    for(const group of manifest.groups){
      if(group.type==='fotus'||group.type==='sou'){
        const body={status:group.status,count:group.count,items:group.items};
        const rows=group.type==='sou'?C.souSnapshotItems(body):C.fotusSnapshotItems(body);
        snapshots.push(...validatePublicItems(rows,3000,true));
      }else if(group.type==='soollar'){
        if(group.status!=='HOMOLOGACAO_SOO'||!Array.isArray(group.items)||group.items.length!==group.count)
          throw Error('Publicação Soollar inválida');
        for(const p of group.items){
          if(!/^WW-SOO-FOR-\d{2}$/.test(p.id)||p.kind!=='kit'||p.active!==true||p.approved!==false||
            !isSoollarDraft(p)||!Number.isFinite(p.price)||p.price<=0||
            !Number.isSafeInteger(p.payload?.placas)||p.payload.placas<1)
            throw Error('Kit Soollar inválido');
        }
        snapshots.push(...group.items);
      }else throw Error('Origem de publicação desconhecida');
    }
    if(snapshots.length!==manifest.count||new Set(snapshots.map(p=>p.id)).size!==snapshots.length)
      throw Error('Publicação duplicada ou incompleta');
    return {snapshots,databaseRule:new RegExp(manifest.databaseIdPattern)};
  }
  async function publicGuestCatalog(items){
    const catalog=await loadPublicGuestCatalog(items);
    return PROJECT_BUNDLE_PREVIEW?C.applyProjectBundlesPreview(catalog):catalog;
  }
  async function loadPublicGuestCatalog(items){
    if(!GUEST_QUOTE_MODE)return items;
    if(FOTUS_PRODUCTION_HOST||PROJECT_BUNDLE_PREVIEW){
      const {snapshots,databaseRule}=await readPublishedCatalogManifest();
      const published=items.filter(item=>item.kind==='kit'&&item.approved===true&&databaseRule.test(item.id));
      const merged=[...items.filter(item=>item.kind!=='kit'),...snapshots,...published];
      if(new Set(merged.map(p=>p.id)).size!==merged.length)throw Error('Kit publicado duplicado');
      const enriched=await enrichDevKitDetails(merged);
      // Kits comerciais adicionais exigem os mesmos componentes explícitos dos snapshots.
      const publishedIds=new Set(published.map(item=>item.id));
      return enriched.filter(item=>!publishedIds.has(item.id)||C.missingComponents(item).length===0);
    }
    if(FOTUS_PUBLIC_CATALOG_HOST){
      // Nos destinos autorizados, manter serviços e itens não-kit, retirar os kits antigos
      // da vitrine e acrescentar somente o snapshot Fotus explicitamente allowlisted.
      const approvedFotus30to70=items.filter(item=>item.kind==='kit'&&item.approved===true&&
        /^WW-FOTUS-(30-40|40-50|50-60|60-70)-(CERAMICA|SOLO)-\d{2}$/.test(item.id));
      items=[...items.filter(item=>item.kind!=='kit'),...await readFotusPublicSnapshot(),...approvedFotus30to70];
      items=[...items,...await readSouPublicSnapshot(),...await readSoollarSnapshot()];
    }
    return enrichDevKitDetails(items);
  }
  async function showPublicCatalog(){
    let publicItems,source='rpc',snapshotDate='';
    try{publicItems=await readPublicCatalog();}
    catch(error){
      // O snapshot só pode ser usado nas prévias e nos testes locais.
      // No domínio oficial, falhar fechado é mais seguro do que anunciar valores antigos.
      if(!PREVIEW_HOST)throw error;
      const snapshot=await readPreviewSnapshot();
      publicItems=snapshot.items;source='snapshot';snapshotDate=snapshot.date;
    }
    publicItems=await publicGuestCatalog(publicItems);
    const guest=GUEST_QUOTE_MODE?loadGuestCart():{lines:[],updatedAt:null};
    S.user=null;S.admin=false;S.catalog=publicItems;
    S.lines=guest.lines;S.cartUpdatedAt=guest.updatedAt;
    show('client-entry',false);show('client-app',true);showPrimaryNavigation(true);
    show('client-cart-top',GUEST_QUOTE_MODE);show('client-admin-link',false);
    show('client-logout',false);show('client-login-open',!GUEST_QUOTE_MODE);
    show('client-preview-disclaimer',PREVIEW_HOST);
    if(PREVIEW_HOST)$('client-preview-disclaimer').textContent=source==='snapshot'
      ?'Prévia DEV · preços de '+snapshotDate+' (não atualizados em tempo real). Confirme os valores antes de solicitar cotação.'
      :'Prévia DEV · preços públicos consultados no Supabase. Cotação sujeita à confirmação.';
    $('client-identity').textContent=GUEST_QUOTE_MODE?
      'Consulte kits, adicione à cotação e solicite atendimento sem cadastro.':
      'Consulte preços livremente. Para detalhes completos e cotação, entre na sua conta.';
    renderAll();
    if(GUEST_QUOTE_MODE&&!S.timer)S.timer=setInterval(updateClock,1000);
  }
  function requestLoginFor(id){
    S.pendingProductId=id||null;
    showLogin();
    status('Entre na sua conta para consultar detalhes e solicitar cotação. Ainda não tem acesso? Solicite pelo WhatsApp abaixo.','client-login-status');
    window.scrollTo({top:0,behavior:'smooth'});
    $('client-email').focus({preventScroll:true});
  }
  async function enter(user){
    if(!(await authorized(user))){
      await S.db.auth.signOut();
      S.user=null;S.catalog=[];S.lines=[];
      try{
        await showPublicCatalog();
        $('client-identity').textContent='Seu acesso está suspenso. Você pode consultar a vitrine; solicite orientação à WW Solar para fazer uma cotação.';
      }catch(_){
        showLogin();
        status('Acesso não autorizado ou suspenso. Entre em contato com a WW Solar.','client-login-status');
      }
      return;
    }
    if(S.recoveryMode||user.app_metadata?.wwsolar_password_change_required===true){
      S.user=user;
      showPasswordSetup(S.recoveryMode?'recovery':'first');
      return;
    }
    try{
      const {data,error}=await S.db.from('wwsolar_catalog')
        .select('id,kind,title,price,payload,active,approved')
        .eq('active',true).eq('approved',true).order('title');
      if(error)throw error;
      const {data:cart,error:cartError}=await S.db.from('wwsolar_carts')
        .select('lines,updated_at').eq('user_id',user.id).maybeSingle();
      if(cartError)throw cartError;
      S.user=user;S.admin=user.app_metadata?.wwsolar_role==='admin';
      S.catalog=data||[];S.lines=C.cleanLines(cart?.lines||[]);S.cartUpdatedAt=cart?.updated_at||null;
      show('client-entry',false);show('client-app',true);showPrimaryNavigation(true);show('client-cart-top',true);
      show('client-admin-link',S.admin);
      show('client-logout',true);show('client-login-open',false);show('client-preview-disclaimer',false);
      $('client-identity').textContent=user.email||'Conta autorizada';
      renderAll();
      if(S.pendingProductId){
        const requested=S.pendingProductId;S.pendingProductId=null;
        if(requested.startsWith('PRJ-B-')){
          document.getElementById('projetos')?.scrollIntoView({behavior:'smooth'});
        }else{
          const product=available().find(p=>p.id===requested);
          setKind(product?.kind==='kit'?'kit':'piece');
          const returned=Array.from($('client-product-grid').children)
            .find(node=>node.dataset.productId===requested);
          if(returned){
            returned.classList.add('client-returned-item');
            returned.scrollIntoView({behavior:'smooth',block:'center'});
          }else document.getElementById('catalogo')?.scrollIntoView({behavior:'smooth'});
        }
      }
      if(S.timer)clearInterval(S.timer);
      S.timer=setInterval(updateClock,1000);
    }catch(e){
      S.user=null;S.catalog=[];S.lines=[];
      await S.db.auth.signOut();
      showLogin();
      status('Não foi possível carregar os produtos. Solicite atendimento.','client-login-status');
    }
  }
  async function showStableNavigationPreview(){
    // A prévia usa apenas os snapshots públicos já autorizados.
    const connect=()=>{
      if(!S.db&&configOK()&&window.supabase?.createClient){
        S.db=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,
          {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      }
    };
    connect();window.addEventListener('ww-supabase-ready',connect,{once:true});
    show('client-app',true);showPrimaryNavigation(true);show('client-cart-top',true);
    show('client-entry',false);show('client-preview-disclaimer',true);
    $('client-preview-disclaimer').textContent='Prévia DEV · catálogo público de referência. Preços sujeitos à confirmação.';
    const guest=loadGuestCart();S.lines=guest.lines;S.cartUpdatedAt=guest.updatedAt;
    try{
      const [fotus,sou,soolar]=await Promise.all([readFotusPublicSnapshot(),readSouPublicSnapshot(),readSoollarSnapshot()]);
      S.catalog=[...fotus,...sou,...soolar];S.user=null;S.admin=false;
      renderAll();
      if(!S.timer)S.timer=setInterval(updateClock,1000);
    }catch(_){
      $('client-product-grid').textContent='Não foi possível carregar os kits da prévia. Recarregue a página para tentar novamente.';
    }
  }
  async function init(){
    if(document.documentElement.dataset.wwStableNavigation==='1'&&PREVIEW_HOST&&GUEST_QUOTE_MODE){
      await showStableNavigationPreview();return;
    }
    if(!configOK()||!window.supabase?.createClient||!C){
      $('client-login-submit').disabled=true;
      status('Ambiente DEV ainda não configurado. Não informe senha nesta etapa.','client-login-status');
      return;
    }
    // Um marcador explícito acompanha o link de recuperação mesmo depois
    // de o Supabase retirar os tokens de acesso da URL.
    const hashParams=new URLSearchParams(window.location.hash.replace(/^#/,''));
    const queryParams=new URLSearchParams(window.location.search);
    S.recoveryMode=hashParams.get('type')==='recovery'||queryParams.get('wwsolar_recovery')==='1';
    S.db=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,
      {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    if(GUEST_QUOTE_MODE){
      try{await showPublicCatalog();}
      catch(_){
        show('client-entry',false);
        show('client-app',false);
        showPrimaryNavigation(false);
        show('client-cart-top',false);
        // Nunca mostrar autenticação do cliente quando a vitrine pública está indisponível.
        const error=$('client-startup-error');
        if(error)error.hidden=false;
      }
      return;
    }
    S.db.auth.onAuthStateChange((event)=>{
      if(event==='PASSWORD_RECOVERY'){
        S.recoveryMode=true;
        queueMicrotask(async()=>{
          const {data,error}=await S.db.auth.getUser();
          if(!error&&data?.user)await enter(data.user);
        });
      }
    });
    const {data,error}=await S.db.auth.getUser();
    if(!error&&data?.user)await enter(data.user);
    else{
      try{await showPublicCatalog();}
      catch(_){
        showLogin();
        status('A vitrine de prévia está temporariamente indisponível. Entre com sua conta para continuar.','client-login-status');
      }
    }
  }
  async function login(event){
    event.preventDefault();
    if(!S.db)return;
    $('client-login-submit').disabled=true;
    status('Conferindo acesso...','client-login-status');
    try{
      const {data,error}=await S.db.auth.signInWithPassword({
        email:$('client-email').value.trim().toLowerCase(),
        password:$('client-password').value
      });
      if(error||!data?.user)throw Error('Invalid');
      $('client-password').value='';
      await enter(data.user);
    }catch(e){status('E-mail ou senha não conferem, ou acesso não autorizado.','client-login-status');}
    finally{$('client-login-submit').disabled=false;}
  }
  async function requestReset(){
    const input=$('client-email');
    const email=input.value.trim().toLowerCase();
    if(!input.reportValidity())return;
    if(!email){status('Informe seu e-mail para solicitar recuperação.','client-login-status');return;}
    $('client-forgot-password').disabled=true;
    try{
      // A URL precisa constar da lista permitida em Authentication > URL Configuration.
      const recoveryUrl=new URL('./cliente.html',window.location.href);
      recoveryUrl.search='';
      recoveryUrl.searchParams.set('wwsolar_recovery','1');
      recoveryUrl.hash='';
      const {error}=await S.db.auth.resetPasswordForEmail(email,{
        redirectTo:recoveryUrl.href
      });
      if(error)console.warn('WW Solar: recuperação não enviada. Confira a configuração de e-mail.');
      status('Se este e-mail estiver habilitado, você receberá instruções para criar outra senha.','client-login-status');
    }catch(e){
      status('Não foi possível solicitar a recuperação. Entre em contato com a WW Solar.','client-login-status');
    }finally{$('client-forgot-password').disabled=false;}
  }
  async function savePersonalPassword(event){
    event.preventDefault();
    if(!S.db||!S.user)return;
    const first=$('client-new-password').value,second=$('client-confirm-password').value;
    if(first.length<12||first.length>128){status('Use uma senha com 12 a 128 caracteres.','client-password-setup-status');return;}
    if(/^GDWW-/i.test(first)){status('Escolha uma senha pessoal diferente da senha temporária.','client-password-setup-status');return;}
    if(first!==second){status('As duas senhas não coincidem.','client-password-setup-status');return;}
    const submit=$('client-save-password');submit.disabled=true;
    status('Atualizando sua senha com segurança...','client-password-setup-status');
    try{
      if(S.user.app_metadata?.wwsolar_password_change_required===true){
        // O servidor atualiza senha + estado obrigatório atomicamente.
        const {data:result,error:completeError}=await S.db.functions.invoke('wwsolar-create-customer',{
          body:{action:'complete_setup',new_password:first}
        });
        if(completeError||result?.completed!==true)
          throw Error('Não foi possível finalizar a troca de senha. Tente novamente ou fale com o atendimento.');
      }else{
        // Recuperação de uma conta que já usa senha pessoal.
        const {error}=await S.db.auth.updateUser({password:first});
        if(error)throw error;
      }
      // O Supabase pode revogar o refresh token ao alterar a senha.
      // Criar uma sessão NOVA com a senha pessoal, sem usar refreshSession().
      const email=S.user.email;
      $('client-new-password').value='';$('client-confirm-password').value='';
      S.recoveryMode=false;
      // Evita que um refresh da página repita a tela de recuperação.
      if(new URLSearchParams(window.location.search).has('wwsolar_recovery')){
        const clean=new URL(window.location.href);
        clean.searchParams.delete('wwsolar_recovery');
        clean.hash='';
        window.history.replaceState(window.history.state,'',clean.pathname+clean.search);
      }
      const {data:session,error:signInError}=await S.db.auth.signInWithPassword({
        email,password:first
      });
      if(signInError||!session?.user){
        S.user=null;
        showLogin();
        status('Sua senha foi atualizada. Entre novamente usando o seu e-mail e a nova senha.','client-login-status');
        return;
      }
      if(session.user.app_metadata?.wwsolar_password_change_required===true)
        throw Error('A liberação do acesso ainda está pendente. Entre em contato com o atendimento.');
      S.user=session.user;
      show('client-password-setup',false);show('client-login',true);
      await enter(session.user);
    }catch(e){
      status(e?.message||'Não foi possível concluir a troca de senha. Tente novamente ou fale conosco.','client-password-setup-status');
    }finally{submit.disabled=false;}
  }
  async function cancelPasswordSetup(){
    if(S.db)await S.db.auth.signOut();
    S.user=null;S.recoveryMode=false;
    if(new URLSearchParams(window.location.search).has('wwsolar_recovery')){
      const clean=new URL(window.location.href);
      clean.searchParams.delete('wwsolar_recovery');
      clean.hash='';
      window.history.replaceState(window.history.state,'',clean.pathname+clean.search);
    }
    showLogin();
    $('client-password').value='';
  }
  async function logout(){
    if(S.db)await S.db.auth.signOut();
    S.user=null;S.catalog=[];S.lines=[];S.admin=false;S.cartUpdatedAt=null;S.orderKey=null;
    if(S.timer){clearInterval(S.timer);S.timer=null;}
    closeDrawer();
    try{await showPublicCatalog();}
    catch(_){showLogin();status('A vitrine está temporariamente indisponível.','client-login-status');}
    $('client-password').value='';
  }
  const number=n=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(Number(n)||0);
  const decimal=n=>new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0);
  const TARGET_MIN=200,TARGET_SLIDER_MAX=10000,TARGET_FALLBACK_MAX=2200;
  let importedTarget=null;
  function catalogTargetMax(){
    const generations=available().filter(p=>p.kind==='kit')
      .map(p=>C.estimatedGeneration(p)).filter(n=>Number.isFinite(n)&&n>0);
    return generations.length?Math.max(TARGET_MIN,Math.ceil(Math.max(...generations)/100)*100):TARGET_FALLBACK_MAX;
  }
  function syncTargetRange({preserveField=false}={}){
    const min=Math.min(TARGET_MIN,importedTarget??TARGET_MIN);
    const max=TARGET_SLIDER_MAX;
    const prior=Number($('client-target-slider').value)||TARGET_MIN;
    if(S.target!==null)S.target=Math.max(min,Math.min(100000,S.target));
    const displayTarget=Math.max(min,Math.min(max,S.target===null?prior:S.target));
    const field=$('client-target'),slider=$('client-target-slider');
    field.min=slider.min=String(min);field.max='100000';slider.max=String(max);
    if(!preserveField)field.value=S.target===null?'':String(S.target);
    slider.value=String(displayTarget);
    slider.style.setProperty('--range-progress',(max>min?Math.max(0,Math.min(100,(displayTarget-min)/(max-min)*100)):0)+'%');
    $('client-target-min').textContent=number(min)+' kWh';
    $('client-target-max').textContent=number(max)+' kWh';
    const clearButton=$('client-target-clear');if(clearButton)clearButton.hidden=S.target===null||S.target===TARGET_MIN;
  }
  function setTarget(v,fromEconomia=false,{preserveField=false}={}){
    if(String(v).trim()==='')return;
    const n=Number(v);if(!Number.isFinite(n))return;
    const rounded=Math.round(n),max=catalogTargetMax();S.page=0;
    // Mantém pedidos externos fora da faixa para cotação personalizada.
    if(fromEconomia&&Number.isSafeInteger(n)&&n>0&&n<=100000){
      importedTarget=n<TARGET_MIN||n>max?n:null;
      S.target=n;
    }else{
      importedTarget=null;
      S.target=Math.max(TARGET_MIN,Math.min(100000,rounded));
    }
    syncTargetRange({preserveField});
    // Quando a digitação ultrapassa a faixa disponível, alinhar o campo ao limite aplicado.
    if(preserveField&&S.target!==null&&rounded!==S.target)$('client-target').value=String(S.target);
    if(S.kind==='kit')renderProducts();
  }
  let targetFilterTimer=null;
  function cancelTargetFilter(){
    if(targetFilterTimer!==null){clearTimeout(targetFilterTimer);targetFilterTimer=null;}
  }
  function queueTargetFilter(value,{preserveField=false}={}){
    cancelTargetFilter();
    const raw=String(value??'').trim(),desired=Number(raw);
    // Empty and below-minimum values can be temporary while the customer types.
    if(!raw||!Number.isFinite(desired)||desired<TARGET_MIN)return;
    targetFilterTimer=setTimeout(()=>{
      targetFilterTimer=null;
      setTarget(desired,false,{preserveField});
    },300);
  }
  function clearTarget(){
    cancelTargetFilter();
    importedTarget=null;S.target=TARGET_MIN;S.page=0;$('client-target').value=String(TARGET_MIN);
    $('client-target-slider').value=String(TARGET_MIN);syncTargetRange();renderProducts();
  }
  function setKind(kind){
    S.kind='kit';
    S.category='all';
    for(const x of document.querySelectorAll('[data-kind]')){
      const active=x.dataset.kind===kind;
      x.classList.toggle('active',active);
      x.setAttribute('aria-pressed',String(active));
    }
    renderCategories();renderProducts();
  }
  const CATEGORY_LABELS={
    modulos:'Módulos solares',inversores:'Inversores on-grid',microinversores:'Microinversores',
    estruturas:'Estruturas',cabos:'Cabos',componentes:'Componentes elétricos'
  };
  function setCategory(category){
    S.category=category;
    renderCategories();
    renderProducts();
  }
  function renderCategories(){
    const wrap=$('client-category-tabs');
    wrap.hidden=S.kind!=='piece';
    wrap.replaceChildren();
    if(S.kind!=='piece')return;
    const all=available().filter(p=>p.kind==='piece'&&p.payload?.categoria!=='projetos');
    const groups=new Map();
    for(const p of all){
      const category=String(p.payload?.categoria||'').toLowerCase();
      if(Object.prototype.hasOwnProperty.call(CATEGORY_LABELS,category))
        groups.set(category,(groups.get(category)||0)+1);
    }
    const mk=(key,title,count)=>{
      const b=btn(title+' ('+count+')',()=>setCategory(key));
      b.setAttribute('aria-pressed',String(S.category===key));
      return b;
    };
    wrap.append(mk('all','Todas',all.length));
    for(const category of Object.keys(CATEGORY_LABELS)){
      if(groups.has(category))wrap.append(mk(category,CATEGORY_LABELS[category],groups.get(category)));
    }
  }

  // Ícones vetoriais fixos, sem dados do catálogo em HTML.
  function wwKitIcon(type){
    const ns='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('fill','none');
    icon.setAttribute('stroke','currentColor');
    icon.setAttribute('stroke-width','1.8');
    icon.setAttribute('stroke-linecap','round');
    icon.setAttribute('stroke-linejoin','round');
    icon.setAttribute('aria-hidden','true');
    const shapes={
      truck:[['path',{d:'M2 6h12v11H2z'}],['path',{d:'M14 10h4l3 3v4h-7z'}],['circle',{cx:'6.5',cy:'18',r:'1.5'}],['circle',{cx:'17.5',cy:'18',r:'1.5'}]],
      power:[['path',{d:'m13 2-9 11h7l-1 9 10-13h-7l0-7z'}]],
      chart:[['rect',{x:'3',y:'13',width:'3',height:'7',rx:'1'}],['rect',{x:'9',y:'9',width:'3',height:'11',rx:'1'}],['rect',{x:'15',y:'5',width:'3',height:'15',rx:'1'}]],
      info:[['circle',{cx:'12',cy:'12',r:'9'}],['path',{d:'M12 11v5M12 8h.01'}]]
    };
    for(const [tag,attrs] of (shapes[type]||[])){
      const shape=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))shape.setAttribute(key,value);
      icon.append(shape);
    }
    return icon;
  }

  function compareKitPrices(a,b){return Number(a.price)-Number(b.price);}
  function selectNextKits(kits,target,matchGeneration,matchBrand,allowFallback=true){
    const eligible=target===null?kits:matchGeneration(kits,target);
    const branded=eligible.filter(matchBrand);
    const brandFallback=allowFallback&&target!==null&&eligible.length>0&&branded.length===0;
    return {items:brandFallback?eligible:branded,brandFallback};
  }
  function renderProducts(){
    const kits=available().filter(p=>p.kind==='kit');

    // Respeitar geração mínima e marca selecionada. Quando não houver kit suficiente
    // nessa marca, preservar o fallback para outras marcas aprovado anteriormente.
    const facetKits=S.target===null?kits:C.matchingKits(kits,S.target,{includeHomologationCandidates:true});
    window.WWSolarBrandFilters?.render(facetKits,reason=>{S.page=0;if(reason==='clear'){clearTarget();return;}renderProducts();});
    const {items:filtered,brandFallback}=selectNextKits(kits,S.target,
      ()=>facetKits,
      p=>!window.WWSolarBrandFilters||window.WWSolarBrandFilters.matches(p),false);
    // Com a busca textual e a faixa de preço removidas, ordenar automaticamente
    // pelo valor dos equipamentos sempre que geração ou marca estiver selecionada.
    const sortingByPrice=S.target!==null||Boolean(window.WWSolarBrandFilters?.hasSelection?.());
    if(sortingByPrice)filtered.sort(compareKitPrices);
    const pageSize=60,pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));S.page=Math.min(S.page,pageCount-1);
    const products=filtered.slice(S.page*pageSize,(S.page+1)*pageSize);
    const grid=$('client-product-grid');grid.replaceChildren();
    if(PROJECT_BUNDLE_PREVIEW&&!$('ww-project-preview-banner')){
      const banner=el('section',undefined,'ww-project-preview-banner');
      banner.id='ww-project-preview-banner';
      banner.append(el('strong','Projeto de homologação incluso'),
        el('p','Nos kits com projeto disponível, o preço já inclui o projeto para Grupo B. TRT e instalação à parte. Enquadramento sujeito a confirmação.'));
      $('catalogo').querySelector('.catalogue-heading').after(banner);
    }
    $('client-result-count').textContent=number(filtered.length)+' '+(filtered.length===1?'kit encontrado':'kits encontrados')+(S.target!==null?' · geração estimada ≥ '+number(S.target)+' kWh/mês':'')+(sortingByPrice?' · menor preço primeiro':'')+(brandFallback?' · nenhuma opção da marca selecionada: exibindo outras marcas compatíveis':'')+' · preço sujeito a confirmação';
    if(!products.length){
      $('client-pagination').replaceChildren();
      const box=el('div',undefined,'empty-state');
      box.append(el('h3',S.kind==='kit'?'Kits em preparação':'Nenhum equipamento encontrado'));
      box.append(el('p',S.target!==null
        ?'Nenhum kit disponível atende à geração informada. Tente uma geração diferente ou consulte outras marcas.'
        :'Nenhum kit corresponde à marca selecionada. Experimente outra marca.'));
      const contact=el('a','Solicitar cotação pelo WhatsApp · (85) 99272-3637','button button-accent');
      contact.href='https://wa.me/5585992723637?text='+encodeURIComponent('Olá! Gostaria de cotar um kit solar'+(S.target!==null?' para '+S.target+' kWh/mês':'')+'.');
      contact.target='_blank';contact.rel='noopener noreferrer';box.append(contact);
      grid.append(box);return;
    }

    for(const p of products){
      // Identificadores e preços originais permanecem nos detalhes; a geração anunciada é visual.
      const x=p.payload||{};
      const identity=C.kitCardIdentity(p);
      const kwp=C.kitKwp(p);
      const monthly=C.estimatedGeneration(p);
      const advertised=Math.floor(Math.max(0,Number(monthly)||0)/50)*50;
      const cardTitle=C.commercialKitName(p,C.publicKitCode(p.id));
      const christmasCard=DEV_CHRISTMAS_CARD_TEST;
      const card=el('article',undefined,'kit-card ww-kit-card-v2 ww-kit-simplified-card'+(christmasCard?' ww-christmas-card':''));
      card.dataset.productId=p.id;
      card.setAttribute('aria-label',cardTitle+'. Módulos: '+identity.modules+'. Inversor: '+identity.inverter);
      const top=el('div',undefined,'kit-top ww-kit-head');
      if(isSoollarReviewed(p))top.append(el('span','Composição conferida','kit-status ww-kit-quote'));
      else if(isSoollarDraft(p))top.append(el('span','Soollar · revisão técnica pendente','kit-status ww-kit-quote'));
      if(p.approved===true)top.append(el('span','Disponível para cotação','kit-status ww-kit-quote'));
      if(top.childNodes.length)card.append(top);
      card.append(el('h3',cardTitle,'ww-kit-title'));
      const generationLine=el('p',undefined,'ww-kit-generation');
      generationLine.append(
        el('span','Geração estimada:','ww-kit-generation-label'),
        el('strong',number(advertised)+' kWh/mês','ww-kit-generation-value')
      );
      generationLine.setAttribute('aria-label','Geração estimada para comparação: '+number(advertised)+' kWh por mês. A média técnica real está indicada abaixo.');
      card.append(generationLine);

      const stats=el('div',undefined,'ww-kit-stats');
      for(const stat of [
        {icon:'power',label:'MÓDULOS',value:identity.modules},
        {icon:'chart',label:'MÉDIA TÉCNICA',value:new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(Number(monthly)||0)+' kWh/mês'}
      ]){
        const box=el('div',undefined,'ww-kit-stat');
        const label=el('div',undefined,'ww-kit-stat-label');
        label.append(wwKitIcon(stat.icon),el('span',stat.label));
        box.append(label,el('strong',stat.value,'ww-kit-stat-value'));
        stats.append(box);
      }
      card.append(stats);

      const identityBlock=el('div',undefined,'ww-kit-identification');
      identityBlock.append(el('p','Inversor: '+identity.inverter,'ww-kit-inverter-summary'));
      if(identity.structure)identityBlock.append(el('p','Estrutura: '+identity.structure,'ww-kit-structure-summary'));
      card.append(identityBlock);

      const freight=el('div',undefined,'ww-kit-freight');
      const freightIcon=el('span',undefined,'ww-kit-freight-icon');
      freightIcon.append(wwKitIcon('truck'));
      const freightText=el('div',undefined,'ww-kit-freight-copy');
      freightText.append(el('strong','Frete sob consulta'));
      freight.append(freightIcon,freightText);
      card.append(freight);

      // Painel de detalhes: preserva a configuração e as condições técnicas
      // sem alterar o modelo de apresentação do card fechado.
      const detailPanel=el('div',undefined,'ww-kit-detail-panel');
      detailPanel.id='ww-kit-detail-'+p.id;
      const kitDialog=el('dialog',undefined,'ww-kit-pe-dialog ww-kit-detail-dialog');
      kitDialog.id=detailPanel.id+'-dialog';
      const modalHeader=el('div',undefined,'ww-kit-pe-modal-header');
      const modalTitle=el('h2','Detalhes do kit');modalTitle.tabIndex=-1;
      const modalClose=btn('×',()=>kitDialog.close(),'ww-kit-pe-close');modalClose.setAttribute('aria-label','Fechar detalhes do kit');
      modalHeader.append(modalTitle,modalClose);
      const modalContext=el('div',undefined,'ww-kit-pe-modal-context');
      const modalIdentity=el('div',undefined,'ww-kit-modal-identity');
      modalIdentity.append(
        el('strong',cardTitle,'ww-kit-modal-product'),
        el('span','SKU: '+displaySku(p.id),'ww-kit-modal-sku')
      );
      const modalPrice=el('div',undefined,'ww-kit-modal-price');
      modalPrice.append(
        el('span',p.projectBundlePreview?.status==='included'?'Valor com projeto':'Valor dos equipamentos','ww-kit-modal-price-label'),
        el('strong',euro(p.price),'ww-kit-modal-price-value')
      );
      modalContext.append(modalIdentity,modalPrice);
      if(p.projectBundlePreview?.status==='included'){
        const b=p.projectBundlePreview;
        detailPanel.append(el('p','Equipamentos: '+euro(b.equipmentPrice)+' · Projeto de homologação: '+euro(b.projectPrice)+' · Inversores: '+b.acKw.toLocaleString('pt-BR')+' kW CA. TRT à parte.','ww-kit-detail-note'));
      }
      const modalBody=el('div',undefined,'ww-kit-pe-modal-body');modalBody.append(detailPanel);
      kitDialog.append(modalHeader,modalContext,modalBody);
      kitDialog.setAttribute('aria-label','Detalhes do kit');
      const modalHost={dialog:kitDialog,header:modalHeader,title:modalTitle,close:modalClose,context:modalContext,body:modalBody,overview:detailPanel,overviewTitle:'Detalhes do kit'};
      const detailTitle=el('strong','Configuração do kit','ww-kit-detail-title');
      detailPanel.append(detailTitle);
      const detailSpecs=el('dl',undefined,'ww-kit-detail-specs');
      const moduleBrand=typeof x.moduloFabricante==='string'?x.moduloFabricante.trim():'';
      const moduleSpecs=x.placas?number(x.placas)+' × '+number(x.moduloWp)+' Wp':'A confirmar';
      const components=Array.isArray(x.componentesIncluidos)?x.componentesIncluidos.filter(v=>typeof v==='string').join(' ').toLowerCase():'';
      const hasStructure=/(fixaç|fixac|telhado|trilho|perfil|estrutura)/.test(components);
      const hasCables=/(cabo)/.test(components);
      const includesDC=hasStructure&&hasCables;
      for(const [label,value] of [
        ['Módulos',moduleSpecs+(moduleBrand?' · '+moduleBrand:' · marca a confirmar')],
        ['Inversor',String(x.inversor||'Conferir na cotação')],
        ['Geração média técnica',new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(Number(monthly)||0)+' kWh/mês'],
        ['Tipo de ligação',String(x.tipoRede||'Conforme avaliação do local')],
        ['Estrutura e cabos',includesDC?'Inclusos no kit':'Confirmar composição'],
        ['Materiais CA','Não inclusos'],
        ['Identificação técnica',kitVariantLabel(p)]
      ]){
        const item=el('div');
        item.append(el('dt',label),el('dd',value));
        detailSpecs.append(item);
      }
      detailPanel.append(detailSpecs);
      detailPanel.append(el('p','Estudo e dimensionamento preliminares. A validação final depende da avaliação do técnico no local da instalação.','ww-kit-detail-note'));
      const areaEstimate=C.estimatedArea(x.placas);
      if(areaEstimate){
        const areaBox=el('div',undefined,'ww-kit-area-estimate');
        areaBox.append(
          el('p',areaEstimate.label,'ww-kit-area-value'),
          el('p',areaEstimate.disclaimer,'ww-kit-detail-note ww-kit-area-note')
        );
        detailPanel.append(areaBox);
      }else{
        console.warn('WW Solar: quantidade de módulos ausente ou inválida para estimativa de área (revisar kit):',p.id);
      }
      if(window.WWSolarPadraoEntrada)detailPanel.append(window.WWSolarPadraoEntrada.renderKit(document,p,modalHost));
      if(Array.isArray(x.componentesIncluidos)&&x.componentesIncluidos.length){
        const componentsTitle=el('strong','Componentes incluídos na composição','ww-kit-detail-title');
        componentsTitle.style.display='block';
        componentsTitle.style.marginTop='18px';
        const componentsList=el('ul',undefined,'ww-kit-components-list');
        componentsList.style.cssText='padding-left:20px;margin:10px 0 6px;line-height:1.65';
        for(const description of x.componentesIncluidos){
          componentsList.append(el('li',description));
        }
        detailPanel.append(componentsTitle,componentsList);
      }

      if(x.origemKit==='fotus_pronto'){
        detailPanel.append(el('p',
          (p.projectBundlePreview?.status==='included'?'Kit pronto do fornecedor com projeto de homologação. ':'Kit pronto do fornecedor · Venda somente dos equipamentos; projeto elétrico e instalação não inclusos. ')+
          'Frete sob consulta para todas as cidades, inclusive Canindé/CE. Prazo previsto: até 15 dias úteis, podendo acrescentar até 5 dias úteis após confirmação do pedido e da disponibilidade.',
          'ww-kit-detail-note'));
      }
      if(GUEST_QUOTE_MODE||isFotusCandidate(p)){
        const commercialNote='Preços, disponibilidade, compatibilidade técnica e frete sujeitos à confirmação no momento da compra.';
        detailPanel.append(el('p',commercialNote,'ww-kit-detail-note'));
      }
      const addButton=btn('Adicionar à cotação +',()=>{kitDialog.close();add(p.id);},'button button-accent ww-kit-add');
      if(/^WW-SOO-\d{3}$/.test(p.id))detailPanel.append(el('p','Cotação de equipamentos CC e estrutura. Materiais e proteção CA, aterramento, projeto e instalação são à parte. O responsável técnico deve validar o dimensionamento, as proteções e a compatibilidade para a obra.','ww-kit-detail-note'));
      if(isSoollarReviewed(p))detailPanel.append(el('p','Equipamentos e estrutura conforme composição. Materiais CA, aterramento, projeto, instalação e ajustes no local à parte, conforme orientação do responsável técnico.','ww-kit-detail-note'));
      else if(isSoollarDraft(p))detailPanel.append(el('p','Composição comercial com itens CC e estrutura. Materiais CA e instalação à parte. Cotação indisponível até revisão técnica.','ww-kit-detail-note'));
      if(isSoollarDraft(p)){
        const contact=el('a','Solicitar cotação pelo WhatsApp · (85) 99272-3637','button button-accent');
        contact.href='https://wa.me/5585992723637?text='+encodeURIComponent('Olá! Gostaria de cotar o kit '+cardTitle+' ('+displaySku(p.id)+').');
        contact.target='_blank';contact.rel='noopener noreferrer';detailPanel.append(contact);
      }
      if((S.user||GUEST_QUOTE_MODE)&&quotableProduct(p))detailPanel.append(addButton);


      const commercial=el('div',undefined,'ww-kit-commercial');
      const bundle=p.projectBundlePreview;
      commercial.append(el('span',bundle?.status==='included'?'Valor do kit com projeto':'Valor dos equipamentos','ww-kit-price-label'));
      const price=el('div',undefined,'ww-kit-price');
      price.append(el('span','R$','ww-kit-price-currency'));
      price.append(el('strong',euro(p.price).replace(/^R\$\s*/,''),'ww-kit-price-value'));
      commercial.append(price);
      if(bundle?.status==='included'){
        commercial.append(el('span','✓ Projeto de homologação incluso','ww-project-preview-badge'),
          el('small','Projeto: '+euro(bundle.projectPrice),'client-muted'));
      }else if(bundle?.status==='quote'){
        commercial.append(el('span','Projeto sob consulta','client-muted'));
      }
      // Ao clicar, mostrar detalhes do kit; o carrinho continua com add(p.id).
      // Sem login, manter a autenticação original antes de permitir cotação.
      const action=btn('Ver Detalhes do Kit →',()=>{
        if(!S.user&&!GUEST_QUOTE_MODE){requestLoginFor(p.id);return;}
        if(kitDialog.open)return;
        if(restoreScrollFrame)window.cancelAnimationFrame(restoreScrollFrame);
        modalScrollPosition={left:window.scrollX,top:window.scrollY};
        modalHost.reset?.();
        kitDialog.showModal();
        modalTitle.focus({preventScroll:true});
        restorePageScroll();
      },'details-button ww-kit-cta');
      action.setAttribute('aria-label',S.user||GUEST_QUOTE_MODE?'Ver detalhes de '+cardTitle:'Entrar para consultar detalhes de '+cardTitle);
      action.setAttribute('aria-haspopup','dialog');
      action.setAttribute('aria-controls',kitDialog.id);
      let modalScrollPosition=null,restoreScrollFrame=0;
      const restorePageScroll=()=>{
        if(!modalScrollPosition)return;
        const position={...modalScrollPosition};
        if(restoreScrollFrame)window.cancelAnimationFrame(restoreScrollFrame);
        restoreScrollFrame=window.requestAnimationFrame(()=>{
          const root=document.documentElement,previous=root.style.scrollBehavior;
          root.style.scrollBehavior='auto';
          window.scrollTo(position.left,position.top);
          root.style.scrollBehavior=previous;
          if(!kitDialog.open)modalScrollPosition=null;
          restoreScrollFrame=0;
        });
      };
      kitDialog.addEventListener('close',()=>{modalHost.reset?.();if(action.isConnected)action.focus({preventScroll:true});restorePageScroll();});
      commercial.append(action);
      card.append(commercial,kitDialog);
      card.append(el('p',
        bundle?.status==='included'?'Projeto Grupo B sujeito a confirmação. TRT e instalação à parte. Preços, disponibilidade e frete sujeitos à confirmação.':
        'Somente equipamentos; projeto elétrico e instalação não inclusos. Preços, disponibilidade e frete sujeitos à cotação e confirmação. Geração estimada; varia conforme local, instalação e clima.',
        'ww-kit-disclaimer'));
      grid.append(card);
    }
    const pager=$('client-pagination');pager.replaceChildren();
    if(pageCount>1){
      const prev=btn('Anterior',()=>{S.page--;renderProducts();$('catalogo').scrollIntoView({block:'start'});});prev.disabled=S.page===0;
      const next=btn('Próxima',()=>{S.page++;renderProducts();$('catalogo').scrollIntoView({block:'start'});});next.disabled=S.page>=pageCount-1;
      pager.append(prev,el('span','Página '+(S.page+1)+' de '+pageCount+' · '+filtered.length+' kits'));pager.append(next);
    }
  }

  function showToast(message){
    $('client-toast-text').textContent=message;
    $('client-toast').hidden=false;
    if(S.toastTimer)clearTimeout(S.toastTimer);
    S.toastTimer=setTimeout(()=>{ $('client-toast').hidden=true;},3200);
  }
  function remaining(){
    return S.lines.length&&S.cartUpdatedAt?C.quoteRemainingMs(S.cartUpdatedAt,Date.now()):25*60*1000;
  }
  function expired(){
    return S.lines.length>0&&Boolean(S.cartUpdatedAt)&&remaining()===0;
  }
  function updateClock(){
    const text=S.lines.length?C.quoteClock(remaining()):'25:00';
    for(const id of ['client-top-clock','client-cart-timer','client-drawer-timer'])
      $(id).textContent=text;
    const hasActiveQuote=S.lines.length>0&&Boolean(S.cartUpdatedAt);
    $('client-top-clock').hidden=!hasActiveQuote;
    $('client-drawer-timer').parentElement.hidden=!hasActiveQuote;
    const ok=S.lines.length>0&&!S.cartInvalid&&!expired()&&!S.checkoutPending;
    $('client-checkout').disabled=!ok;
    $('client-drawer-checkout').disabled=!ok;
    const fotusHomologationInCart=!FOTUS_PRODUCTION_HOST&&S.lines.some(line=>isFotusCandidate(S.catalog.find(p=>p.id===line.id)));
    $('client-drawer-checkout').textContent=PROJECT_BUNDLE_PREVIEW?'Simular cotação DEV':fotusHomologationInCart?'Simular cotação (sem registrar)':GUEST_QUOTE_MODE?'Enviar cotação pelo WhatsApp ↗':PREVIEW_HOST?'Simular cotação (sem registrar)':'Enviar pelo WhatsApp ↗';
    $('client-checkout').textContent=PROJECT_BUNDLE_PREVIEW?'Simular cotação DEV':fotusHomologationInCart?'Simular cotação (sem registrar)':GUEST_QUOTE_MODE?'Enviar cotação pelo WhatsApp ↗':PREVIEW_HOST?'Simular cotação':'Solicitar cotação';
    // Sincroniza o botão em todo tick, inclusive após trocas de sessão/cache.
    $('client-drawer-clear').disabled=S.lines.length===0;
    $('client-cart-refresh').textContent=expired()?'Renovar cotação':'Atualizar preços';
    $('client-drawer-refresh').textContent=expired()?'↻ Renovar cotação':'↻ Atualizar valores';
    for(const id of ['client-top-clock','client-cart-timer','client-drawer-timer'])
      $(id).classList.toggle('client-clock-expired',expired());
    if(GUEST_QUOTE_MODE&&expired()&&!S.expiryNotified)clearGuestWhatsApp();
    if(expired()&&!S.expiryNotified){
      S.expiryNotified=true;
      status('Cotação de 25 minutos expirada. Atualize os preços antes de solicitar pelo WhatsApp.');
    }
    if(!expired())S.expiryNotified=false;
  }
  function openDrawer(){
    if(!S.user&&!GUEST_QUOTE_MODE)return;
    S.drawerOpen=true;
    $('client-cart-shade').hidden=false;
    $('client-cart-drawer').hidden=false;
    $('client-cart-drawer').setAttribute('aria-hidden','false');
    $('client-cart-trigger').setAttribute('aria-expanded','true');
    document.body.classList.add('client-drawer-open');
    $('client-cart-close').focus();
  }
  function closeDrawer(){
    if(!S.drawerOpen)return;
    S.drawerOpen=false;
    $('client-cart-shade').hidden=true;
    $('client-cart-drawer').hidden=true;
    $('client-cart-drawer').setAttribute('aria-hidden','true');
    $('client-cart-trigger').setAttribute('aria-expanded','false');
    document.body.classList.remove('client-drawer-open');
    $('client-cart-trigger').focus();
  }
  async function getFreshCatalog(){
    const {data,error}=await S.db.from('wwsolar_catalog')
      .select('id,kind,title,price,payload,active,approved')
      .eq('active',true).eq('approved',true).order('title');
    if(error)throw error;
    return data||[];
  }
  async function save(next,feedback='Carrinho atualizado.'){
    if(!S.user&&!GUEST_QUOTE_MODE)return;
    let clean;
    try{clean=C.cleanLines(next);}
    catch(e){status('Revise quantidades ou produtos no carrinho.');return;}
    S.lines=clean;
    S.orderKey=null;
    if(GUEST_QUOTE_MODE)clearGuestWhatsApp();
    S.cartUpdatedAt=new Date().toISOString();
    renderCart();
    if(feedback){showToast(feedback);status(feedback);}
    if(GUEST_QUOTE_MODE){
      if(!storeGuestCart())status('Carrinho mantido nesta aba, mas o navegador bloqueou o salvamento local.');
      updateClock();
      return;
    }
    // Serializa escritas para evitar que cliques rápidos sobrescrevam o carrinho fora de ordem.
    S.saveQueue=S.saveQueue.catch(()=>{}).then(async()=>{
      const {data,error}=await S.db.from('wwsolar_carts').upsert({
        user_id:S.user.id,lines:clean,updated_at:new Date().toISOString()
      },{onConflict:'user_id'}).select('updated_at').single();
      if(error)throw error;
      S.cartUpdatedAt=data?.updated_at||S.cartUpdatedAt;
      updateClock();
    }).catch(async()=>{
      status('Não foi possível salvar a alteração. Seu carrinho será recarregado.');
      showToast('Falha ao salvar; verifique sua conexão.');
      try{
        const {data}=await S.db.from('wwsolar_carts').select('lines,updated_at')
          .eq('user_id',S.user.id).maybeSingle();
        S.lines=C.cleanLines(data?.lines||[]);
        S.cartUpdatedAt=data?.updated_at||null;
        renderCart();
      }catch(_){/* Sem cache divergente para confirmar cotação. */}
    });
    return S.saveQueue;
  }
  function add(id){
    if(!S.user&&!GUEST_QUOTE_MODE){requestLoginFor(id);return;}
    const product=available().find(p=>p.id===id);
    if(!product||!quotableProduct(product)){status('Este produto não está disponível para cotação.');return;}

    const next=S.lines.map(x=>({...x}));
    const row=next.find(x=>x.id===id);
    if(row){if(row.qty>=99){status('Limite por produto: 99 unidades.');return;}row.qty++;}
    else{if(next.length>=25){status('Máximo de 25 tipos de produto.');return;}next.push({id,qty:1});}
    const linked=next.find(x=>x.id==='PRJ-'+id);
    if(linked)linked.qty=next.find(x=>x.id===id).qty;
    // Projetos avulsos são independentes dos projetos vinculados a kits.
    if(id.startsWith('PRJ-B-')&&row?.linkedKits){
      row.standaloneQty+=1;
    }
    save(next,'Produto adicionado ao carrinho!');
  }
  // Um projeto PRJ-B pode ser usado por vários kits com a mesma faixa de potência.
  // O vínculo agora é feito por SKU de kit e não pela faixa compartilhada.
  function projectForKit(kit){
    if(PROJECT_BUNDLE_PREVIEW)return null;
    if(!kit||kit.kind!=='kit'||!quotableProduct(kit))return null;
    const dedicated=available().find(p=>p.id==='PRJ-'+kit.id &&
      p.payload?.categoria==='projetos' && p.payload?.kitCodigo===kit.id);
    if(dedicated)return dedicated;
    const tier=C.projectForKwp(C.kitKwp(kit));
    return tier?available().find(p=>p.id===tier.id && p.kind==='piece' &&
      p.payload?.categoria==='projetos' && !p.payload?.kitCodigo)||null:null;
  }
  function setKitProject(kitId,include){
    const kit=available().find(p=>p.kind==='kit'&&p.id===kitId&&quotableProduct(p));
    const line=S.lines.find(x=>x.id===kitId);
    const project=projectForKit(kit);
    if(!line||!project){status('Confira o kit e tente novamente.');return;}
    try{
      let next;
      if(project.id==='PRJ-'+kitId){
        next=S.lines.map(x=>({...x})).filter(x=>x.id!==project.id);
        if(include){
          if(next.length>=25)throw Error('Limite de 25 tipos de produto');
          next.push({id:project.id,qty:line.qty});
        }
      }else{
        next=C.setProjectForKit(S.lines,kitId,project.id,include);
      }
      save(next,include?
        'Projeto incluído somente para este kit. TRT não inclusa; paga pelo contratante.':
        'Projeto retirado somente deste kit.');
    }catch(e){status(e?.message||'Não foi possível alterar este projeto.');renderCart();}
  }
  function addWithProject(kitId){
    const kit=available().find(p=>p.kind==='kit'&&p.id===kitId&&quotableProduct(p));
    const project=projectForKit(kit);
    if(!kit||!project){status('Projeto para esta faixa sob consulta. Fale conosco.');return;}
    const next=S.lines.map(x=>({...x}));
    const row=next.find(x=>x.id===kitId);
    if(row){if(row.qty>=99){status('Limite por produto: 99 unidades.');return;}row.qty++;}
    else{if(next.length>=25){status('Máximo de 25 tipos de produto.');return;}next.push({id:kitId,qty:1});}
    try{
      if(project.id==='PRJ-'+kitId){
        const dedicated=next.find(x=>x.id===project.id);
        if(dedicated)dedicated.qty=next.find(x=>x.id===kitId).qty;
        else next.push({id:project.id,qty:next.find(x=>x.id===kitId).qty});
      }else{
        const selected=C.setProjectForKit(next,kitId,project.id,true);
        save(selected,'Kit e projeto incluídos somente para este kit. TRT não inclusa.');
        return;
      }
      save(next,'Kit e projeto incluídos somente para este kit. TRT não inclusa.');
    }catch(e){status(e?.message||'Limite de itens atingido.');}
  }
  function removeCartItem(id){
    const item=S.lines.find(x=>x.id===id);
    if(!item)return;
    const product=available().find(p=>p.id===id);
    let next;
    if(product?.kind==='kit'){
      next=C.removeKitProjectLinks(S.lines,id);
    }else if(id.startsWith('PRJ-B-')&&Array.isArray(item.linkedKits)){
      // O botão Remover no serviço avulso não desfaz os projetos de outros kits.
      next=S.lines.filter(x=>x.id!==id);
      if(item.linkedKits.length>0)next.push({
        id,qty:item.linkedKits.length,standaloneQty:0,linkedKits:[...item.linkedKits]
      });
    }else next=S.lines.filter(x=>x.id!==id);
    save(next,'Item removido.');
  }
  function quantity(id,delta){
    const next=S.lines.map(x=>({...x})),r=next.find(x=>x.id===id);if(!r)return;
    if(id.startsWith('PRJ-WW-'))return;
    if(id.startsWith('PRJ-B-')&&Array.isArray(r.linkedKits)){
      // O controle de quantidade atua somente sobre projetos avulsos.
      const standalone=Math.max(0,Math.min(99-r.linkedKits.length,r.standaloneQty+delta));
      r.standaloneQty=standalone;
      r.qty=standalone+r.linkedKits.length;
    }else r.qty=Math.max(0,Math.min(99,r.qty+delta));
    const dedicated=next.find(x=>x.id==='PRJ-'+id);
    if(dedicated)dedicated.qty=r.qty;
    let cleaned=next.filter(x=>x.qty>0);
    if(r.qty===0&&available().some(p=>p.id===id&&p.kind==='kit')){
      cleaned=C.removeKitProjectLinks(cleaned,id);
    }
    save(cleaned,'Quantidade atualizada.');
  }
  function makeCartRow(x,missing=false,inDrawer=false){
    const row=el('div',undefined,'client-cart-line'),label=el('div'),tools=el('div',undefined,'client-qty');
    const isLinkedService=x.id.startsWith('PRJ-WW-');
    const itemName=isLinkedService?'Projeto elétrico do kit ('+x.id.slice(7)+')':x.title;
    label.append(el('strong',itemName));
    const selectedProduct=available().find(p=>p.id===x.id);
    if(selectedProduct?.kind==='kit')label.append(el('div',kitVariantLabel(selectedProduct),'client-muted'));
    if(selectedProduct?.projectBundlePreview?.status==='included')
      label.append(el('div','Projeto incluso · '+euro(selectedProduct.projectBundlePreview.projectPrice),'client-muted'));
    label.append(el('p',missing?'Indisponível — remova este item':euro(x.unit/100)+' por unidade','client-muted'));
    if(inDrawer&&!missing&&x.id.startsWith('PRJ-B-')&&
       !S.lines.find(item=>item.id===x.id)?.linkedKits){
      label.append(el('small','Projeto avulso sem kit definido. Para vincular a um kit, remova esta linha e marque a opção no kit desejado.','client-muted'));
    }
    if(inDrawer&&!missing&&available().some(p=>p.id===x.id&&p.kind==='kit')){
      const kit=available().find(p=>p.id===x.id),project=projectForKit(kit);
      if(project){
        const option=el('label',undefined,'client-project-option');
        const checkbox=el('input');checkbox.type='checkbox';
        const projectLine=S.lines.find(item=>item.id===project.id);
        checkbox.checked=project.id==='PRJ-'+x.id
          ?!!projectLine:!!projectLine?.linkedKits?.includes(x.id);
        checkbox.setAttribute('aria-label','Incluir projeto e homologação para '+x.title+' ('+kitVariantLabel(kit)+')');
        checkbox.addEventListener('change',()=>setKitProject(x.id,checkbox.checked));
        const caption=el('span');
        caption.append(el('strong','Incluir projeto e homologação · '+euro(project.price)),
          el('small',project.id==='PRJ-'+x.id
            ?'Projeto opcional vinculado ao kit · TRT paga pelo contratante'
            :'Projeto somente para este kit · TRT paga pelo contratante'));
        option.append(checkbox,caption);label.append(option);
      }
    }
    if(!isLinkedService){
      tools.append(btn('−',()=>quantity(x.id,-1)),el('output',x.qty),btn('+',()=>quantity(x.id,1)));
    }else{
      tools.append(el('small','Serviço opcional','client-muted'));
    }
    row.append(label,tools,el('strong',missing?'Indisponível':euro(x.amount/100)),
      btn('Remover',()=>removeCartItem(x.id),'client-remove'));
    if(inDrawer)row.classList.add('client-drawer-item-compact');
    if(isLinkedService)row.classList.add('client-linked-project-item');
    return row;
  }
  function renderCart(){
    const area=$('client-cart-lines'),drawer=$('client-drawer-lines'),preview=$('client-preview-lines');
    area.replaceChildren();drawer.replaceChildren();preview.replaceChildren();
    const products=available();
    const valid=[],bad=[];
    let cents=0;
    for(const line of S.lines){
      try{
        const item=C.sumCart([line],products).selected[0];valid.push(item);cents+=item.amount;
      }catch(e){bad.push({id:line.id,title:'Produto '+line.id,qty:line.qty,unit:0,amount:0});}
    }
    S.cartInvalid=bad.length>0;
    // Os projetos incorporados ao kit não ocupam outra linha visual.
    // Os itens originais permanecem intactos para valor, persistência e cotação.
    const visibleValid=C.cartDisplayRows(valid,products,S.lines);
    const visibleRows=[...visibleValid,...bad];
    const count=visibleRows.reduce((n,x)=>n+x.qty,0);
    $('client-cart-count').textContent=String(count);
    $('client-top-count').textContent=String(count);
    $('client-drawer-clear').disabled=S.lines.length===0;
    const sumText=S.cartInvalid?'A revisar':euro(cents/100);
    for(const id of ['client-cart-total','client-top-total','client-preview-total','client-drawer-total'])
      $(id).textContent=sumText;
    for(const x of visibleRows){
      const missing=bad.includes(x);
      area.append(makeCartRow(x,missing));drawer.append(makeCartRow(x,missing,true));
    }
    if(!S.lines.length){
      area.append(el('p','Seu carrinho está vazio.','client-muted'));
      drawer.append(el('p','Seu carrinho está vazio. Escolha um kit gerador ou projeto elétrico para solicitar uma cotação.','client-muted'));
      preview.append(el('p','Nenhum item adicionado.','client-muted'));
    }else{
      for(const x of visibleRows.slice(0,3)){
        const line=el('div',undefined,'client-preview-row');
        const selectedProduct=products.find(p=>p.id===x.id);
        const variant=selectedProduct?.kind==='kit'?' · '+kitVariantLabel(selectedProduct):'';
        line.append(el('span',x.qty+' × '+x.title+variant),el('b',bad.includes(x)?'Indisponível':euro(x.amount/100)));
        preview.append(line);
      }
      if(visibleRows.length>3)preview.append(el('p','E mais '+(visibleRows.length-3)+' produto(s)...','client-muted'));
    }
    if(S.cartInvalid)status('Existem peças avulsas ou itens indisponíveis no carrinho antigo. Remova-os antes de finalizar.');
    updateClock();
  }
  // Serviços PRJ-B são avulsos e independentes de qualquer kit (PRJ-WW).
  // O preço exibido acompanha somente o catálogo ativo e aprovado.
  function renderStandaloneProjects(){
    for(const button of document.querySelectorAll('[data-project-id]')){
      const project=available().find(p=>p.id===button.dataset.projectId &&
        p.kind==='piece' && p.payload?.categoria==='projetos' && !p.payload?.kitCodigo);
      const price=button.parentElement?.querySelector('strong');
      if(price)price.textContent=project?euro(project.price):'Sob consulta';
      button.disabled=!project;
      button.textContent=!project?'Indisponível':S.user||GUEST_QUOTE_MODE?'Adicionar +':'Ver detalhes ↗';
    }
    const hint=$('client-projects-hint');
    if(hint)hint.textContent=S.user||GUEST_QUOTE_MODE?
      'Selecione a faixa correspondente à potência instalada. É possível solicitar apenas o projeto; TRT não inclusa.' :
      'Entre na sua conta para adicionar somente o projeto ao carrinho.';
  }
  let economiaTargetApplied=false;
  function applyEconomiaTarget(){
    if(economiaTargetApplied)return;
    const raw=new URLSearchParams(window.location.search).get('economia_kwh');
    if(!raw||!/^\d{1,6}$/.test(raw))return;
    const target=Number(raw);
    if(!Number.isSafeInteger(target)||target<1||target>100000)return;
    economiaTargetApplied=true;
    S.query='';S.page=0;$('client-search').value='';
    setKind('kit');setTarget(target,true);
    const sku=new URLSearchParams(window.location.search).get('economia_sku');
    const exact=sku&&/^[-A-Za-z0-9]{1,100}$/.test(sku)?available().find(p=>p.id===sku&&p.kind==='kit'&&C.estimatedGeneration(p)>=target):null;
    const kit=exact||C.recommendedKit(available().filter(quotableProduct),S.target);
    const card=kit?Array.from($('client-product-grid').children).find(node=>node.dataset.productId===kit.id):null;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      (card||$('catalogo'))?.scrollIntoView?.({behavior:'smooth',block:'start'});
    }));
  }
  function renderAll(){
    $('client-available-count').textContent=number(available().filter(p=>p.kind==='kit').length);
    syncTargetRange();renderCategories();renderProducts();renderStandaloneProjects();renderCart();applyEconomiaTarget();
  }
  async function refreshQuote(){
    if(!S.user&&!GUEST_QUOTE_MODE)return;
    const buttons=[$('client-cart-refresh'),$('client-drawer-refresh')];
    buttons.forEach(b=>b.disabled=true);
    if(GUEST_QUOTE_MODE)clearGuestWhatsApp();
    status('Consultando os preços atuais...');
    try{
      await S.saveQueue;
      const newCatalog=GUEST_QUOTE_MODE?
        await publicGuestCatalog(await readPublicCatalog()):await getFreshCatalog();
      S.catalog=newCatalog;syncTargetRange();
      const invalid=S.lines.filter(line=>!newCatalog.some(p=>p.id===line.id&&quotableProduct(p)));
      renderProducts();
      renderCategories();
      if(invalid.length){
        renderCart();
        status('Alguns itens saíram do catálogo. Remova-os antes de renovar sua cotação.');
        showToast('Confira os produtos indisponíveis.');
        return;
      }
      await save(S.lines,'Preços consultados e prazo renovado.');
      renderCart();
      if(GUEST_QUOTE_MODE)clearGuestWhatsApp();
      status('Preços atualizados. O total é de referência; estoque e frete sujeitos à confirmação.');
    }catch(e){
      status('Não foi possível conferir os preços atuais. Tente novamente.');
      showToast('Não foi possível atualizar a cotação.');
    }finally{buttons.forEach(b=>b.disabled=false);}
  }
  // A cotação pública é validada contra a RPC comercial atual, sem
  // autenticar, gravar pedidos nem enviar mensagens automaticamente.
  function clearGuestWhatsApp(){
    const anchor=$('client-quote-whatsapp');
    anchor.hidden=true;anchor.removeAttribute('href');
    $('client-quote-safety-note').hidden=true;
    $('client-quote-preview').hidden=true;
    $('client-quote-preview').open=false;
  }
  async function checkoutGuest(){
    if(!S.lines.length||S.cartInvalid||S.checkoutPending||expired())return;
    // Se o carrinho mudar durante a consulta, não fornecer mensagem obsoleta.
    const quoteState=JSON.stringify({lines:S.lines,updatedAt:S.cartUpdatedAt});
    S.checkoutPending=true;updateClock();
    status('Conferindo produtos, projetos e preços públicos...');
    try{
      const latest=await publicGuestCatalog(await readPublicCatalog());
      const sum=C.sumCart(S.lines,latest);
      if(PROJECT_BUNDLE_PREVIEW){
        const details=$('client-quote-preview');details.hidden=false;
        $('client-quote-preview-text').textContent=[
          'SIMULAÇÃO DEV · nenhum pedido registrado ou enviado.',
          ...sum.selected.map(x=>'- '+x.qty+' × '+x.title+' — '+euro(x.amount/100)+
            (latest.find(p=>p.id===x.id)?.projectBundlePreview?.status==='quote'?' · projeto sob consulta':'')),
          'Total simulado: '+euro(sum.cents/100),
          'Projetos disponíveis incluídos. TRT e instalação à parte.'
        ].join('\n');
        status('Simulação DEV concluída. Confira o resumo.');return;
      }
      const previous=C.sumCart(S.lines,available());
      const previousUnits=new Map(previous.selected.map(x=>[x.id,x.unit]));
      if(sum.cents!==previous.cents||
         sum.selected.some(x=>previousUnits.get(x.id)!==x.unit)){
        S.catalog=latest;
        if(GUEST_QUOTE_MODE)clearGuestWhatsApp();
        renderAll();
        status('Os preços foram atualizados. Confira a cotação e clique novamente para continuar.');
        showToast('Preços alterados: revise o carrinho.');
        return;
      }
      if(JSON.stringify({lines:S.lines,updatedAt:S.cartUpdatedAt})!==quoteState){
        clearGuestWhatsApp();
        status('O carrinho mudou durante a consulta. Confira os itens e solicite novamente.');
        return;
      }
      const candidateLines=sum.selected.filter(x=>latest.find(p=>p.id===x.id)?.payload?.statusHomologacao==='CANDIDATO_STC');
      if(candidateLines.length){
        if(FOTUS_PRODUCTION_HOST&&!window.confirm('Confirmar solicitação de cotação sujeita à validação de preço, estoque e compatibilidade técnica?'))return;
        if(!FOTUS_PRODUCTION_HOST){
        const details=$('client-quote-preview');details.hidden=false;
        $('client-quote-preview-text').textContent=[
          'SIMULAÇÃO DE HOMOLOGAÇÃO · não é oferta comercial nem pedido.',
          ...sum.selected.map(x=>'- '+x.qty+' × '+x.title+' — '+euro(x.amount/100)),
          'Total simulado: '+euro(sum.cents/100),
          'Kits sujeitos à confirmação técnica e comercial.'
        ].join('\n');
        status('Simulação de homologação pronta. Nenhum pedido foi enviado ou registrado.');
        return;
        }
      }
      const note=C.linkedProjectNote(S.lines,latest);
      const text=[
        'Olá! Gostaria de solicitar uma cotação WW Solar.','',
        ...sum.selected.map(x=>'- '+x.qty+' × '+x.title+' ['+C.publicKitCode(x.id)+'] — '+euro(x.amount/100)),
        ...(note?['',note]:[]),
        '','Total estimado: '+euro(sum.cents/100),
        'Venda de equipamentos; projeto elétrico opcional, instalação e materiais CA não inclusos.',
        'TRT de projeto, quando incluído, paga pelo contratante.',
        'Frete e disponibilidade sob consulta. Valores sujeitos a confirmação.',
        'Esta é uma solicitação de cotação, não uma compra concluída.'
      ].join('\n');
      if(JSON.stringify({lines:S.lines,updatedAt:S.cartUpdatedAt})!==quoteState){
        clearGuestWhatsApp();
        status('O carrinho mudou durante a conferência. Gere uma nova cotação.');
        return;
      }
      if(expired())throw Error('Cotação expirada durante a consulta');
      if(text.length>4000)throw Error('Cotação muito extensa');
      // Um único WhatsApp oficial para kits, projetos e cotações combinadas.
      const destination='5585992723637';
      if(!/^55[0-9]{10,11}$/.test(destination))throw Error('Destino WhatsApp inválido');
      // Abre diretamente o WhatsApp com o resumo; o cliente decide se envia a mensagem.
      // Não cria pedido nem registra venda no Supabase.
      const whatsappUrl='https://wa.me/'+destination+'?text='+encodeURIComponent(text);
      status('Cotação validada. Abrindo o WhatsApp para você confirmar o envio.');
      window.location.assign(whatsappUrl);
    }catch(_){
      clearGuestWhatsApp();
      status('Não foi possível validar os itens e preços públicos. Atualize os valores e tente novamente.');
    }finally{S.checkoutPending=false;updateClock();}
  }
  async function checkout(){
    if(GUEST_QUOTE_MODE){await checkoutGuest();return;}
    if(!S.user||!S.lines.length||S.cartInvalid||S.checkoutPending||expired())return;
    S.checkoutPending=true;updateClock();
    status('Conferindo o carrinho e registrando a solicitação...');
    try{
      await S.saveQueue;
      const {data:cart,error:cartError}=await S.db.from('wwsolar_carts')
        .select('lines,updated_at').eq('user_id',S.user.id).single();
      if(cartError)throw cartError;
      if(!cart||!cart.updated_at||C.quoteRemainingMs(cart.updated_at,Date.now())===0){
        S.cartUpdatedAt=cart?.updated_at||S.cartUpdatedAt;
        status('A cotação expirou. Clique em Atualizar preços antes de solicitar.');
        renderCart();
        return;
      }
      const storedLines=C.cleanLines(cart.lines||[]);
      if(JSON.stringify(storedLines)!==JSON.stringify(S.lines)){
        S.lines=storedLines;S.cartUpdatedAt=cart.updated_at;S.orderKey=null;
        renderCart();
        status('Seu carrinho mudou. Confira os itens antes de solicitar a cotação.');
        return;
      }
      const {data:fresh,error:catalogError}=await S.db.from('wwsolar_catalog')
        .select('id,title,price,kind,active,approved,payload')
        .in('id',S.lines.map(x=>x.id)).eq('active',true).eq('approved',true);
      if(catalogError)throw catalogError;
      if(S.lines.some(line=>!(fresh||[]).some(p=>p.id===line.id&&quotableProduct(p)))){
        S.catalog=S.catalog.map(p=>(fresh||[]).find(v=>v.id===p.id)||p);
        renderCart();
        status('Itens avulsos não estão mais disponíveis para cotação. Remova-os do carrinho antes de continuar.');
        return;
      }
      const current=C.sumCart(S.lines,(fresh||[]).filter(quotableProduct));
      const local=C.sumCart(S.lines,available());
      const known=new Map(local.selected.map(x=>[x.id,x.unit]));
      if(current.cents!==local.cents||current.selected.some(x=>known.get(x.id)!==x.unit)){
        const latest=new Map((fresh||[]).map(x=>[x.id,x]));
        S.catalog=S.catalog.map(p=>latest.get(p.id)||p);S.orderKey=null;
        renderProducts();renderCart();
        status('Um ou mais preços mudaram. Confira o novo total e atualize a cotação.');
        showToast('Preço alterado. Revise seu pedido.');
        return;
      }
      if(!S.orderKey)S.orderKey=crypto.randomUUID();
      const quoteFunction=PREVIEW_HOST?'wwsolar-quote-preview':'wwsolar-quote';
      if(!PREVIEW_HOST){
        // Bloqueia a gravação até o backend oficial confirmar suporte ao vínculo por kit.
        const {data:capabilities,error:capabilityError}=await S.db.functions.invoke(quoteFunction,{
          body:{action:'capabilities'}
        });
        if(capabilityError||capabilities?.quote_version!==2||
           capabilities?.project_link_snapshots!==true||
           capabilities?.idempotent_request_key!==true){
          status('O envio está temporariamente indisponível: aguardando a atualização segura do sistema de pedidos. Seu carrinho foi preservado.');
          showToast('Sistema de pedidos aguardando atualização.');
          return;
        }
      }
      const {data,error}=await S.db.functions.invoke(quoteFunction,{
        body:{action:PREVIEW_HOST?'validate':'submit',request_key:S.orderKey,expected_total_cents:current.cents}
      });
      if(PREVIEW_HOST&&!error&&data?.validated===true&&Array.isArray(data.items)){
        if(!C.quoteSnapshotMatches(S.lines,data.items)||
           Number(data.total_cents)!==current.cents){
          status('Simulação rejeitada: associação dos projetos ou total divergente. Nenhum pedido foi criado.');
          return;
        }
        const details=$('client-quote-preview');
        details.hidden=false;
        $('client-quote-preview-text').textContent=String(data.message||'');
        status('Simulação DEV aprovada. Confira o resumo abaixo. Nenhum pedido foi registrado ou enviado ao WhatsApp.');
        showToast('Simulação validada! Nenhum pedido real criado.');
        return;
      }
      if(error||!data?.order?.id||!data?.message){
        let code='';
        try{code=(await error?.context?.json?.())?.error||'';}catch(_){/*sem detalhe*/}
        if(code==='quote_expired'){
          status('Cotação expirada. Clique em Atualizar preços antes de enviar.');
        }else if(code==='price_changed'||code==='product_unavailable'){
          S.orderKey=null;
          status('Os preços ou a disponibilidade mudaram. Clique em Atualizar preços e confira o carrinho.');
        }else if(code==='client_inactive'){
          status('Seu acesso foi suspenso. Entre em contato com a WW Solar.');
        }else{
          status('Não foi possível confirmar o registro. Confira o histórico antes de repetir a cotação; se necessário, fale com o atendimento.');
        }
        return;
      }
      // O WhatsApp usa somente o texto do servidor e os vínculos já registrados.
      // Nenhuma anotação do carrinho local pode completar um snapshot ausente.
      if(data.quote_version!==2||
         Number(data.order.total_cents)!==current.cents||
         !C.quoteSnapshotMatches(S.lines,data.order.items)){
        status('O pedido foi registrado, mas o resumo recebido não corresponde ao carrinho. Não abriremos o WhatsApp automaticamente; entre em contato com a WW Solar com a referência do pedido.');
        showToast('Pedido registrado: confira o resumo antes de enviar.');
        return;
      }
      const message=String(data.message);
      if(message.length>4000)throw Error('message_length');
      const reference=String(data.order.id).slice(0,8).toUpperCase();
      status('Solicitação '+reference+' registrada no histórico. O envio da mensagem deve ser confirmado no WhatsApp.');
      showToast('Solicitação registrada! Abrindo WhatsApp...');
      // Mesmo canal comercial para qualquer composição de itens.
      const destination='5585992723637';
      window.location.assign('https://wa.me/'+destination+'?text='+encodeURIComponent(message));
    }catch(e){
      status('A operação não pôde ser concluída ou confirmada. Consulte o histórico antes de tentar de novo.');
    }finally{S.checkoutPending=false;updateClock();}
  }
  // Ponte somente-leitura: calculadora compara consumo com kits públicos autorizados.
  // Não acessa custos, nem cria pedidos, nem altera os preços da vitrine.
  document.addEventListener('wwsolar:consumo-recommend',event=>{
    const target=Number(event.detail?.kwh);
    if(!Number.isFinite(target)||target<=0)return;
    const products=available();
    const kit=C.recommendedKit(products.filter(recommendableKit),target,{includeHomologationCandidates:true});
    const max=Math.max(0,...products.filter(p=>p.kind==='kit')
      .map(p=>C.estimatedGeneration(p)).filter(n=>Number.isFinite(n)&&n>0));
    document.dispatchEvent(new CustomEvent('wwsolar:consumo-result',{detail:{
      target,maximum:max,
      kit:kit?{
        id:kit.id,title:kit.title,price:kit.price,
        generation:C.estimatedGeneration(kit),
        kwp:C.kitKwp(kit)
      }:null
    }}));
  });
  document.addEventListener('wwsolar:consumo-open-kit',event=>{
    const id=String(event.detail?.id||'');
    const kwh=Number(event.detail?.kwh);
    if(!/^[A-Za-z0-9-]{1,100}$/.test(id)||!Number.isFinite(kwh)||kwh<=0)return;
    const item=available().find(p=>p.id===id&&recommendableKit(p));
    if(!item||C.estimatedGeneration(item)<kwh)return;
    if(dedicatedRoute==='consumo'){openCatalogForTarget(kwh,id);return;}
    // Reutiliza os filtros de kits existentes, sem selecionar automaticamente compras.
    S.query='';S.page=0;$('client-search').value='';
    setTarget(Math.round(kwh),true);
    setKind('kit');
    const card=Array.from(document.querySelectorAll('#client-product-grid [data-product-id]'))
      .find(node=>node.dataset.productId===id);
    (card||$('catalogo'))?.scrollIntoView({behavior:'smooth',block:'start'});
  });
  $('client-login-form').addEventListener('submit',login);
  $('client-forgot-password').addEventListener('click',()=>void requestReset());
  $('client-password-setup-form').addEventListener('submit',event=>void savePersonalPassword(event));
  $('client-password-cancel').addEventListener('click',()=>void cancelPasswordSetup());
  $('client-logout').addEventListener('click',logout);
  $('client-login-open').addEventListener('click',()=>requestLoginFor(null));
  $('client-back-to-catalog').addEventListener('click',()=>{
    S.pendingProductId=null;
    void showPublicCatalog().catch(()=>{
      showLogin();
      status('Não foi possível abrir a vitrine. Tente novamente.','client-login-status');
    });
  });
  // Digitação e arraste usam o catálogo já carregado e aplicam um debounce curto.
  $('client-target').addEventListener('input',ev=>{
    const value=Number(ev.target.value),slider=$('client-target-slider');
    if(ev.target.value.trim()!==''&&Number.isFinite(value)&&value>0){slider.value=String(Math.max(Number(slider.min),Math.min(Number(slider.max),value)));slider.style.setProperty('--range-progress',(Number(slider.max)>Number(slider.min)?Math.max(0,Math.min(100,(Number(slider.value)-Number(slider.min))/(Number(slider.max)-Number(slider.min))*100)):0)+'%');}
    queueTargetFilter(ev.target.value,{preserveField:true});
  });
  $('client-target').addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();$('client-target-apply').click();}});
  $('client-target-apply').addEventListener('click',()=>{
    cancelTargetFilter();
    if($('client-target').value.trim()===''){clearTarget();return;}
    setTarget($('client-target').value);
    if(dedicatedRoute==='simular'&&S.target!==null)openCatalogForTarget(S.target);
    else {setKind('kit');document.getElementById('client-product-grid')?.scrollIntoView?.({behavior:'smooth',block:'start'});}
  });
  $('client-target-slider').addEventListener('input',ev=>{$('client-target').value=ev.target.value;ev.target.style.setProperty('--range-progress',(Number(ev.target.max)>Number(ev.target.min)?Math.max(0,Math.min(100,(Number(ev.target.value)-Number(ev.target.min))/(Number(ev.target.max)-Number(ev.target.min))*100)):0)+'%');queueTargetFilter(ev.target.value);});
  $('client-target-clear')?.addEventListener('click',clearTarget);
  $('client-search').addEventListener('input',ev=>{S.query=ev.target.value;S.page=0;renderProducts();});
  for(const tab of document.querySelectorAll('[data-kind]'))
    tab.addEventListener('click',()=>setKind(tab.dataset.kind));
  $('client-kits-link').addEventListener('click',()=>setKind('kit'));
  // A navegação por peças avulsas foi retirada do catálogo comercial.
  for(const button of document.querySelectorAll('[data-project-id]')){
    button.addEventListener('click',()=>{
      if(button.disabled)return;
      const id=button.dataset.projectId;
      const project=available().find(p=>p.id===id && p.kind==='piece' &&
        p.payload?.categoria==='projetos' && !p.payload?.kitCodigo);
      if(!project){status('Projeto indisponível.');return;}
      if(!S.user&&!GUEST_QUOTE_MODE){requestLoginFor(id);return;}
      add(id);
      status('Projeto elétrico adicionado. Você pode cotar apenas esse serviço; TRT não inclusa.');
      openDrawer();
    });
  }
  $('client-checkout').addEventListener('click',checkout);
  $('client-drawer-checkout').addEventListener('click',checkout);
  $('client-cart-refresh').addEventListener('click',refreshQuote);
  $('client-drawer-refresh').addEventListener('click',refreshQuote);
  $('client-drawer-clear').addEventListener('click',()=>{
    if(!S.user&&!GUEST_QUOTE_MODE||S.lines.length===0)return;
    if(!window.confirm('Limpar todos os itens do carrinho? Os pedidos já registrados permanecerão no histórico.'))return;
    void save([],'Carrinho limpo.');
  });
  const mobileNavToggle=$('client-mobile-nav-trigger');
  const primaryNav=$('client-nav');
  mobileNavToggle.addEventListener('click',()=>{
    setMobileNavigation(mobileNavToggle.getAttribute('aria-expanded')!=='true');
  });
  primaryNav.addEventListener('click',event=>{
    if(event.target?.closest?.('a'))setMobileNavigation(false);
  });
  document.addEventListener('click',event=>{
    if(!primaryNav.contains(event.target)&&!mobileNavToggle.contains(event.target))setMobileNavigation(false);
  });
  window.matchMedia?.('(max-width: 1100px)').addEventListener?.('change',event=>{
    if(!event.matches)setMobileNavigation(false);
  });
  $('client-cart-trigger').addEventListener('click',openDrawer);
  $('client-cart-close').addEventListener('click',closeDrawer);
  $('client-cart-shade').addEventListener('click',closeDrawer);
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&primaryNav.classList.contains('ww-mobile-nav-open')){
      setMobileNavigation(false,true);ev.preventDefault();return;
    }
    if(ev.key==='Escape'&&S.drawerOpen)closeDrawer();
  });
  init();
})();



// Retorno ao topo do catálogo em telas com ponteiro de precisão.
(() => {
  'use strict';
  if (document.body.dataset.clientRoute || !document.getElementById('catalogo')) return;
  const desktop = window.matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'catalog-back-to-top';
  button.setAttribute('aria-label', 'Voltar ao topo do catálogo');
  button.title = 'Voltar ao topo';
  button.hidden = true;
  button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-7 7 7-7 7 7"/></svg>';
  document.body.append(button);
  const update = () => { button.hidden = !desktop.matches || window.scrollY < 500; };
  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => { queued = false; update(); });
  }, {passive:true});
  desktop.addEventListener('change', update);
  window.addEventListener('pageshow', update);
  button.addEventListener('click', event => {
    if (event.detail === 0) document.querySelector('.header .brand')?.focus({preventScroll:true});
    window.scrollTo({top:0, behavior:reducedMotion.matches ? 'auto' : 'smooth'});
  });
  update();
})();



