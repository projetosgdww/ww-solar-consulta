(()=>{'use strict';
 const $=id=>document.getElementById(id),form=$('ga-form'),error=$('ga-error'),result=$('ga-result'),status=$('ga-status'),submit=$('ga-submit');
 const number=id=>{const raw=$(id).value;if(raw.trim()==='')throw Error('Preencha todos os valores');const x=Number(raw);if(!Number.isFinite(x)||x<0)throw Error('Valor inválido em '+id);return x;};
 const fmt=(x,d=2)=>x.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d}),money=x=>x.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const C=window.WWSolarGrupoA,F=window.WWSolarGrupoAFinanceiro,R=window.WWSolarGrupoAReg,S=window.WWSolarGrupoAEstudo;
 const G=window.WWSolarGrupoAGraficos;
 let ref,tab,chartData=null,horizon=10;
 function perfilQuery(){return {distribuidoraCNPJ:'07047251000170',classe:'Não se aplica',subclasse:'Não se aplica',detalhe:'Não se aplica',subgrupo:$('ga-sub').value,modalidade:$('ga-mode').value,regime:$('ga-regime').value,data:$('ga-date').value};}
 function syncDemand(){for(const key of ['unica','ponta','fora'])for(const type of ['contract','measured']){const before=$(key+'-'+type+'-before'),after=$(key+'-'+type+'-after');after.readOnly=$('ga-same-demand').checked;if(after.readOnly)after.value=before.value;}}
 function generation(){
  const ratio=number('ga-ratio')/100,prod=number('ga-prod'),gp=number('ga-gp'),dp=number('ga-dp'),cp=number('ga-cp'),cf=number('ga-cf'),pct=number('ga-direct-pct');
  if(ratio<=0||prod<=0||pct>100)throw Error('Relação, produtividade ou percentual inválido');
  const auto=$('ga-sizing').value==='auto';$('ga-ac').readOnly=auto;
  if(auto){
   if(!ref||!tab)throw Error('Aguarde a referência tarifária');
   if(gp!==0||dp!==0)throw Error('Dimensionamento automático considera geração somente fora ponta. Use potência manual se houver geração na ponta.');
   const p=S.perfil(ref,tab,perfilQuery());
   const required=cf+cp*p.energia.ponta.teEnergia/p.energia.fora.teEnergia;
   $('ga-ac').value=String(Math.ceil(required/(ratio*prod)*100-1e-8)/100);
  }
  const ac=number('ga-ac'),cc=ac*ratio,total=cc*prod;
  if(!Number.isFinite(total)||ac<=0||gp>total||dp>Math.min(gp,cp))throw Error('Potência ou geração/autoconsumo na ponta incompatível');
  const gf=total-gp,df=Math.min(cf,gf*pct/100);
  return {ac,cc,total,gp,dp,gf,df,cp,cf,pct};
 }
 function bandeiraSelecionada(){
  return S.bandeira($('ga-date').value,$('ga-flag').value,$('ga-cycle-start').value);
 }
 function descricaoBandeira(b){
  if(b.faixas)return b.nome+' ('+b.faixas.map(f=>f.nome+': '+f.dias+(f.dias===1?' dia':' dias')).join(' · ')+')';
  return b.nome+(b.modo==='cenario-manual'?' — cenário manual':' — referência mensal oficial');
 }
 function syncExtras(){
  for(const k of ['icms','pis','cofins'])for(const t of ['antes','depois']){const el=$('ga-tax-'+k+'-'+t);el.disabled=!$('ga-tax-enabled').checked;el.required=!el.disabled;}
  const inicio=$('ga-cycle-start'),ciclo=$('ga-flag').value==='ciclo';
  $('ga-cycle-start-field').hidden=!ciclo;
  inicio.required=ciclo;inicio.disabled=!ciclo;inicio.max=$('ga-date').value;
  try{const b=bandeiraSelecionada();$('ga-flag-status').textContent=descricaoBandeira(b)+' · R$ '+fmt(b.tarifa*100,b.faixas?5:3)+' por 100 kWh';}catch(e){$('ga-flag-status').textContent=e.message;}
 }
 function preview(){syncExtras();
  syncDemand();$('ga-ac').readOnly=$('ga-sizing').value==='auto';
  const box=$('ga-auto-preview');
  try{const g=generation();box.textContent='Estimativa automática: '+fmt(g.cc)+' kWp · '+fmt(g.total,0)+' kWh/mês · autoconsumo direto fora ponta: '+fmt(g.df,0)+' kWh'+(g.gf*g.pct/100>g.cf?' (limitado ao consumo informado).':'.');}
  catch(e){box.textContent=e.message;}
 }
 function sync(){const sub=$('ga-sub').value,m=$('ga-mode');if(['A1','A2','A3'].includes(sub))m.value='azul';m.options[0].disabled=['A1','A2','A3'].includes(sub);const verde=m.value==='verde';for(const key of ['unica','ponta','fora']){$('ga-demand-'+key).hidden=verde?key!=='unica':key==='unica';$('ga-demand-'+key).disabled=$('ga-demand-'+key).hidden;}submit.disabled=!ref||sub!=='A4';$('ga-scope').textContent=sub==='A4'?'A4 — disponível apenas para estudo local GD I/II.':'Subgrupo previsto, faturamento ainda não homologado.';result.hidden=true;preview();}
 function demand(key,when){return {contratada:number(key+'-contract-'+when),medida:number(key+'-measured-'+when)};}
 function simulate(){
  const mode=$('ga-mode').value,regime=$('ga-regime').value,subgrupo=$('ga-sub').value;
  if(subgrupo!=='A4'||!ref||!tab)throw Error('Perfil indisponível');
  syncDemand();const {ac,cc,total,gp,dp,gf,df,cp,cf}=generation();
  const d=when=>mode==='verde'?{unica:demand('unica',when)}:{ponta:demand('ponta',when),fora:demand('fora',when)};
  const p=perfilQuery();
  const base=S.simular({escopoConfirmado:$('ga-confirm').checked,perfil:p,enquadramento:{potenciaCA:ac,geracao:'local',art26:regime==='GD I'?'confirmado':'nao',mercado:'cativo',fonte:'fv-nao-despachavel',bOptante:false},financeiro:{ponta:{consumo:cp,geracao:gp,direto:dp},fora:{consumo:cf,geracao:gf,direto:df},demandaAntes:d('before'),demandaDepois:d('after'),injecao:{contratada:number('ga-ic'),medida:number('ga-im')},outrosAntes:number('ga-other-before'),outrosDepois:number('ga-other-after'),investimento:number('ga-inv')}},ref,tab,C,F,R);
  const tributos=$('ga-tax-enabled').checked?Object.fromEntries(['icms','pis','cofins'].map(k=>[k,{antes:number('ga-tax-'+k+'-antes'),depois:number('ga-tax-'+k+'-depois')}])):null;
  const x=S.complementar(base,{bandeira:$('ga-flag').value,inicioCiclo:$('ga-cycle-start').value,tributos,investimento:number('ga-inv')});
  const extra=x.complementos,tag=tributos?'com tributos manuais':'sem tributos';
  const metric=(label,value)=>'<div class="ga-metric"><span>'+label+'</span><strong>'+value+'</strong></div>';
  const row=(label,a,b)=>'<tr><td>'+label+'</td><td>'+a+'</td><td>'+b+'</td></tr>';
  const b=x.balanco,pf=x.perfil,fc=pf.energia.ponta.teEnergia/pf.energia.fora.teEnergia;
  const equivalent=cp*fc,required=cf+equivalent;
  const benchmark='<h3 class="ga-result-heading">Geração necessária para compensar o consumo</h3><p class="ga-muted">Referência considerando toda a geração fora de ponta, sem créditos anteriores. A compensação energética não elimina necessariamente os custos tarifários.</p><div class="ga-metrics">'+metric('Consumo fora de ponta',fmt(cf)+' kWh')+metric('Consumo na ponta × '+fmt(fc,4),fmt(equivalent)+' kWh')+metric('Geração mensal de referência',fmt(required)+' kWh')+metric('Geração do sistema simulado',fmt(total)+' kWh')+'</div>';
  const demandRows=Object.keys(pf.demanda).map(k=>{const a=x.antesD[k],d=x.depoisD[k],label=k==='unica'?'Demanda única':k==='ponta'?'Demanda ponta':'Demanda fora ponta';return row(label,money(a.regular),money(d.regular))+row('Ultrapassagem — '+label.toLowerCase(),money(a.ultrapassagem),money(d.ultrapassagem));}).join('');
  const demandTable='<h3 class="ga-result-heading">Detalhamento da demanda de consumo</h3><table class="ga-table"><thead><tr><th>Componente</th><th>Antes</th><th>Depois</th></tr></thead><tbody>'+demandRows+'</tbody></table>';
  const table=(title,rows)=>'<h3 class="ga-result-heading">'+title+'</h3><table class="ga-table"><thead><tr><th>Componente</th><th>Ponta</th><th>Fora ponta</th></tr></thead><tbody>'+rows+'</tbody></table>';
  chartData=G.dados(x,{cc,investimento:number('ga-inv'),outrosAntes:number('ga-other-before'),outrosDepois:number('ga-other-after')});
  result.innerHTML='<div class="ga-metrics">'+metric('Fatura antes ('+tag+')',money(x.antes))+metric('Fatura depois ('+tag+')',money(x.depois))+metric('Economia mensal',money(x.economia))+metric('Economia anual extrapolada',money(x.anual))+metric('Payback simples',x.paybackAnos===null?'Não aplicável':fmt(x.paybackAnos)+' anos')+metric('Potência CC',fmt(cc)+' kWp')+metric('Geração mensal',fmt(total,0)+' kWh')+metric('Fator TE Energia',fmt(pf.energia.ponta.teEnergia/pf.energia.fora.teEnergia,4))+'</div>'+benchmark+G.render(chartData,horizon)+table('Balanço energético (kWh)',[['Consumo bruto','consumo'],['Autoconsumo direto','direto'],['Consumo da rede','rede'],['Injeção','injetado'],['Compensação mesmo posto','mesmo'],['Recebido de outro posto','recebidoOutroPosto'],['Consumido de créditos de outro posto (origem)','utilizadoOutroPosto'],['Consumo residual','residual'],['Saldo remanescente','saldo']].map(([l,k])=>row(l,fmt(b.ponta[k]),fmt(b.fora[k]))).join(''))+table('Tarifas (R$/kWh)',row('TE',fmt(pf.energia.ponta.te,5),fmt(pf.energia.fora.te,5))+row('TUSD',fmt(pf.energia.ponta.tusd,5),fmt(pf.energia.fora.tusd,5))+row('Energia compensada',fmt(pf.energia.ponta.custoCompensado,6),fmt(pf.energia.fora.custoCompensado,6)))+'<h3 class="ga-result-heading">Demanda e injeção</h3><div class="ga-metrics">'+metric('Demanda antes',money(x.antesD.total))+metric('Demanda depois',money(x.depoisD.total))+metric('Parcela regular de injeção',money(x.injecao.regular))+metric('Ultrapassagem de injeção',money(x.injecao.ultrapassagem))+'</div>'+demandTable+'<h3 class="ga-result-heading">Bandeira e tributos</h3><p class="ga-muted">'+descricaoBandeira(extra.bandeira)+'. Tributos: '+(tributos?'valores manuais, sem apuração fiscal':'não incluídos')+'.</p><table class="ga-table"><thead><tr><th>Componente</th><th>Antes</th><th>Depois</th></tr></thead><tbody>'+row('Bandeira',money(extra.bandeira.antes),money(extra.bandeira.depois))+(tributos?Object.entries(tributos).map(([k,v])=>row(k.toUpperCase(),money(v.antes),money(v.depois))).join(''):'')+'</tbody></table>';
  result.hidden=false;status.textContent='Estudo experimental concluído — '+tag+'.';
 }
 const hideChartTooltip=G.bindTooltips(result,window);
 result.addEventListener('change',ev=>{if(ev.target.id!=='ga-chart-horizon'||!chartData||result.hidden)return;const n=Number(ev.target.value);if(![10,15,25].includes(n))return;hideChartTooltip();horizon=n;const chart=result.querySelector('#ga-payback-chart');if(chart)chart.innerHTML=G.payback(chartData,horizon);});
 form.addEventListener('submit',ev=>{ev.preventDefault();hideChartTooltip();error.textContent='';result.hidden=true;try{simulate()}catch(e){error.textContent=e.message;status.textContent='Revise os parâmetros.';}});
 form.addEventListener('input',()=>{hideChartTooltip();result.hidden=true;error.textContent='';preview();if(ref)status.textContent='Parâmetros alterados — calcule novamente.';});
 $('ga-sub').addEventListener('change',sync);$('ga-mode').addEventListener('change',sync);$('ga-sizing').addEventListener('change',preview);$('ga-same-demand').addEventListener('change',preview);sync();
 Promise.all(['./dados/economia-grupo-a-enel-ce-2026-08-26-referencia.json','./dados/economia-grupo-a-enel-ce-2026-08-26-scee-estudo.json'].map(url=>fetch(url).then(r=>{if(!r.ok)throw Error('Base indisponível');return r.json()}))).then(([a,b])=>{ref=a;tab=b;sync();status.textContent='Referência carregada. Confirme as premissas e calcule.';}).catch(()=>{status.textContent='Base tarifária não carregada. Cálculo bloqueado.';});
})();
