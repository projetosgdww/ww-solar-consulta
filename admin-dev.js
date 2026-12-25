(()=>{
'use strict';
const $=id=>document.getElementById(id),cfg=window.WWSOLAR_CLIENTE_CONFIG||{};
const proposalOrigin=location.hostname==='feat-vendedores-propostas-pa.ww-solar.pages.dev'
 ?'https://ww-solar-propostas-preview.pages.dev'
 :'https://propostas.wwplatform.com.br';
let db=null,ready=false,sellerReady=false,superAdmin=false,pendingSellerUser=null,saleKits=[];
let sellersList=[],sellersBusy=false,visibleCredential=null;
let salePublicKits=[],saleEligible=new Set(),saleCatalogEpoch=0;
const status=m=>{$('admin-sale-status').textContent=m;};
const sellerStatus=m=>{if($('admin-seller-status'))$('admin-seller-status').textContent=m;};
const sellerSetupStatus=m=>{if($('seller-password-setup-status'))$('seller-password-setup-status').textContent=m;};
const element=(tag,content,cls)=>{
 const e=document.createElement(tag);
 if(content!==undefined)e.textContent=String(content);
 if(cls)e.className=cls;
 return e;
};
const button=(text,fn,cls='button button-outline')=>{
 const b=element('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;
};
const money=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(cents||0)/100);
const date=iso=>{
 const n=Date.parse(String(iso||''));return Number.isFinite(n)?
 new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(n)):'—';
};
function clearSellerCredential(){
 visibleCredential=null;
 if($('admin-seller-credential'))$('admin-seller-credential').hidden=true;
 for(const id of ['seller-cred-name','seller-cred-email','seller-cred-url','seller-cred-password'])
  if($(id))$(id).textContent='';
}
function showSellerCredential(seller,password,accessUrl){
 visibleCredential={name:seller.full_name,email:seller.email,url:accessUrl,password};
 $('seller-cred-name').textContent=seller.full_name;
 $('seller-cred-email').textContent=seller.email;
 $('seller-cred-url').textContent=accessUrl;
 $('seller-cred-password').textContent=password;
 $('admin-seller-credential').hidden=false;
}
const proposalsPath='/admin/propostas';
const onProposalsPage=()=>/^\/admin\/propostas(?:\.html)?\/?$/.test(location.pathname);
const adminSections=['sales','composer','tariffs','sellers'];
function requestedPanel(){const hash=location.hash.slice(1);return onProposalsPage()?'proposals':adminSections.includes(hash)?hash:'sales';}
function syncPanelUrl(which,replace=false){
 const next=which==='proposals'?proposalsPath:which==='sales'?'/admin':'/admin#'+which;
 if(location.pathname+location.search+location.hash===next)return;
 history[replace?'replaceState':'pushState'](null,'',next);
}
function restorePanelFromUrl(){
 if(sellerReady){syncPanelUrl('proposals',true);return;}
 if(!ready)return;
 const requested=requestedPanel();
 showPanel(requested==='sellers'&&!superAdmin?'sales':requested,false);
}
function setWorkspaceVisible(visible){
 const workspace=$('admin-workspace'),footer=$('admin-footer'),main=document.querySelector('.admin-main');
 workspace.hidden=!visible;
 $('admin-intro').hidden=visible;
 document.body.classList.toggle('admin-session-active',visible);
 // Preserva os links legais sem criar uma segunda área de rolagem.
 if(visible)workspace.querySelector('.admin-content').append(footer);
 else main.after(footer);
}
function showPanel(which,updateUrl=true){
 if(!ready)return;
 if(which==='sellers'&&!superAdmin)return;
 if(!['proposals',...adminSections].includes(which))return;
 if(updateUrl)syncPanelUrl(which);
 if(which!=='sellers')clearSellerCredential();
 for(const name of ['sales','composer','tariffs','proposals','sellers']){
  const panel=$('admin-'+name+'-panel'),tab=$('admin-tab-'+name);
  if(panel)panel.hidden=which!==name;
  if(tab){
   tab.classList.toggle('active',which===name);
   tab.setAttribute('aria-pressed',String(which===name));
  }
 }
 $('admin-workspace').querySelector('.admin-content').scrollTop=0;
 if(which==='sales')void loadSales();
 if(which==='composer')void loadCompositionCatalog();
 if(which==='tariffs'){renderTariffs();renderOfficialTariffs();void loadCentralTariffs();void loadEcr();}
 if(which==='proposals'&&!$('admin-proposals-frame').hasAttribute('src'))$('admin-proposals-frame').src=proposalOrigin+'/integracao';
 if(which==='sellers')void loadSellers();
}
async function init(){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.supabaseUrl||'')||
   !cfg.publishableKey||!window.supabase?.createClient){
  $('admin-signin').hidden=false;
  $('admin-signin-status').textContent='Configuração indisponível. Não informe credenciais.';
  return;
 }
 db=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey);
 const {data,error}=await db.auth.getUser();
 if(error||data?.user?.app_metadata?.wwsolar_role!=='admin'){
  if(!error&&data?.user?.app_metadata?.wwsolar_role==='seller'){
   await enterSeller(data.user);
   return;
  }
  $('admin-signin').hidden=false;
  return;
 }
 if(String(data.user.app_metadata?.wwsolar_password_change_required)==='true'){
  await db.auth.signOut();
  $('admin-signin').hidden=false;
  return;
 }
 enableAdmin(data.user);
}
function enableAdmin(user){
 ready=true;sellerReady=false;pendingSellerUser=null;
 $('admin-signin').hidden=true;
 $('seller-password-setup').hidden=true;
 $('admin-signin-password').value='';
 $('admin-session-actions').hidden=false;
 $('admin-session-identity').hidden=false;
 const accountName=String(user?.user_metadata?.full_name||user?.user_metadata?.name||user?.email||'Administrador').trim()||'Administrador';
 $('admin-session-identity').textContent=accountName;
 $('admin-session-identity').title=accountName;
 setWorkspaceVisible(true);
 $('admin-tabs').hidden=false;
 $('admin-tab-sellers').hidden=true;
 for(const name of ['sales','composer','tariffs'])$('admin-tab-'+name).hidden=false;
 $('sale-date').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
 restorePanelFromUrl();
 void loadSaleKits();
 void probeSuperAdminSellers();
 void probeFotus();
}
async function enterSeller(user){
 try{
  const {data:seller,error}=await db.from('wwsolar_sellers')
   .select('full_name,active').eq('user_id',user.id).maybeSingle();
  if(error||!seller||seller.active!==true){
   await db.auth.signOut();
   ready=false;sellerReady=false;pendingSellerUser=null;
   $('admin-signin').hidden=false;
   $('admin-signin-status').textContent='Acesso de vendedor desativado ou não autorizado.';
   return;
  }
  if(user.app_metadata?.wwsolar_password_change_required===true){
   ready=false;sellerReady=false;pendingSellerUser=user;
   $('admin-signin').hidden=true;
   $('admin-tabs').hidden=true;
   $('admin-session-actions').hidden=true;
   $('admin-proposals-panel').hidden=true;
   $('admin-proposals-frame').removeAttribute('src');
   $('seller-password-setup').hidden=false;
   $('seller-new-password').value='';
   $('seller-confirm-password').value='';
   sellerSetupStatus('');
   $('seller-new-password').focus();
   return;
  }
  enableSeller(seller);
 }catch{
  await db.auth.signOut();
  ready=false;sellerReady=false;pendingSellerUser=null;
  $('admin-signin').hidden=false;
  $('admin-signin-status').textContent='Não foi possível validar o acesso do vendedor.';
 }
}
function enableSeller(seller){
 ready=false;sellerReady=true;superAdmin=false;pendingSellerUser=null;
 clearSellerCredential();
 $('admin-signin').hidden=true;
 $('seller-password-setup').hidden=true;
 $('admin-signin-password').value='';
 syncPanelUrl('proposals',true);
 setWorkspaceVisible(true);
 $('admin-tabs').hidden=false;
 for(const name of ['sales','composer','tariffs','sellers'])$('admin-tab-'+name).hidden=true;
 $('admin-tab-proposals').classList.add('active');
 $('admin-tab-proposals').setAttribute('aria-pressed','true');
 for(const name of ['sales','composer','tariffs','sellers'])
  if($('admin-'+name+'-panel'))$('admin-'+name+'-panel').hidden=true;
 $('admin-session-actions').hidden=false;
 $('admin-session-identity').textContent=seller.full_name;
 $('admin-session-identity').title=seller.full_name;
 $('admin-session-identity').hidden=false;
 $('admin-proposals-panel').hidden=false;
 if(!$('admin-proposals-frame').hasAttribute('src'))$('admin-proposals-frame').src=proposalOrigin+'/integracao';
}
async function signInAdmin(event){
 event.preventDefault();
 const submit=$('admin-signin-submit');submit.disabled=true;
 $('admin-signin-status').textContent='Conferindo acesso...';
 try{
  const email=$('admin-signin-email').value.trim().toLowerCase();
  const password=$('admin-signin-password').value;
  const {data,error}=await db.auth.signInWithPassword({email,password});
  if(error||!data?.user)throw Error('E-mail ou senha inválidos, ou usuário sem permissão.');
  const role=data.user.app_metadata?.wwsolar_role;
  if(role==='seller'){
   $('admin-signin-password').value='';
   $('admin-signin-status').textContent='';
   await enterSeller(data.user);
   return;
  }
  if(role!=='admin'||String(data.user.app_metadata?.wwsolar_password_change_required)==='true'){
   await db.auth.signOut();
   throw Error('E-mail ou senha inválidos, ou usuário sem permissão.');
  }
  $('admin-signin-status').textContent='';
  enableAdmin(data.user);
 }catch(e){
  $('admin-signin-password').value='';
  $('admin-signin-status').textContent=e.message||'Não foi possível autenticar.';
 }finally{submit.disabled=false;}
}
async function signOutAdmin(){
 clearFotus();
 saleCatalogEpoch++;saleKits=[];salePublicKits=[];saleEligible.clear();
 $('sale-public-catalog').hidden=true;$('sale-public-kit').replaceChildren();$('sale-public-search').value='';$('sale-public-detail').textContent='';
 $('sale-kit').replaceChildren();
 ready=false;sellerReady=false;superAdmin=false;pendingSellerUser=null;sellersList=[];
 clearSellerCredential();
 setWorkspaceVisible(false);
 $('admin-proposals-panel').hidden=true;
 $('admin-proposals-frame').removeAttribute('src');
 if(db)await db.auth.signOut();
 $('admin-tabs').hidden=true;
 $('admin-tab-sellers').hidden=true;
 $('admin-session-actions').hidden=true;
 $('admin-session-identity').hidden=true;
 $('admin-session-identity').textContent='';
 $('admin-session-identity').title='';
 $('seller-password-setup').hidden=true;
 $('admin-sales-panel').hidden=true;
 $('admin-composer-panel').hidden=true;
 $('admin-tariffs-panel').hidden=true;centralState=null;$('admin-tariff-central-list').replaceChildren();
 $('admin-sellers-panel').hidden=true;$('admin-sellers-list').replaceChildren();
 $('admin-signin').hidden=false;
 $('admin-signin-password').value='';
 $('admin-signin-status').textContent='Sessão encerrada.';
}
function parseBrlCents(value){
 const input=String(value||'').trim().replace(/\s|R\$/gi,'');
 if(!input||!/^\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?$|^\d+(?:,\d{1,2})?$/.test(input))throw Error('Informe o valor em reais, por exemplo 8.260,98.');
 const normalized=input.replace(/\./g,'').replace(',','.');
 const cents=Math.round(Number(normalized)*100);
 if(!Number.isSafeInteger(cents)||cents<1||cents>1e9)throw Error('Valor fora do limite permitido.');
 return cents;
}
// Mantém a parte inteira em reais durante a digitação.
function formatSaleAmount(value,caret){
 const raw=String(value||''),before=raw.slice(0,caret);
 if(!/\d/.test(raw))return {text:'',caret:0};
 const comma=raw.indexOf(','),fraction=comma<0?'':raw.slice(comma+1).replace(/\D/g,'');
 const whole=(comma<0?raw:raw.slice(0,comma)).replace(/\D/g,'').replace(/^0+(?=\d)/,'')||'0';
 const grouped=whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
 const text=grouped+','+(fraction+'00').slice(0,2);
 if(comma>=0&&caret>comma){
  const n=Math.min(2,before.slice(before.indexOf(',')+1).replace(/\D/g,'').length);
  return {text,caret:grouped.length+1+n};
 }
 const digits=Math.min(whole.length,before.replace(/\D/g,'').length);
 let pos=0,seen=0;
 while(pos<grouped.length&&seen<digits){if(/\d/.test(grouped[pos]))seen++;pos++;}
 return {text,caret:pos};
}
function bindSaleAmount(){
 const input=$('sale-total');
 input.addEventListener('beforeinput',event=>{
  if(event.inputType==='insertText'&&(event.data===','||event.data==='.')){
   event.preventDefault();
   if(!input.value)input.value='0,00';
   const index=input.value.indexOf(',');
   if(index>=0)input.setSelectionRange(index+1,input.value.length);
  }
 });
 input.addEventListener('input',()=>{
  const result=formatSaleAmount(input.value,input.selectionStart??input.value.length);
  input.value=result.text;input.setSelectionRange(result.caret,result.caret);
 });
}
const saleSnapshotHost=()=>location.hostname==='catalogo.wwplatform.com.br'||/^(?:feat-auditoria-catalogo-dev|[a-f0-9]{8})\.ww-solar\.pages\.dev$/.test(location.hostname);
async function readPublicSaleCatalog(){
 const core=window.WWSolarClienteCore;
 const response=await fetch('/dados/catalogo-publicacao-v1.json',{cache:'no-store'});
 if(!response.ok)throw Error('Catálogo público indisponível.');
 const manifest=await response.json();
 if(manifest.version!==1||!Array.isArray(manifest.groups))throw Error('Publicação inválida.');
 const groups=manifest.groups.map(g=>g.type==='fotus'?core.fotusSnapshotItems(g):
  g.type==='sou'?core.souSnapshotItems(g):g.type==='soollar'&&Array.isArray(g.items)?g.items:
  (()=>{throw Error('Origem desconhecida.');})());
 const {data:codes,error:codesError}=await db.rpc('wwsolar_public_kit_codes');
 if(codesError)throw Error('Códigos WW indisponíveis.');
 core.registerKitCodes(codes);
 const {data:live,error}=await db.rpc('wwsolar_public_catalog_v2');
 if(error||!Array.isArray(live))throw Error('Catálogo público indisponível.');
 const published=live.filter(p=>p.kind==='kit'&&p.active===true&&p.approved===true&&
  new RegExp(manifest.databaseIdPattern).test(p.id));
 const {data:details,error:detailsError}=await db.rpc('wwsolar_public_kit_details_dev');
 if(detailsError||!Array.isArray(details))throw Error('Detalhes do catálogo indisponíveis.');
 const byId=new Map(details.map(d=>[d.id,d.details]));
 const completePublished=published.map(p=>({...p,payload:{...p.payload,...(byId.get(p.id)||{})}}))
  .filter(p=>core.missingComponents(p).length===0);
 const kits=[...groups.flat(),...completePublished].filter(p=>!core.isExcludedKit(p)&&core.inverterSizingPolicy(p.payload).ok);
 if(new Set(kits.map(p=>p.id)).size!==kits.length)throw Error('Identificação duplicada no catálogo.');
 return kits;
}
function renderPublicSaleKits(){
 const select=$('sale-public-kit'),query=$('sale-public-search').value.trim().toLocaleLowerCase('pt-BR');
 select.replaceChildren();const first=element('option','Selecione para consultar...');first.value='';select.append(first);
 for(const p of salePublicKits){
  const text=[p.id,window.WWSolarClienteCore.publicKitCode(p.id),p.title,p.payload.moduloFabricante,p.payload.inversor,p.payload.fixacao].join(' ');
  if(query&&!text.toLocaleLowerCase('pt-BR').includes(query))continue;
  const opt=element('option',window.WWSolarClienteCore.publicKitCode(p.id)+' · '+window.WWSolarClienteCore.commercialKitName(p,window.WWSolarClienteCore.publicKitCode(p.id))+' · '+money(Math.round(Number(p.price)*100))+(saleEligible.has(p.id)?' · Cadastro comercial':' · Catálogo público'));
  opt.value=p.id;select.append(opt);
 }
 $('sale-public-detail').textContent='';
}
function showPublicSaleDetail(){
 const p=salePublicKits.find(x=>x.id===$('sale-public-kit').value);
 $('sale-public-detail').textContent=p?[p.payload.inversor,p.payload.fixacao,window.WWSolarClienteCore.publicKitCode(p.id)].join(' · '):'';
}
async function loadSaleKits(){
 if(!ready)return;
 const epoch=++saleCatalogEpoch,select=$('sale-kit');saleKits=[];salePublicKits=[];saleEligible.clear();
 select.replaceChildren();select.disabled=true;
 const placeholder=element('option','Selecione um kit do catálogo...');placeholder.value='';select.append(placeholder);
 $('sale-public-catalog').hidden=!saleSnapshotHost();
 $('sale-public-status').textContent='Consultando o catálogo público...';
 try{
  const approved=[];
  // Paginação estável: não limitar o registro de vendas a apenas 200 kits.
  for(let from=0;from<10000;from+=500){
   const {data,error}=await db.from('wwsolar_catalog')
    .select('id,title,price,active,approved')
    .eq('kind','kit').eq('active',true).eq('approved',true).order('id').range(from,from+499);
   if(error||!Array.isArray(data))throw Error('Catálogo comercial indisponível.');
   approved.push(...data);if(data.length<500)break;
   if(from===9500)throw Error('Limite de segurança do catálogo comercial atingido.');
  }
  if(epoch!==saleCatalogEpoch||!ready)return;
  let candidates=[];
  if(saleSnapshotHost()){
   candidates=await readPublicSaleCatalog();
  }
  if(epoch!==saleCatalogEpoch||!ready)return;
  const byCandidate=new Map(candidates.map(p=>[p.id,p]));
  saleKits=approved.filter(p=>!window.WWSolarClienteCore.isExcludedKit(p)&&Number(p.price)>0&&(!saleSnapshotHost()||byCandidate.has(p.id))&&
   (!byCandidate.has(p.id)||window.WWSolarClienteCore.matchesApprovedSaleKit(byCandidate.get(p.id),p)));
  saleEligible=new Set(saleKits.filter(p=>byCandidate.has(p.id)).map(p=>p.id));
  saleKits.push(...candidates.filter(p=>!saleKits.some(k=>k.id===p.id)));
  salePublicKits=candidates;
  for(const p of saleKits.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id))){
   const core=window.WWSolarClienteCore,code=core.publicKitCode(p.id),candidate=byCandidate.get(p.id)||p;
   const opt=element('option',code+' · '+(candidate.payload?core.commercialKitName(candidate,code):p.title)+' · '+money(Math.round(p.price*100)));
   opt.value=p.id;select.append(opt);
  }
  if(saleSnapshotHost()){
   $('sale-public-status').textContent=candidates.length.toLocaleString('pt-BR')+' kits públicos sincronizados e disponíveis para seleção.';
   renderPublicSaleKits();
  }
  select.disabled=false;
 }catch(e){
  if(epoch!==saleCatalogEpoch||!ready)return;
  saleKits=[];salePublicKits=[];saleEligible.clear();select.disabled=true;
  $('sale-public-status').textContent='Não foi possível sincronizar o catálogo. Atualize a página.';
  status('Não foi possível carregar os kits. Atualize a página.');
 }
}
async function saveSale(event){
 event.preventDefault();
 if(!ready||!db)return;
 const submit=$('sale-submit');submit.disabled=true;status('Registrando venda...');
 try{
  const name=$('sale-name').value.trim(),phone=$('sale-phone').value.trim();
  const sku=$('sale-kit').value,kit=saleKits.find(x=>x.id===sku);
  const quantity=Number($('sale-qty').value),total=parseBrlCents($('sale-total').value);
  const closed=$('sale-date').value,notes=$('sale-notes').value.trim();
  if(name.length<2||name.length>120||!/^[0-9+() -]{10,24}$/.test(phone)||
     !kit||!Number.isInteger(quantity)||quantity<1||quantity>99||
     !/^\d{4}-\d{2}-\d{2}$/.test(closed)||notes.length>500)
   throw Error('Confira os campos da venda.');
  if(!window.confirm('Confirmar venda fechada para '+name+' no valor de '+money(total)+'?'))
   {status('Registro cancelado.');return;}
  const {data:user,error:authError}=await db.auth.getUser();
  if(authError||user?.user?.app_metadata?.wwsolar_role!=='admin')throw Error('Sessão administrativa inválida.');
  // Confirma o cadastro comercial novamente antes de registrar a venda.
  const candidate=salePublicKits.find(x=>x.id===sku);
  if(candidate){
   const fresh=(await readPublicSaleCatalog()).find(p=>p.id===sku);
   if(!fresh||JSON.stringify(fresh)!==JSON.stringify(candidate))throw Error('Kit alterado. Atualize e confira novamente.');
  }else{
  const {data:commercial,error:commercialError}=await db.from('wwsolar_catalog')
   .select('id,title,price,active,approved').eq('id',sku).eq('kind','kit').eq('active',true).eq('approved',true).maybeSingle();
  if(commercialError||!commercial||commercial.title!==kit.title||Number(commercial.price)!==Number(kit.price))throw Error('Cadastro comercial alterado ou não liberado. Atualize a página.');
  }
  const {data,error}=await db.from('wwsolar_manual_sales_dev').insert({
   customer_name:name,customer_phone:phone,kit_sku:sku,kit_title:kit.title,
   quantity,agreed_total_cents:total,closed_on:closed,notes
  }).select('id').single();
  if(error||!data?.id)throw Error('Falha ao registrar. Confira a conexão e as permissões.');
  $('admin-sale-form').reset();
  $('sale-date').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  status('Venda registrada com sucesso. Código: '+data.id.slice(0,8).toUpperCase()+'.');
  await loadSales(true);
 }catch(e){status(e.message||'Não foi possível registrar a venda.');}
 finally{submit.disabled=false;}
}
async function loadSales(keepStatus=false){
 if(!ready||!db)return;
 const historyStatus=$('sale-history-status');historyStatus.textContent='Consultando histórico...';
 let result;try{result=await db.from('wwsolar_manual_sales_dev')
  .select('id,customer_name,customer_phone,kit_sku,kit_title,quantity,agreed_total_cents,closed_on,notes,created_at')
  .order('created_at',{ascending:false}).limit(100);}catch{historyStatus.textContent='Não foi possível consultar o histórico de vendas.';return;}
 const {data,error}=result;
 const target=$('admin-sales-list');target.replaceChildren();
 if(error){historyStatus.textContent='Não foi possível consultar o histórico de vendas.';return;}
 historyStatus.textContent=(data||[]).length+' venda(s) registrada(s).';
 if(!data?.length){target.append(element('p','Nenhuma venda registrada neste ambiente.','client-muted'));return;}
 for(const s of data){
  const card=element('article',undefined,'admin-order-card');
  const head=element('div',undefined,'admin-order-header');
  const info=element('div');
  info.append(element('strong',s.customer_name));
  info.append(element('small',s.customer_phone+' · '+s.closed_on.split('-').reverse().join('/')));
  head.append(info,element('strong',money(s.agreed_total_cents),'admin-order-money'),element('span','Fechada','admin-pill admin-pill-green'));
  card.append(head);
  const details=element('div',undefined,'admin-sale-summary');
  details.append(element('strong',s.quantity+' × '+s.kit_title),element('small',s.kit_sku));
  if(s.notes)details.append(element('p',s.notes));
  card.append(details);target.append(card);
 }
}
$('admin-signin-form').addEventListener('submit',signInAdmin);
$('admin-session-logout').addEventListener('click',()=>void signOutAdmin());
window.addEventListener('popstate',restorePanelFromUrl);
$('admin-tab-sales').addEventListener('click',()=>showPanel('sales'));
$('admin-tab-composer').addEventListener('click',()=>showPanel('composer'));
$('admin-tab-proposals').addEventListener('click',()=>{if(sellerReady)return;showPanel('proposals');});
function setSidebarCollapsed(collapsed){const root=$('admin-workspace'),toggle=$('admin-sidebar-toggle');root.classList.toggle('is-collapsed',collapsed);toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Expandir menu':'Recolher menu');toggle.title=collapsed?'Expandir menu':'Recolher menu';}
try{setSidebarCollapsed(localStorage.getItem('wwsolar.admin.sidebar')==='collapsed');}catch{}
$('admin-sidebar-toggle').addEventListener('click',()=>{const next=!$('admin-workspace').classList.contains('is-collapsed');setSidebarCollapsed(next);try{localStorage.setItem('wwsolar.admin.sidebar',next?'collapsed':'expanded');}catch{}});
$('admin-tab-sellers')?.addEventListener('click',()=>showPanel('sellers'));
// O iframe de propostas acompanha a altura do conteúdo. Enviamos a área
// visível do painel para que os diálogos apareçam junto à posição atual.
function sendProposalDialogViewport(){
 const frame=$('admin-proposals-frame'),content=document.querySelector('.admin-content');
 if(!frame?.hasAttribute('src')||!frame.getBoundingClientRect||!content?.getBoundingClientRect)return;
 const f=frame.getBoundingClientRect(),c=content.getBoundingClientRect();
 const bar=content.querySelector('.admin-session-bar')?.getBoundingClientRect?.();
 const stickyBottom=bar&&bar.top<=c.top+1&&bar.bottom>c.top?bar.bottom:c.top;
 const top=Math.max(0,f.top,c.top,stickyBottom);
 const bottom=Math.min(window.innerHeight,f.bottom,c.bottom);
 if(bottom-top<80)return;
 frame.contentWindow?.postMessage({type:'wwsolar:dialog-viewport',top:Math.max(0,top-f.top),height:bottom-top},proposalOrigin);
}
let proposalViewportQueued=false;
function scheduleProposalDialogViewport(){
 if(proposalViewportQueued)return;
 proposalViewportQueued=true;
 window.requestAnimationFrame(()=>{proposalViewportQueued=false;sendProposalDialogViewport();});
}
document.querySelector('.admin-content')?.addEventListener?.('scroll',scheduleProposalDialogViewport,{passive:true});
window.addEventListener('resize',scheduleProposalDialogViewport);
$('admin-proposals-frame')?.addEventListener?.('load',scheduleProposalDialogViewport);
window.addEventListener('message',async event=>{
 const frame=$('admin-proposals-frame');
 if(event.origin!==proposalOrigin||event.source!==frame.contentWindow)return;
 if(event.data?.type==='wwsolar:dialog-viewport-request'){
  sendProposalDialogViewport();return;
 }
 if(event.data?.type==='wwsolar:proposal-height'){
  const height=event.data.height;
  if(frame.hasAttribute('src')&&Number.isSafeInteger(height)&&height>0&&height<100000)
   frame.style.height=Math.max(560,height+8)+'px';
  return;
 }
 if(event.data?.type!=='wwsolar:proposal-session'||event.ports.length!==1)return;
 const port=event.ports[0];
 let accessToken=null;
 try{
  if((ready||sellerReady)&&!pendingSellerUser&&db&&frame.hasAttribute('src')){
   const {data,error}=await db.auth.getSession();
   if((ready||sellerReady)&&!pendingSellerUser&&frame.hasAttribute('src')&&!error)accessToken=data?.session?.access_token||null;
  }
 }catch{}
 port.postMessage({accessToken});
 port.close();
});
bindSaleAmount();
$('admin-sale-form').addEventListener('submit',saveSale);
$('sale-public-search').addEventListener('input',renderPublicSaleKits);
$('sale-public-kit').addEventListener('change',showPublicSaleDetail);
$('sale-refresh').addEventListener('click',()=>void loadSales());

// A composição usa somente o serviço privado; o navegador envia SKUs/quantidades.
let composerCatalog=[],composerLines=[{sku:'',quantity:1}],composerLoaded=false,composerLoading=false;
const composeStatus=m=>{$('admin-compose-status').textContent=m;};
let composeRequestSequence=0;
const composeQuantity=value=>{const n=Number(value);return Number.isSafeInteger(n)&&n>=1&&n<=999?n:0;};
async function privateCompositionRequest(body){
 if(cfg.privateKitAdminEnabled!==true||!ready||!db)throw Error('Serviço privado isolado indisponível.');
 const {data,error}=await db.functions.invoke('wwsolar-admin-kit-pricing',{body});
 if(error||!data||data.ok!==true)throw Error('Serviço privado indisponível.');
 return data;
}
const composeTotal=async()=>{
 if(!composerLoaded)return;
 const sequence=++composeRequestSequence;
 try{
  const response=await privateCompositionRequest({action:'composition',lines:composerLines});
  if(sequence!==composeRequestSequence)return;
  const calculated=response.composition;
  $('admin-compose-total').textContent=money(calculated.totalCents);
  $('admin-compose-power').textContent=calculated.panels
   ?calculated.panels+' módulo(s) · '+(calculated.powerWp/1000).toLocaleString('pt-BR',{maximumFractionDigits:3})+' kWp'
   :'';
  const displayed=$('admin-compose-rows').querySelectorAll('tr');
  calculated.rows.forEach((row,i)=>{
  const tr=displayed[i];if(!tr)return;
  const item=tr.querySelector('[data-compose-unit]');
  const total=tr.querySelector('[data-compose-subtotal]');
   if(item)item.textContent=row.product?money(row.product.unitCostCents):'—';
   if(total)total.textContent=row.product&&row.quantity?money(row.subtotalCents):'—';
  });
  composeStatus('Valores calculados pelo serviço administrativo privado.');
 }catch(_){
  if(sequence===composeRequestSequence)composeStatus('Composição privada indisponível. Nenhum custo foi lido ou calculado no navegador.');
 }
};
const composeCell=(tr,className,text)=>{
 const td=element('td',text,className);tr.append(td);return td;
};
// Menu na camada superior do navegador: não aumenta a altura da tabela.
let activeComposePopup=null;
function closeComposePopup(){
 if(!activeComposePopup)return;
 const {chooser,menu}=activeComposePopup;
 if(menu.matches(':popover-open'))menu.hidePopover();
 chooser.open=false;
 activeComposePopup=null;
}
function positionComposePopup(){
 if(!activeComposePopup)return;
 const {summary,menu}=activeComposePopup;
 const rect=summary.getBoundingClientRect();
 const viewportW=document.documentElement.clientWidth;
 const viewportH=document.documentElement.clientHeight;
 const width=Math.min(Math.max(rect.width,620),Math.max(120,viewportW-16));
 const left=Math.max(8,Math.min(rect.left,viewportW-width-8));
 const roomBelow=viewportH-rect.bottom-8;
 const roomAbove=rect.top-8;
 const above=roomBelow<160&&roomAbove>roomBelow;
 const height=Math.max(80,Math.min(230,above?roomAbove:roomBelow));
 menu.style.left=left+'px';
 menu.style.width=width+'px';
 menu.style.maxHeight=height+'px';
 menu.style.top=(above?Math.max(8,rect.top-height-2):rect.bottom+2)+'px';
}
window.addEventListener('scroll',positionComposePopup,true);
window.addEventListener('resize',positionComposePopup);
function renderComposition(){
 closeComposePopup();
 const tbody=$('admin-compose-rows');tbody.replaceChildren();
 const categories=new Map();
 for(const item of composerCatalog){
  if(!categories.has(item.category))categories.set(item.category,[]);
  categories.get(item.category).push(item);
 }
 composerLines.forEach((line,i)=>{
  const p=composerCatalog.find(x=>x.sku===line.sku)||null;
  const tr=document.createElement('tr');
  composeCell(tr,'admin-compose-code',p?.sku||'—');
  const categoryCell=composeCell(tr,'');
  const categorySelect=element('select');
  categorySelect.setAttribute('aria-label','Categoria da linha '+(i+1));
  const categoryPlaceholder=element('option','Selecione a categoria...');categoryPlaceholder.value='';
  categorySelect.append(categoryPlaceholder);
  for(const category of categories.keys()){
    const option=element('option',category);option.value=category;
    categorySelect.append(option);
  }
  const selectedCategory=p?.category||line.category||'';
  categorySelect.value=categories.has(selectedCategory)?selectedCategory:'';
  categorySelect.addEventListener('change',()=>{
    composerLines[i].category=categorySelect.value;
    composerLines[i].sku='';
    renderComposition();
  });
  categoryCell.append(categorySelect);
  const productCell=composeCell(tr,'');
  // O <select> nativo fecha ao alternar entre janelas. <details> mantém a
  // lista aberta mesmo quando o navegador perde o foco, até o usuário fechá-la.
  const productChooser=element('details',undefined,'admin-compose-product-chooser');
  const productSummary=element('summary',p?p.title+' — '+money(p.unitCostCents):'Selecione um equipamento...');
  productSummary.setAttribute('aria-label','Equipamento da linha '+(i+1));
  productChooser.append(productSummary);
  const productChoices=element('div',undefined,'admin-compose-product-choices');
  productChoices.setAttribute('role','group');
  productChoices.setAttribute('aria-label','Produtos disponíveis da linha '+(i+1));
  const listedProducts=categorySelect.value?(categories.get(categorySelect.value)||[]):composerCatalog;
  for(const product of listedProducts){
    const option=element('button',product.title+' — '+money(product.unitCostCents),'admin-compose-product-option');
    option.type='button';option.dataset.sku=product.sku;
    option.setAttribute('aria-pressed',String(line.sku===product.sku));
    option.addEventListener('click',()=>{
      composerLines[i].sku=product.sku;
      composerLines[i].category=categorySelect.value;
      if(!core.asQuantity(composerLines[i].quantity))composerLines[i].quantity=1;
      renderComposition();
    });
    productChoices.append(option);
  }
  // Popover manual permanece visível ao alternar janelas e não afeta o fluxo.
  productChoices.popover='manual';
  productSummary.addEventListener('click',event=>{
    event.preventDefault();
    if(activeComposePopup?.menu===productChoices){closeComposePopup();return;}
    closeComposePopup();
    productChooser.open=true;
    activeComposePopup={chooser:productChooser,summary:productSummary,menu:productChoices};
    productChoices.showPopover();
    positionComposePopup();
  });
  productCell.append(productChooser,productChoices);
  const qtyCell=composeCell(tr,'');
  const qty=element('input');qty.type='number';qty.min='1';qty.max='999';qty.step='1';
  qty.value=String(composeQuantity(line.quantity)||1);qty.inputMode='numeric';
  qty.setAttribute('aria-label','Quantidade da linha '+(i+1));
  qty.addEventListener('input',()=>{
    composerLines[i].quantity=composeQuantity(qty.value);
    void composeTotal();
  });
  qty.addEventListener('blur',()=>{
    if(!composeQuantity(qty.value)){composerLines[i].quantity=1;qty.value='1';void composeTotal();}
  });
  qtyCell.append(qty);
  const unit=composeCell(tr,'admin-compose-unit','—');unit.dataset.composeUnit='';
  const sub=composeCell(tr,'admin-compose-line','—');sub.dataset.composeSubtotal='';
  const removeCell=composeCell(tr,'');
  const remove=element('button','×','admin-compose-remove');remove.type='button';
  remove.title='Remover item';remove.setAttribute('aria-label','Remover linha '+(i+1));
  remove.addEventListener('click',()=>{
    composerLines.splice(i,1);
    if(!composerLines.length)composerLines.push({sku:'',quantity:1});
    renderComposition();
  });
  removeCell.append(remove);tbody.append(tr);
 });
 void composeTotal();
}
async function loadCompositionCatalog(force=false){
 if(!ready||!db)return;
 if(composerLoading)return;
 if(composerLoaded&&!force){renderComposition();return;}
 composerLoading=true;
 if(cfg.privateKitAdminEnabled!==true){
  $('admin-compose-workspace').hidden=true;
  composeStatus('Composição bloqueada até existir um serviço administrativo ligado a backend DEV isolado.');
  composerLoading=false;return;
 }
 composeStatus('Consultando os custos privados cadastrados...');
 try{
  const data=await privateCompositionRequest({action:'compositionCatalog'});
  const list=Array.isArray(data.products)?data.products:[];
  if(!list.length)throw Error('Nenhum custo disponível para este acesso administrativo.');
  composerCatalog=list;composerLoaded=true;
  $('admin-compose-workspace').hidden=false;
  const dates=[...new Set(list.map(x=>x.sourceDate).filter(Boolean))].sort();
  const stamp=dates.length===1?new Date(dates[0]+'T12:00:00').toLocaleDateString('pt-BR')
    :'datas de origem diversas';
  composeStatus(list.length+' equipamentos disponíveis · consulta privada ('+stamp+').');
  renderComposition();
 }catch(_){
  if(!composerLoaded)$('admin-compose-workspace').hidden=true;
  composeStatus('Não foi possível consultar os custos privados. Confirme a conta administrativa e sua conexão.');
 }finally{composerLoading=false;}
}


$('admin-compose-refresh').addEventListener('click',()=>void loadCompositionCatalog(true));
$('admin-compose-add').addEventListener('click',()=>{if(composerLines.length>=80){composeStatus('Limite de 80 linhas atingido.');return;}composerLines.push({sku:'',quantity:1});renderComposition();$('admin-compose-rows').querySelector('tr:last-child select')?.focus();});
$('admin-compose-clear').addEventListener('click',()=>{if(composerLines.some(x=>x.sku)&&!window.confirm('Limpar esta composição?'))return;composerLines=[{sku:'',quantity:1}];renderComposition();composeStatus('Composição limpa. Custos cadastrados preservados.');});
$('admin-compose-copy').addEventListener('click',async()=>{if(!composerLines.some(x=>x.sku)){composeStatus('Selecione ao menos um equipamento antes de copiar.');return;}try{const data=await privateCompositionRequest({action:'composition',lines:composerLines});if(!data.summary){composeStatus('Selecione ao menos um equipamento antes de copiar.');return;}await navigator.clipboard.writeText(data.summary);composeStatus('Composição copiada. Você pode enviar o resumo para revisão.');}catch(_){composeStatus('Composição privada indisponível; nada foi copiado.');}});

function renderTariffs(){
 if(!ready||!$('admin-tariffs-rows'))return;
 const core=window.WWSolarEconomia;
 if(!core){$('admin-tariff-status').textContent='Motor tarifario indisponivel. Atualize a pagina.';return;}
 const tbody=$('admin-tariffs-rows');tbody.replaceChildren();
 const fmt=x=>Number(x).toLocaleString('pt-BR',{minimumFractionDigits:5,maximumFractionDigits:5});
 for(const p of Object.values(core.policy.profiles)){
  const row=element('tr');
  for(const x of [p.reference,fmt(p.te),fmt(p.tusd),fmt(p.fioB),String(p.icms*100)+'%',(p.pis*100).toFixed(2)+'%',(p.cofins*100).toFixed(2)+'%',p.flag,p.fioBSource,p.reference===core.policy.reference?'Referência padrão':'Histórica'])row.append(element('td',x));
  tbody.append(row);
 }
}
function renderOfficialTariffs(){
 if(!ready||!$('admin-official-rows')||!window.WWSolarEconomia)return;
 const tbody=$('admin-official-rows');tbody.replaceChildren();
 const fmt=x=>x===null?'Não confirmado':Number(x).toLocaleString('pt-BR',{minimumFractionDigits:5,maximumFractionDigits:9});
 const dateBR=x=>x.split('-').reverse().join('/');
 for(const p of window.WWSolarEconomia.policy.periods){
  const row=element('tr');
  for(const x of [dateBR(p.start),dateBR(p.end),fmt(p.te),fmt(p.tusd),fmt(p.fioB),p.reh])row.append(element('td',x));
  tbody.append(row);
 }
}
// Tarifas: o rascunho pertence a uma competencia consultada explicitamente.
let tariffConsultedMonth=null,tariffOnlineResult=null,tariffRequestVersion=0;
const tariffFields=['te','tusd','fioB','icms','pis','cofins','flag','source'];
function clearTariffFields(form){
 for(const k of tariffFields)form.elements[k].value='';
 const preview=$('admin-tariff-preview');preview.textContent='';preview.hidden=true;
}
function setTariffActions(enabled){
 const form=$('admin-tariff-draft');
 if(!form)return;
 form.querySelector('button[type="submit"]').disabled=!enabled;
 $('admin-tariff-copy').disabled=!enabled;
}
function invalidateTariffMonth(){
 const form=$('admin-tariff-draft');
 if(!form)return;
 tariffRequestVersion++;tariffOnlineResult=null;tariffConsultedMonth=null;clearTariffFields(form);setTariffActions(false);
 if($('admin-tariff-online-result'))$('admin-tariff-online-result').textContent='';
 $('admin-tariff-status').textContent='Competência alterada. Consulte a base novamente antes de validar.';
}
function renderTariffPreview(d){
 const out=$('admin-tariff-preview');out.replaceChildren();
 const core=window.WWSolarEconomia,active=centralState?.versions.find(v=>v.id===centralState.active)?.draft??core.policy.profiles[core.policy.reference];
 const fmt=(n,max=12)=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:max});
 const rows=[['TE (R$/kWh)','te',1],['TUSD (R$/kWh)','tusd',1],['Fio B integral (R$/kWh)','fioB',1],['ICMS (%)','icms',100],['PIS (%)','pis',100],['COFINS (%)','cofins',100]];
 out.append(element('h3','Rascunho validado — '+d.reference));
 out.append(element('p','Comparação com '+(centralState?'a referência atual do simulador comercial':'a referência padrão (banco não confirmado)')+': '+active.reference+'. Nenhum valor foi ativado.'));
 const wrapper=element('div');wrapper.className='admin-compose-table-scroll';
 const table=element('table');table.className='eco-tariff-table';const head=element('thead'),hr=element('tr');
 for(const t of ['Parâmetro','Ativo','Rascunho','Diferença'])hr.append(element('th',t));head.append(hr);table.append(head);
 const body=element('tbody');
 for(const [label,key,scale] of rows){
  const tr=element('tr'),delta=(d[key]-active[key])*scale;
  for(const t of [label,fmt(active[key]*scale),fmt(d[key]*scale),Math.abs(delta)<1e-10?'Sem alteração':(delta>0?'+':'')+fmt(delta)])tr.append(element('td',t));body.append(tr);
 }
 const fr=element('tr');for(const t of ['Bandeira',active.flag,d.flag,active.flag===d.flag?'Sem alteração':'Alterada'])fr.append(element('td',t));body.append(fr);
 table.append(body);wrapper.append(table);out.append(wrapper,element('p','Fonte: '+d.source));out.hidden=false;
}
const tariffForm=$('admin-tariff-draft');
if(tariffForm){
 setTariffActions(false);
 tariffForm.elements.reference.addEventListener('input',invalidateTariffMonth);
 tariffForm.elements.reference.addEventListener('change',()=>{if(tariffConsultedMonth!==tariffForm.elements.reference.value)invalidateTariffMonth();});
}
$('admin-tariff-lookup')?.addEventListener('click',()=>{
 if(!ready||!window.WWSolarEconomia)return;
 const form=$('admin-tariff-draft'),status=$('admin-tariff-status');
 if(!form.elements.reference.reportValidity())return;
 try{
  tariffRequestVersion++;tariffOnlineResult=null;$('admin-tariff-online-result').textContent='';
  tariffConsultedMonth=null;setTariffActions(false);clearTariffFields(form);
  const r=window.WWSolarEconomia.policy.lookupMonth(form.elements.reference.value);
  if(r.period){
   for(const k of ['te','tusd','fioB'])if(r.period[k]!==null)form.elements[k].value=String(r.period[k]);
   form.elements.source.value='CSV ANEEL 26/11/2026; REH '+r.period.reh+(r.taxes?'; tributos observados em fatura da competência':'');
  }
  if(r.flag)form.elements.flag.value=r.flag;
  if(r.taxes)for(const k of ['icms','pis','cofins'])form.elements[k].value=String(Number((r.taxes[k]*100).toFixed(4)));
  const missing=[];
  if(!r.period)missing.push(r.reason+' — conferir datas do ciclo');
  else if(r.period.fioB===null)missing.push('Fio B integral não confirmado');
  if(!r.flag)missing.push('bandeira sem registro');
  if(!r.taxes)missing.push('tributos mensais pendentes');
  tariffConsultedMonth=r.month;setTariffActions(true);
  status.textContent=missing.length?'Consulta parcial: '+missing.join('; ')+'. Campos pendentes ficam vazios.':'Referências encontradas. Confira e valide o rascunho. Nada foi publicado.';
 }catch(err){status.textContent=err.message;}
});
$('admin-tariff-online')?.addEventListener('click',async()=>{
 if(!ready||!window.WWSolarAneel)return;
 const form=$('admin-tariff-draft'),btn=$('admin-tariff-online'),out=$('admin-tariff-online-result');
 if(!form.elements.reference.reportValidity())return;
 const month=form.elements.reference.value,version=++tariffRequestVersion;
 tariffOnlineResult=null;
 btn.disabled=true;out.textContent='Consultando a ANEEL. Nenhuma tarifa será alterada.';
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
  let response,payload;
  try{
   response=await fetch('/api/aneel?month='+encodeURIComponent(month),{signal:controller.signal,credentials:'omit'});
   payload=await response.json();
  }finally{clearTimeout(timer);}
  if(!response.ok||payload?.ok!==true){const err=new Error(payload?.code??'INVALID_RESPONSE');err.source=payload?.source;err.httpStatus=payload?.httpStatus;throw err;}
  const r=payload.result;
  if(!r||r.month!==month||!Array.isArray(r.periods))throw new Error('INVALID_RESPONSE');
  if(version!==tariffRequestVersion||form.elements.reference.value!==month)return;
  out.replaceChildren();
  out.append(element('h3','Consulta online experimental — '+month));
  const local=window.WWSolarEconomia.policy.lookupMonth(month);
  if(r.period){
   const fmt=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:12});
   for(const [label,k] of [['TE','te'],['TUSD','tusd'],['Fio B integral','fioB']]){
    const prev=local.period?.[k],same=typeof prev==='number'&&Math.abs(prev-r.period[k])<1e-9;
    out.append(element('p',label+': R$ '+fmt(r.period[k])+'/kWh · '+(prev==null?'Sem referência local':same?'Igual à base local':'Base local: R$ '+fmt(prev)+'/kWh')));
   }
   const br=x=>x.split('-').reverse().join('/');
   out.append(element('p','Vigência: '+br(r.period.start)+' a '+br(r.period.end)+' · '+r.period.reh));
  }else{
   out.append(element('p',r.periods.length>1?'Mais de uma vigência no mês; revisão do ciclo necessária.':'Sem vigência completa na fonte consultada.'));
  }
  out.append(element('p',r.flag?'Bandeira: '+r.flag.name+' · R$ '+r.flag.rate.toLocaleString('pt-BR',{maximumFractionDigits:6})+'/kWh':'Bandeira sem registro para o mês.'));
  out.append(element('p','Consulta informativa. Tributos não são obtidos pela ANEEL nesta consulta. A base local e o rascunho permanecem inalterados.'));
  if(r.period){
   tariffOnlineResult={month,result:r,queriedAt:payload.queriedAt};
   const apply=element('button','Usar dados online no rascunho');apply.type='button';apply.className='button button-outline';apply.addEventListener('click',applyOnlineTariff);out.append(apply);
  }
 }catch(err){if(version===tariffRequestVersion&&form.elements.reference.value===month){const labels={UPSTREAM_TIMEOUT:'Tempo limite da ANEEL',UPSTREAM_HTTP:'Resposta HTTP da ANEEL indisponível',UPSTREAM_DATA:'Dados da ANEEL incompletos ou inconsistentes',UPSTREAM_UNAVAILABLE:'Comunicação com a ANEEL indisponível',INVALID_MONTH:'Consulta disponível somente para 2026',PROD_ONLY:'Consulta restrita ao catálogo oficial',INVALID_RESPONSE:'Resposta inválida do intermediário'};const detail=labels[err.message]??'Falha na comunicação com o intermediário';const stage={componentes:'Componentes tarifárias',bandeiras:'Bandeiras tarifárias',validacao:'Validação dos dados',consulta:'Consulta'}[err.source];const http=Number.isInteger(err.httpStatus)?' (HTTP '+err.httpStatus+')':'';out.textContent=(stage?stage+' — ':'')+detail+http+'. Utilize a base importada. Nenhuma tarifa foi alterada.';}}
 finally{btn.disabled=false;}
});
function applyOnlineTariff(){
 if(!ready||!tariffOnlineResult)return;
 const form=$('admin-tariff-draft'),status=$('admin-tariff-status'),snapshot=tariffOnlineResult;
 if(snapshot.month!==form.elements.reference.value)return;
 try{
  const local=window.WWSolarEconomia.policy.lookupMonth(snapshot.month);
  const d=window.WWSolarEconomia.prepareOnlineDraft(snapshot.result,local.taxes,snapshot.queriedAt);
  clearTariffFields(form);
  for(const k of ['te','tusd','fioB','flag','source'])if(d[k]!=null)form.elements[k].value=typeof d[k]==='number'?String(Number(d[k].toFixed(12))):String(d[k]);
  if(d.taxes)for(const k of ['icms','pis','cofins'])form.elements[k].value=String(Number((d.taxes[k]*100).toFixed(4)));
  tariffConsultedMonth=snapshot.month;setTariffActions(true);
  status.textContent='Rascunho preenchido com dados online da ANEEL. '+(d.taxes?'Tributos da mesma competência, conforme base local. ':'Tributos mensais pendentes. ')+(d.flag?'':'Bandeira pendente. ')+'Nenhuma tarifa ativa foi alterada.';
 }catch(err){status.textContent=err.message;}
}
// D1 PROD: the server checks the authenticated role for each request.
let centralState=null,centralBusy=false;
const centralHost=()=>location.hostname==='catalogo.wwplatform.com.br';
async function centralRequest(body){
 const {data,error}=await db.auth.getSession();
 if(error||!data?.session?.access_token)throw Error('Sessão expirada. Entre novamente.');
 const headers={Authorization:'Bearer '+data.session.access_token};
 if(body)headers['Content-Type']='application/json';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetch('/api/tarifas-prod',{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:'no-store'});
  const d=await r.json();
  if(!r.ok||d?.ok!==true){const labels={AUTH_UNAVAILABLE:'Verificação administrativa indisponível.',AUTH_CONFIG:'Configuração de autenticação ausente no deploy.',AUTH_HTTP:'Supabase retornou erro HTTP na validação.',AUTH_TIMEOUT:'Tempo limite na validação Supabase.',AUTH_NETWORK:'Falha de conexão com Supabase.',AUTH_RESPONSE:'Resposta de autenticação inválida.',NOT_AUTHORIZED:'Acesso administrativo não autorizado.',STORAGE_UNAVAILABLE:'Banco tarifário ainda não conectado.',REFRESH_REQUIRED:'Outra sessão alterou o histórico. Atualize antes de repetir.',WRITE_NOT_CONFIRMED_REFRESH:'Gravação não confirmada. Atualize o histórico antes de repetir.',INVALID_TRANSITION:'Operação não permitida para esta versão.',DUPLICATE_TARIFF:'Já existe uma versão com os mesmos parâmetros. Utilize a versão cadastrada.'};throw Error((labels[d?.code]??'Operação não confirmada. Atualize o histórico antes de repetir.')+(Number.isInteger(d?.httpStatus)?' HTTP '+d.httpStatus:''));}
  if(!Number.isSafeInteger(d.state?.revision)||!Array.isArray(d.state?.versions)||!Array.isArray(d.state?.events))throw Error('Resposta inválida do banco tarifário.');
  return d.state;
 }finally{clearTimeout(timer);}
}
function centralStatus(t){$('admin-tariff-central-status').textContent=t;}
async function loadCentralTariffs(){
 const section=$('admin-tariff-central');if(!ready||!centralHost()||!section||centralBusy)return;
 section.hidden=false;centralBusy=true;centralState=null;renderCentralTariffs();centralStatus('Consultando banco tarifário...');
 try{centralState=await centralRequest();centralStatus('Banco tarifário conectado. A referência ativa é utilizada somente pelo simulador comercial.');}
 catch(err){centralStatus(err.message);}
 finally{centralBusy=false;renderCentralTariffs();}
}
async function centralAction(action,id,draft,expected){
 if(!ready||!centralHost()||centralBusy||!centralState||centralState.revision!==expected)return;
 if(!confirm('Confirmar operação? Ativar ou restaurar muda a referência utilizada nas novas simulações comerciais.'))return;
 centralBusy=true;renderCentralTariffs();centralStatus('Registrando no banco tarifário...');
 try{centralState=await centralRequest({action,id,draft,expectedRevision:expected,requestId:crypto.randomUUID()});centralStatus('Operação confirmada pelo servidor.');}
 catch(err){centralState=null;centralStatus(err.message);}
 finally{centralBusy=false;renderCentralTariffs();}
}
function renderCentralTariffs(){
 const out=$('admin-tariff-central-list');if(!out)return;out.replaceChildren();
 const s=centralState;if(!s||centralBusy)return;
 const selected=s.versions.find(v=>v.id===s.active);
 out.append(element('p','Referência ativa do simulador comercial: '+(selected?selected.draft.reference+' · '+selected.id.slice(0,8):'padrão do código')));
 if(selected)out.append(button('Restaurar padrão central',()=>void centralAction('restore_default',null,null,s.revision)));
 if(!s.versions.length)out.append(element('p','Nenhuma versão central salva.'));
 for(const v of [...s.versions].reverse()){
  const row=element('div',undefined,'eco-sandbox-entry');
  row.append(element('strong',v.draft.reference+' · '+v.id.slice(0,8)+' · '+(s.active===v.id?'Ativa no simulador comercial':v.state)));
  row.append(element('p','TE '+v.draft.te+' | TUSD '+v.draft.tusd+' | Fio B '+v.draft.fioB+' | '+v.draft.flag));
  row.append(element('p','Fonte: '+v.draft.source));
  if(v.state==='salvo')row.append(button('Aprovar no banco tarifário',()=>void centralAction('approve',v.id,null,s.revision)));
  if(v.state==='aprovado'&&v.id!==s.active)row.append(button('Ativar / restaurar no banco tarifário',()=>void centralAction('activate',v.id,null,s.revision)));
  out.append(row);
 }
 if(s.events.length){out.append(element('h3','Histórico central — últimas 50 ações'));const labels={save:'Salvou',approve:'Aprovou',activate:'Ativou / restaurou',restore_default:'Restaurou padrão'};
  for(const e of [...s.events].reverse())out.append(element('p',date(e.at)+' · '+labels[e.action]+' · '+(e.id?.slice(0,8)??'padrão')+' · Administrador '+e.actor.slice(0,8)));
 }
}
function addCentralSave(d,out){
 if(!centralHost())return;
 const b=button('Salvar versão no banco tarifário',()=>{try{
  if(!centralState||centralBusy)throw Error('Consulte o banco tarifário antes de salvar.');
  if(centralState.versions.some(v=>['reference','te','tusd','fioB','icms','pis','cofins','flag'].every(k=>v.draft[k]===d[k])))throw Error('Já existe uma versão com os mesmos parâmetros. Utilize a versão cadastrada.');
  const current=tariffDraft();if(!current||JSON.stringify(current)!==JSON.stringify(d))throw Error('Valide novamente o rascunho.');
  void centralAction('save',null,current,centralState.revision);
 }catch(err){centralStatus(err.message);$('admin-tariff-status').textContent=err.message;}});
 out.append(b);
}
$('admin-tariff-central-refresh')?.addEventListener('click',()=>void loadCentralTariffs());
function tariffDraft(){
 if(!ready||!window.WWSolarEconomia)return null;
 const form=$('admin-tariff-draft');
 if(tariffConsultedMonth!==form.elements.reference.value)throw new Error('Consulte a competência selecionada antes de validar.');
 if(!form.reportValidity())return null;
 const data=Object.fromEntries(new FormData(form));
 const d={reference:data.reference,source:data.source,flag:data.flag};
 for(const key of ['te','tusd','fioB'])d[key]=Number(data[key]);
 for(const key of ['icms','pis','cofins'])d[key]=Number(data[key])/100;
 return window.WWSolarEconomia.validateTariffDraft(d);
}
$('admin-tab-tariffs')?.addEventListener('click',()=>showPanel('tariffs'));
$('admin-tariff-draft')?.addEventListener('submit',ev=>{
 ev.preventDefault();if(!ready)return;
 const out=$('admin-tariff-preview'),status=$('admin-tariff-status');out.textContent='';out.hidden=true;
 try{const d=tariffDraft();if(!d)return;renderTariffPreview(d);addCentralSave(d,out);status.textContent='Rascunho validado. Nenhuma tarifa ativa foi alterada.';}
 catch(err){status.textContent=err.message;}
});
$('admin-tariff-draft')?.addEventListener('input',()=>{if(!ready)return;$('admin-tariff-preview').textContent='';$('admin-tariff-preview').hidden=true;$('admin-tariff-status').textContent='Valide novamente apos editar.';});
$('admin-tariff-copy')?.addEventListener('click',async()=>{
 if(!ready)return;
 try{const d=tariffDraft();if(!d)return;await navigator.clipboard.writeText(JSON.stringify(d,null,2));$('admin-tariff-status').textContent='Rascunho copiado para revisao. Nao publicado.';}
 catch(err){$('admin-tariff-status').textContent='Nao foi possivel copiar: '+err.message;}
});

let ecrState=null,ecrBusy=false;
const ecrStatus=t=>$('admin-ecr-status').textContent=t;
async function loadEcr(body){
 if(!ready||!centralHost()||ecrBusy)return;
 if(body&&!confirm('Confirmar esta operação no cenário ECR comercial de estudo? Não altera faturamento oficial.'))return;
 ecrBusy=true;$('admin-ecr-central').hidden=false;$('admin-ecr-save').disabled=true;$('admin-ecr-refresh').disabled=true;
 $('admin-ecr-list').replaceChildren();ecrStatus('Consultando banco ECR...');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const {data,error}=await db.auth.getSession();if(error||!data?.session?.access_token)throw Error('Sessão expirada.');
  const headers={Authorization:'Bearer '+data.session.access_token};if(body)headers['Content-Type']='application/json';
  const r=await fetch('/api/ecr-prod',{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:controller.signal});
  const result=await r.json();if(!r.ok||result?.ok!==true)throw Error('Operação não confirmada ('+(result?.code??r.status)+'). Atualize o histórico antes de repetir.');
  if(!Number.isSafeInteger(result.state?.revision)||!Array.isArray(result.state?.versions)||!Array.isArray(result.state?.events))throw Error('Resposta inválida.');
  ecrState=result.state;ecrStatus('Banco ECR conectado · revisão '+ecrState.revision+'.');
 }catch(e){ecrState=null;ecrStatus(e.message);}
 finally{clearTimeout(timer);ecrBusy=false;$('admin-ecr-save').disabled=!ecrState;$('admin-ecr-refresh').disabled=false;renderEcrAdmin();}
}
function ecrAction(action,id,draft){if(!ecrState||ecrBusy)return;void loadEcr({action,id,draft,expectedRevision:ecrState.revision,requestId:crypto.randomUUID()});}
function renderEcrAdmin(){
 const out=$('admin-ecr-list');out.replaceChildren();if(!ecrState||ecrBusy)return;
 const s=ecrState;out.append(element('p','Cenário de estudo ativo: '+(s.active?s.active.slice(0,8):'nenhum cenário ativo')));
 if(s.active)out.append(button('Restaurar padrão ECR',()=>ecrAction('restore_default',null,null)));
 for(const v of [...s.versions].reverse()){
  const d=v.draft,row=element('div',undefined,'eco-sandbox-entry');
  row.append(element('strong',v.id.slice(0,8)+' · '+(v.id===s.active?'Ativo no estudo':v.state)+' · '+d.regulatoryStatus+' (declarado)'));
  row.append(element('p','Fator '+(d.factor*100).toLocaleString('pt-BR')+'% | TE SCEE '+d.teScee+' | TUSD SCEE '+d.tusdScee+' | Fio B '+d.fioB+' | '+d.start+' a '+d.end));
  row.append(element('p','Fonte: '+d.source));
  if(v.state==='salvo')row.append(button('Aprovar estudo',()=>ecrAction('approve',v.id,null)));
  if(v.state==='aprovado'&&v.id!==s.active)row.append(button('Ativar estudo comercial',()=>ecrAction('activate',v.id,null)));
  out.append(row);
 }
 if(s.events.length){out.append(element('h3','Histórico ECR'));for(const e of [...s.events].reverse())out.append(element('p',date(e.at)+' · '+({save:'Salvou',approve:'Aprovou',activate:'Ativou',restore_default:'Restaurou padrão'}[e.action]??e.action)+' · '+(e.id?.slice(0,8)??'padrão')));}
}
$('admin-ecr-refresh')?.addEventListener('click',()=>void loadEcr());
$('admin-ecr-draft')?.addEventListener('submit',ev=>{
 ev.preventDefault();if(!ready||!ecrState||ecrBusy)return;
 try{const d=Object.fromEntries(new FormData(ev.currentTarget)),ref=window.WWSolarECR.reference;
 const draft=window.WWSolarECR.validateStudyDraft({year:2027,start:ref.start,end:ref.end,teScee:Number(d.teScee),tusdScee:Number(d.tusdScee),fioB:Number(d.fioB),factor:Number(d.factor)/100,regulatoryStatus:d.regulatoryStatus,source:d.source});
 ecrAction('save',null,draft);}catch(e){ecrStatus(e.message);}
});


// Gestão de vendedores (somente superadmin) e troca obrigatória de senha (vendedor).
const SELLER_ERRORS={
 invalid_full_name:'Informe o nome completo do vendedor (2 a 120 caracteres).',
 invalid_email:'Informe um e-mail válido.',
 invalid_new_password:'Use uma senha pessoal com 12 a 128 caracteres, diferente da senha provisória.',
 cannot_create_seller:'Não foi possível cadastrar. Confira se este e-mail já possui conta.',
 seller_not_found:'Vendedor não encontrado.',
 seller_inactive:'Este vendedor está desativado.',
 superadmin_required:'Área restrita ao superadmin.',
 not_authorized:'Acesso não autorizado.',
 not_allowed:'Operação não permitida para esta conta.',
 superadmin_check_unavailable:'Verificação de superadmin temporariamente indisponível.'
};
async function sellersRequest(body){
 const {data,error}=await db.functions.invoke('wwsolar-sellers',{body});
 if(error){
  let code='';
  try{const ctx=await error.context?.json?.();code=ctx?.error||'';}catch{}
  const err=new Error(SELLER_ERRORS[code]||'Não foi possível concluir a operação.');
  err.code=code;
  throw err;
 }
 if(data?.error){
  const err=new Error(SELLER_ERRORS[data.error]||'Não foi possível concluir a operação.');
  err.code=data.error;
  throw err;
 }
 return data;
}
let fotusEpoch=0;
async function probeFotus(){
 if(location.hostname!=="feat-auditoria-catalogo-dev.ww-solar.pages.dev")return;
 const epoch=fotusEpoch;
 try{
  const {data}=await db.auth.getSession();
  const res=await fetch("/api/fotus-dev",{method:"HEAD",cache:"no-store",headers:{Authorization:"Bearer "+data.session.access_token}});
  if(epoch===fotusEpoch&&res.ok)setupFotus();
 }catch{}
}
function clearFotus(){
 fotusEpoch++;
 $('fotus-dev')?.replaceChildren();
}
function setupFotus(){
 clearFotus();
 if(location.hostname!=='feat-auditoria-catalogo-dev.ww-solar.pages.dev'||!ready)return;
 const root=$('fotus-dev');
 const add=(parent,tag,label)=>{
  const el=document.createElement(tag);el.textContent=label;parent.append(el);return el;
 };
 const button=add(root,'button','Consultar Fotus · DEV');
 button.type='button';
 const panel=add(root,'div','');
 button.onclick=async()=>{
  const epoch=++fotusEpoch;
  panel.replaceChildren();
  button.disabled=true;
  try{
   const {data}=await db.auth.getSession();
   const token=data?.session?.access_token;
   if(!token)throw Error();
   const get=async format=>{
    const res=await fetch('/api/fotus-dev?format='+format,{cache:'no-store',headers:{Authorization:'Bearer '+token}});
    if(!res.ok||epoch!==fotusEpoch)throw Error();
    return res;
   };
   const records=await (await get('json')).json();
   if(epoch!==fotusEpoch)return;
   if(!Array.isArray(records)||!records.length)throw Error();
   add(panel,'h2','Fotus · '+records.length+' candidatos');
   add(panel,'p','Triagem STC preliminar. Sem homologação técnica ou publicação comercial.');
   const fields=add(panel,'select','');
   fields.setAttribute('aria-label','Campo de pesquisa');
   add(fields,'option','Todos os campos').value='';
   for(const key of new Set(records.flatMap(Object.keys)))add(fields,'option',key).value=key;
   const query=add(panel,'input','');query.placeholder='Pesquisar valor ou componente';
   const status=add(panel,'select','');status.setAttribute('aria-label','Status STC');
   add(status,'option','Todos os status').value='';
   const counts=new Map();
   for(const r of records)counts.set(r.status_stc,(counts.get(r.status_stc)||0)+1);
   for(const [s,n] of counts)add(status,'option',s+' ('+n+')').value=s;
   const info=add(panel,'p',''),list=add(panel,'div','');
   const prev=add(panel,'button','Anterior'),next=add(panel,'button','Próxima');
   let page=0;
   function render(){
    const term=query.value.trim().toLowerCase();
    const rows=records.filter(r=>(!status.value||r.status_stc===status.value)&&
     (!term||String(JSON.stringify(fields.value?r[fields.value]:r)).toLowerCase().includes(term)));
    info.textContent=rows.length+' resultados · página '+(page+1);
    list.replaceChildren();
    for(const r of rows.slice(page*25,page*25+25)){
     const detail=add(list,'details','');
     add(detail,'summary',r.kit_id+' · '+r.potencia_real_kwp+' kWp · '+r.inversor_fabricante+' · '+(r.status_stc==='PASSA_LIMITES_CONHECIDOS'?'Passou na triagem STC':r.status_stc));
     const pre=add(detail,'pre',JSON.stringify(r,null,2));
     pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';
    }
    prev.disabled=!page;next.disabled=(page+1)*25>=rows.length;
   }
   fields.onchange=status.onchange=query.oninput=()=>{page=0;render();};
   prev.onclick=()=>{page--;render();};next.onclick=()=>{page++;render();};
   render();
   for(const fmt of ['csv','json'])add(panel,'button','Baixar '+fmt.toUpperCase()).onclick=async()=>{
    try{
     const blob=await (await get(fmt)).blob();
     if(epoch!==fotusEpoch)return;
     const a=document.createElement('a');a.href=URL.createObjectURL(blob);
     a.download='WW-Fotus-Consolidado.'+fmt;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }catch{if(epoch===fotusEpoch)info.textContent='Download indisponível.';}
   };
   add(panel,'button','Fechar consulta').onclick=setupFotus;
  }catch{if(epoch===fotusEpoch)panel.textContent='Base privada indisponível ou acesso negado.';}
  finally{button.disabled=false;}
 };
}
async function probeSuperAdminSellers(){
 if(!ready||!db)return;
 try{
  const result=await sellersRequest({action:'list'});
  if(!ready)return;
  superAdmin=true;
  sellersList=Array.isArray(result.sellers)?result.sellers:[];
  $('admin-tab-sellers').hidden=false;
  renderSellers();
  if(requestedPanel()==='sellers')showPanel('sellers',false);
 }catch{
  superAdmin=false;
  $('admin-tab-sellers').hidden=true;
 }
}
async function loadSellers(keepStatus=false){
 if(!ready||!superAdmin||!db||sellersBusy)return;
 sellersBusy=true;
 if(!keepStatus)sellerStatus('Consultando vendedores...');
 try{
  const result=await sellersRequest({action:'list'});
  sellersList=Array.isArray(result.sellers)?result.sellers:[];
  renderSellers();
  if(!keepStatus)sellerStatus(sellersList.length+' vendedor(es) cadastrado(s).');
 }catch(e){
  sellerStatus(e.message||'Não foi possível consultar os vendedores.');
 }finally{sellersBusy=false;}
}
function renderSellers(){
 const out=$('admin-sellers-list');if(!out)return;out.replaceChildren();
 if(!sellersList.length){out.append(element('p','Nenhum vendedor cadastrado até o momento.','client-muted'));return;}
 for(const s of sellersList){
  const row=element('div',undefined,'admin-client-row');
  const info=element('div');
  info.append(element('strong',s.full_name));
  const pwdNote=s.password_change_required?'Aguardando troca de senha':'Senha pessoal definida';
  info.append(element('small',s.email+' · '+pwdNote+' · Cadastro: '+date(s.created_at)));
  const pill=element('span',s.active?'Ativo':'Desativado','admin-pill'+(s.active?' admin-pill-green':''));
  const actions=element('div',undefined,'admin-seller-row-actions');
  if(s.active){
   actions.append(button('Redefinir senha',()=>void resetSellerPassword(s)));
   actions.append(button('Desativar acesso',()=>void setSellerActive(s,false)));
  }else{
   actions.append(button('Reativar acesso',()=>void setSellerActive(s,true)));
  }
  row.append(info,pill,actions);
  out.append(row);
 }
}
async function createSeller(event){
 event.preventDefault();
 if(!ready||!superAdmin||!db||sellersBusy)return;
 const fullName=$('seller-full-name').value.trim().replace(/\s+/g,' ');
 const email=$('seller-email').value.trim().toLowerCase();
 if(fullName.length<2||fullName.length>120){sellerStatus(SELLER_ERRORS.invalid_full_name);return;}
 if(!email){sellerStatus(SELLER_ERRORS.invalid_email);return;}
 const submit=$('seller-submit');submit.disabled=true;sellersBusy=true;
 clearSellerCredential();
 sellerStatus('Cadastrando vendedor e gerando senha provisória...');
 try{
  const result=await sellersRequest({action:'create',full_name:fullName,email});
  $('admin-seller-form').reset();
  showSellerCredential(result.seller,result.password,result.access_url||new URL('/admin',location.origin).href);
  sellerStatus('Vendedor cadastrado. Envie a senha provisória agora — ela é exibida uma única vez.');
  sellersBusy=false;
  await loadSellers(true);
 }catch(e){
  sellerStatus(e.message||'Não foi possível cadastrar o vendedor.');
 }finally{sellersBusy=false;submit.disabled=false;}
}
async function setSellerActive(seller,active){
 if(!ready||!superAdmin||!db||sellersBusy)return;
 const msg=active
  ?'Reativar o acesso de '+seller.full_name+' ('+seller.email+') às propostas?'
  :'Desativar o acesso de '+seller.full_name+' ('+seller.email+')? Novas emissões serão bloqueadas imediatamente e as propostas já emitidas permanecem no histórico.';
 if(!window.confirm(msg))return;
 sellersBusy=true;clearSellerCredential();
 sellerStatus(active?'Reativando vendedor...':'Desativando vendedor...');
 try{
  await sellersRequest({action:'set_active',user_id:seller.user_id,active});
  sellerStatus(active?'Acesso reativado.':'Acesso desativado imediatamente. Histórico preservado.');
  sellersBusy=false;
  await loadSellers(true);
 }catch(e){
  sellerStatus(e.message||'Não foi possível atualizar o acesso.');
 }finally{sellersBusy=false;}
}
async function resetSellerPassword(seller){
 if(!ready||!superAdmin||!db||sellersBusy)return;
 if(!window.confirm('Gerar nova senha provisória para '+seller.full_name+' ('+seller.email+')? O vendedor precisará definir uma nova senha pessoal no próximo acesso.'))return;
 sellersBusy=true;clearSellerCredential();
 sellerStatus('Gerando nova senha provisória...');
 try{
  const result=await sellersRequest({action:'reset_password',user_id:seller.user_id});
  showSellerCredential(result.seller,result.password,result.access_url||new URL('/admin',location.origin).href);
  sellerStatus('Nova senha provisória gerada (exibição única).');
  sellersBusy=false;
  await loadSellers(true);
 }catch(e){
  sellerStatus(e.message||'Não foi possível redefinir a senha.');
 }finally{sellersBusy=false;}
}
async function saveSellerPassword(event){
 event.preventDefault();
 if(!db||!pendingSellerUser)return;
 const first=$('seller-new-password').value,second=$('seller-confirm-password').value;
 if(first.length<12||first.length>128||first.trim().length<12){sellerSetupStatus('Use uma senha pessoal com 12 a 128 caracteres. Uma frase simples de memorizar é aceita.');return;}
 if(/^GDWW-/i.test(first)){sellerSetupStatus('Escolha uma senha pessoal diferente da senha provisória.');return;}
 if(first!==second){sellerSetupStatus('As duas senhas não coincidem.');return;}
 const submit=$('seller-save-password');submit.disabled=true;
 sellerSetupStatus('Salvando sua senha pessoal...');
 try{
  const result=await sellersRequest({action:'complete_setup',new_password:first});
  if(result?.completed!==true)throw Error('Não foi possível concluir a troca de senha.');
  const email=pendingSellerUser.email;
  $('seller-new-password').value='';$('seller-confirm-password').value='';
  // Inicia sessão nova com a senha pessoal em vez de reaproveitar token anterior.
  const {data:session,error:signInError}=await db.auth.signInWithPassword({email,password:first});
  if(signInError||!session?.user){
   pendingSellerUser=null;
   $('seller-password-setup').hidden=true;
   $('admin-signin').hidden=false;
   $('admin-signin-status').textContent='Senha pessoal salva. Entre novamente com seu e-mail e a nova senha.';
   return;
  }
  if(session.user.app_metadata?.wwsolar_password_change_required===true)
   throw Error('A liberação do acesso ainda está pendente.');
  pendingSellerUser=null;
  await enterSeller(session.user);
 }catch(e){
  sellerSetupStatus(e.message||'Não foi possível salvar a senha pessoal.');
 }finally{submit.disabled=false;}
}
$('admin-seller-form')?.addEventListener('submit',createSeller);
$('seller-refresh')?.addEventListener('click',()=>void loadSellers());
$('seller-cred-hide')?.addEventListener('click',clearSellerCredential);
$('seller-cred-copy')?.addEventListener('click',async()=>{
 if(!visibleCredential)return;
 const text='Acesso às propostas WW Solar\nVendedor: '+visibleCredential.name+'\nEndereço: '+visibleCredential.url+'\nE-mail: '+visibleCredential.email+'\nSenha provisória: '+visibleCredential.password+'\nNo primeiro acesso será solicitada a criação de uma senha pessoal.';
 try{await navigator.clipboard.writeText(text);sellerStatus('Dados de acesso copiados.');}
 catch{sellerStatus('Não foi possível copiar automaticamente. Copie os campos exibidos acima.');}
});
$('seller-password-setup-form')?.addEventListener('submit',saveSellerPassword);
$('seller-password-cancel')?.addEventListener('click',()=>void signOutAdmin());

void init();
})();

