(()=>{
'use strict';
const $=id=>document.getElementById(id);
const cfg=window.WWSOLAR_CLIENTE_CONFIG||{};
const KB=window.WWSolarKitBuilder;
const PRIVATE_FUNCTION='wwsolar-admin-kit-pricing';
const S={db:null,user:null,products:[],drafts:[],result:null,ready:false,renderSequence:0};
const fmt=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const setStatus=message=>{$('kit-admin-status').textContent=message;};
const el=(tag,text,cl)=>{
  const n=document.createElement(tag);
  if(text!==undefined&&text!==null)n.textContent=String(text);
  if(cl)n.className=cl;
  return n;
};
const cat=x=>String(x?.payload?.categoria||'').toLowerCase();
const addOption=(select,value,label)=>{
  const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);
};
function privateReady(){return cfg.privateKitAdminEnabled===true;}
async function privateRequest(body){
  if(!privateReady()||!S.db)throw Error('Serviço administrativo privado indisponível.');
  const {data,error}=await S.db.functions.invoke(PRIVATE_FUNCTION,{body});
  if(error||!data||data.ok!==true)throw Error('Serviço administrativo privado indisponível.');
  return data;
}
function renderInputs(){
  const select=$('kit-preset');
  select.replaceChildren();
  for(const item of S.drafts){
    addOption(select,item.code,item.code+' · '+item.panels+' módulos · '+(item.panels*0.625).toFixed(2).replace('.',',')+' kWp (ref. 625 W)');
  }
  select.value=S.drafts.some(x=>x.code==='WW-04')?'WW-04':S.drafts[0]?.code||'';
  const modules=$('kit-module');
  modules.replaceChildren();
  for(const p of S.products.filter(x=>cat(x)==='modulos')){
    const power=KB.wattsFromTitle(p.title);
    if(power)addOption(modules,p.id,p.id+' · '+power+' W · '+p.title.replace(/^MODULO\s*/,''));
  }
  modules.value=KB.MODULE_SKU;
  if(!modules.value)modules.selectedIndex=0;
}
function selectedDraft(){return S.drafts.find(d=>d.code===$('kit-preset').value);}
function selectedModule(){return S.products.find(p=>p.id===$('kit-module').value);}
function selection(){
  const draft=selectedDraft();
  if(!draft)throw Error('Modelo indisponível.');
  const dcText=$('kit-dc-inputs').value.trim();
  const redText=$('kit-red-meters').value.trim();
  const blackText=$('kit-black-meters').value.trim();
  return {
    draftCode:draft.code,moduleSku:$('kit-module').value,
    roof:$('kit-roof').value,inverterSku:$('kit-inverter').value,
    dcInputs:dcText?Number(dcText):null,
    redMeters:redText?Number(redText):null,
    blackMeters:blackText?Number(blackText):null
  };
}
function recalcInverters(){
  const draft=selectedDraft(),p=selectedModule();
  if(!draft||!p)return;
  const kwp=draft.panels*KB.wattsFromTitle(p.title)/1000;
  const list=KB.inverterCandidates(S.products,kwp);
  const select=$('kit-inverter'),prev=select.value;
  select.replaceChildren();
  if(!list.length)addOption(select,'','Nenhum inversor único atende à triagem de 0,77');
  for(const x of list)addOption(select,x.sku,x.kw+' kW · '+x.title);
  if(list.some(x=>x.sku===prev))select.value=prev;
}
function showTechnical(result){
  $('kit-output-heading').textContent=result.code+' · '+result.panels+' módulos';
  $('kit-power-line').textContent=result.roofLabel+' · '+result.moduleWp+' W por módulo';
  $('kit-power').textContent=result.kwp.toFixed(2).replace('.',',')+' kWp';
  $('kit-ac-ref').textContent=result.dcToAcReference.toFixed(2).replace('.',',')+' kW';
  $('kit-roof-qty').textContent=String(Math.ceil(result.panels/4))+' kits';
  $('kit-cable').textContent=result.estimatedTotalMeters+' m / '+result.cableGauge+' mm²';
  $('kit-total-cost').textContent='Aguardando serviço autorizado';
  $('kit-sale-price').textContent='Aguardando serviço autorizado';
  $('kit-price-caveat').textContent='Os valores administrativos são consultados pelo serviço autenticado.';
  $('kit-source-note').textContent='A composição técnica é preliminar; valores privados são calculados no servidor.';
  const tbody=$('kit-bom-body');tbody.replaceChildren();
  for(const row of result.rows){
    const tr=el('tr'),first=el('td');
    first.append(el('strong',row.label),el('small',row.sku||'SKU pendente'),el('small',row.assumption,'kit-sku-note'));
    tr.append(first,el('td',row.qty===null?'A definir':row.qty+' un','kit-qty-cell'),
      el('td','Aguardando autorização','kit-missing'),el('td','—','kit-subtotal'));
    tbody.append(tr);
  }
}
function showPrivateResult(result){
  S.result=result;
  $('kit-source-note').textContent=result.estimatedLines
    ?result.estimatedLines+' linha(s) estimada(s) · '+result.verifiedLines+' linha(s) confirmada(s). Revisão administrativa necessária.'
    :'Custos confirmados: '+result.verifiedLines+' linha(s). Campos pendentes impedem a composição completa.';
  const tbody=$('kit-bom-body');tbody.replaceChildren();
  const byId=new Map(S.products.map(p=>[p.id,p]));
  for(const row of result.rows){
    const tr=el('tr'),first=el('td');
    first.append(el('strong',row.label),el('small',row.sku||'SKU pendente'),el('small',row.assumption,'kit-sku-note'));
    const qty=el('td',row.qty===null?'A definir':row.qty+' un','kit-qty-cell'),value=el('td');
    if(row.sku&&byId.has(row.sku)&&row.qty!==null){
      value.append(el('strong',row.unitCost===null?'Pendente':fmt(row.unitCost),'kit-derived-cost'));
      const source=row.costSource==='confirmado'?'Custo confirmado no cadastro':
        row.costSource==='estimado_revisar'?'Estimativa · revisar atualização':
        row.costSource==='estimado'?'Estimativa administrativa':'Sem base de cálculo válida';
      value.append(el('small',source,'kit-price-provenance'));
      if(row.costSourceDetail)value.append(el('small',row.costSourceDetail,'kit-sku-note'));
      const details=el('details',undefined,'kit-override-cost'),summary=el('summary','Corrigir custo de aquisição');
      const wrap=el('div',undefined,'kit-cost-edit'),input=el('input');
      input.type='text';input.inputMode='decimal';input.maxLength=15;
      input.setAttribute('aria-label','Informar custo confirmado do SKU '+row.sku);
      input.value=row.costSource==='confirmado'?row.unitCost.toFixed(2).replace('.',','):'';
      input.placeholder='Custo real';input.dataset.sku=row.sku;
      const button=el('button','Salvar');button.type='button';button.className='kit-cost-save';button.dataset.sku=row.sku;
      wrap.append(input,button);details.append(summary,wrap);value.append(details);
    }else value.append(el('span','Aguardar confirmação','kit-missing'));
    tr.append(first,qty,value,el('td',row.subtotal===null?'—':fmt(row.subtotal),'kit-subtotal'));tbody.append(tr);
  }
  $('kit-total-cost').textContent=result.cost===null?'Pendente':fmt(result.cost);
  $('kit-sale-price').textContent=result.previewPrice===null?'Pendente':fmt(result.previewPrice);
  $('kit-price-caveat').textContent=result.previewPrice===null
    ?'Preço interno indisponível até a revisão de itens e quantidades.'
    :result.pricingStatus==='estimado'
      ?'ESTIMATIVA INTERNA: validar custos, materiais e aprovação antes de qualquer liberação.'
      :'REFERÊNCIA INTERNA: sujeita a análise técnica, estoque, frete e aprovação.';
  const risks=$('kit-risks');risks.replaceChildren();
  for(const warning of [...result.risks,...result.missingCosts.map(x=>'Revisar: '+x)])risks.append(el('li',warning));
  $('kit-progress').textContent=S.drafts.length+' modelos · 3 coberturas · '+
    S.products.filter(x=>cat(x)==='modulos').length+' módulos disponíveis · '+result.estimatedLines+' linha(s) estimada(s) · RASCUNHOS';
}
async function render(){
  if(!S.ready)return;
  const seq=++S.renderSequence;
  try{
    const choice=selection(),draft=selectedDraft();
    const technical=KB.compose({panels:draft.panels,moduleSku:choice.moduleSku,roof:choice.roof,
      inverterSku:choice.inverterSku,dcInputs:choice.dcInputs,redMeters:choice.redMeters,
      blackMeters:choice.blackMeters,products:S.products});
    showTechnical(technical);
    setStatus('Calculando composição administrativa no serviço privado…');
    const response=await privateRequest({action:'calculate',selection:choice});
    if(seq!==S.renderSequence)return;
    if(!response.result||response.result.code!==technical.code)throw Error('Resposta administrativa inválida.');
    showPrivateResult(response.result);
    setStatus('Composição e valores atualizados pelo serviço administrativo autorizado.');
  }catch(err){
    if(seq!==S.renderSequence)return;
    S.result=null;
    $('kit-total-cost').textContent='Indisponível';$('kit-sale-price').textContent='Indisponível';
    $('kit-price-caveat').textContent='A consulta segura não está disponível. Nenhuma gravação foi realizada.';
    $('kit-source-note').textContent='Os valores permanecem bloqueados até a resposta autorizada do servidor.';
    setStatus('Não foi possível concluir a consulta privada. Nenhum valor foi alterado.');
  }
}
async function saveCost(sku,button){
  if(!S.ready||!S.user||!privateReady())return;
  const row=button.closest('tr'),input=row?.querySelector('input[data-sku]');
  if(!input||input.dataset.sku!==sku)return;
  const text=input.value.trim().replace(',','.');
  if(!/^\d+(?:\.\d{1,2})?$/.test(text)){setStatus('Informe um valor válido para revisão administrativa.');return;}
  const unitCost=Number(text);
  if(!Number.isFinite(unitCost)||unitCost<=0||unitCost>1e8){setStatus('Valor inválido.');return;}
  if(!S.products.some(x=>x.id===sku)){setStatus('SKU indisponível.');return;}
  if(!globalThis.crypto?.randomUUID){setStatus('Não foi possível gerar a chave da operação.');return;}
  button.disabled=true;setStatus('Enviando alteração ao serviço administrativo privado…');
  try{
    await privateRequest({action:'saveCost',sku,unitCost,operationId:crypto.randomUUID()});
    await refreshSource();
    setStatus('Valor atualizado e registrado pelo serviço administrativo.');
  }catch(err){
    setStatus('Falha ao registrar a alteração. Nenhum preço público foi alterado.');
  }finally{button.disabled=false;}
}
async function loadPrivateData(){
  const data=await privateRequest({action:'bootstrap'});
  S.drafts=Array.isArray(data.drafts)?data.drafts:[];
  S.products=Array.isArray(data.products)?data.products:[];
  if(S.drafts.length!==12||S.drafts.some(x=>x.published||x.engineering_approved))
    throw Error('Configuração administrativa inválida.');
}
async function init(){
  if(!KB){setStatus('Montador administrativo indisponível.');return;}
  if(!privateReady()){
    setStatus('Montador administrativo bloqueado: aguardando serviço e backend DEV isolados. Nenhuma leitura ou gravação foi realizada.');
    return;
  }
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.supabaseUrl||'')||!cfg.publishableKey||!window.supabase?.createClient){
    setStatus('Montador administrativo indisponível. Verifique a configuração e as dependências.');return;
  }
  S.db=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey);
  const {data:profile,error:authErr}=await S.db.auth.getUser();
  if(authErr||!profile?.user||profile.user.app_metadata?.wwsolar_role!=='admin'){
    setStatus('Acesso restrito ao administrador. Entre com sua conta administrativa na Área do Cliente.');return;
  }
  const {data:adminProof,error:adminProofError}=await S.db.functions.invoke('wwsolar-sellers',{body:{action:'list'}});
  if(adminProofError||!Array.isArray(adminProof?.sellers)){
    setStatus('Acesso exclusivo ao Super Admin.');return;
  }
  if(profile.user.app_metadata?.wwsolar_password_change_required===true){
    setStatus('Conclua a atualização de senha antes de acessar o montador.');return;
  }
  S.user=profile.user;
  try{
    await loadPrivateData();
    S.ready=true;renderInputs();recalcInverters();updateSourceDate();
    $('kit-admin-app').hidden=false;await render();
  }catch(err){setStatus('O serviço administrativo privado não está disponível. Nenhuma gravação foi realizada.');}
}
function updateSourceDate(){
  const stamps=S.products.map(p=>Date.parse(String(p.updated_at||''))).filter(Number.isFinite);
  const newest=stamps.length?Math.max(...stamps):null;
  $('kit-price-date').textContent=newest
    ?'Catálogo administrativo atualizado em '+new Date(newest).toLocaleString('pt-BR')+'.'
    :'Catálogo administrativo sincronizado pelo serviço autorizado.';
}
async function refreshSource(){
  if(!S.ready)return;
  const b=$('kit-refresh-prices');b.disabled=true;setStatus('Sincronizando dados pelo serviço privado…');
  const previous={preset:$('kit-preset').value,module:$('kit-module').value,
    inverter:$('kit-inverter').value,roof:$('kit-roof').value};
  try{
    await loadPrivateData();renderInputs();
    $('kit-preset').value=previous.preset;
    if(S.products.some(p=>p.id===previous.module))$('kit-module').value=previous.module;
    $('kit-roof').value=previous.roof;recalcInverters();
    if([...$('kit-inverter').options].some(o=>o.value===previous.inverter))$('kit-inverter').value=previous.inverter;
    updateSourceDate();await render();
    setStatus('Dados sincronizados pelo serviço administrativo.');
  }catch(err){setStatus('Falha ao sincronizar. Os dados anteriores permanecem na tela.');}
  finally{b.disabled=false;}
}
$('kit-refresh-prices').addEventListener('click',()=>{void refreshSource();});
$('kit-preset').addEventListener('change',()=>{
  $('kit-dc-inputs').value='';$('kit-red-meters').value='';$('kit-black-meters').value='';
  recalcInverters();void render();
});
$('kit-module').addEventListener('change',()=>{recalcInverters();void render();});
$('kit-roof').addEventListener('change',()=>void render());
$('kit-inverter').addEventListener('change',()=>void render());
$('kit-recalculate').addEventListener('click',()=>void render());
$('kit-bom-body').addEventListener('click',ev=>{
  const b=ev.target.closest('button.kit-cost-save');
  if(b)void saveCost(b.dataset.sku,b);
});
void init();
})();
