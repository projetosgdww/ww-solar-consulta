/* Gráficos locais Grupo A. Somente apresentação dos resultados do motor; sem CDN. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoAGraficos=api;})(globalThis,function(){
 'use strict';
 const colors=['#196541','#91b95a','#fa4100','#637e82','#a1aaa6','#c2a02d','#877ba3'], red='#c52f39';
 const labels=['TE total','TUSD','Demanda de consumo','Demanda de injeção','Outros custos','Bandeira','Tributos manuais'];
 const money=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const fmt=(v,d=2)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const escapeAttr=v=>String(v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const tipAttrs=label=>' data-ga-tip="'+escapeAttr(label)+'" tabindex="0" aria-label="'+escapeAttr(label)+'"';
 // Delegação mantém as dicas funcionando após recálculo e troca de horizonte.
 function bindTooltips(root,viewport=globalThis){
  let active=null;
  const target=e=>e.target?.closest?.('[data-ga-tip]');
  const tooltip=()=>root.querySelector('#ga-chart-tooltip');
  function hide(){const t=tooltip();if(t)t.hidden=true;active=null;}
  function show(el,e){
   const t=tooltip();if(!el||!t||root.hidden)return;
   active=el;t.textContent=el.getAttribute('data-ga-tip');t.hidden=false;
   const r=el.getBoundingClientRect(),keyboard=e.type==='focusin';
   const x=keyboard?r.left+r.width/2:e.clientX,y=keyboard?r.top:e.clientY;
   const gap=10,w=t.offsetWidth,h=t.offsetHeight;
   t.style.left=Math.max(8,Math.min(x+gap,viewport.innerWidth-w-8))+'px';
   t.style.top=Math.max(8,Math.min(y-h-gap<8?y+gap:y-h-gap,viewport.innerHeight-h-8))+'px';
  }
  root.addEventListener('pointerover',e=>{const el=target(e);if(el)show(el,e);});
  root.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const el=target(e);if(el)show(el,e);else if(active)hide();});
  root.addEventListener('pointerout',e=>{if(active&&target(e)===active&&!active.contains(e.relatedTarget))hide();});
  root.addEventListener('focusin',e=>{const el=target(e);if(el)show(el,e);else hide();});
  root.addEventListener('focusout',e=>{if(active&&target(e)===active)hide();});
  root.addEventListener('click',e=>{const el=target(e);if(el){if(e.detail===0&&active===el)return;show(el,e);}else hide();});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
  viewport.document?.addEventListener('pointerdown',e=>{if(!root.contains(e.target))hide();});
  viewport.addEventListener?.('scroll',hide,true);viewport.addEventListener?.('resize',hide);
  return hide;
 }
 const finite=v=>{if(!Number.isFinite(v))throw Error('Valor inválido para gráfico');return v;};
 const close=(a,b)=>Math.abs(a-b)<=Math.max(1e-6,Math.abs(b)*1e-10);
 function dados(x,inputs){
  const b=x.balanco,t=x.perfil.energia;
  const before=[sum(['ponta','fora'].map(k=>b[k].consumo*t[k].te)),sum(['ponta','fora'].map(k=>b[k].consumo*t[k].tusd)),x.antesD.total,0,inputs.outrosAntes].map(finite);
  const after=[sum(['ponta','fora'].map(k=>b[k].residual*t[k].te+x[k].kwhCompensado*t[k].custoTE)),sum(['ponta','fora'].map(k=>b[k].residual*t[k].tusd+x[k].kwhCompensado*t[k].custoTUSD)),x.depoisD.total,x.injecao.total,inputs.outrosDepois].map(finite);
  before.push(x.complementos?.bandeira.antes??0,x.complementos?.antesT??0);after.push(x.complementos?.bandeira.depois??0,x.complementos?.depoisT??0);
  const savings=before.map((v,i)=>v-after[i]);
  if(!close(sum(before),x.antes)||!close(sum(after),x.depois)||!close(sum(savings),x.economia))throw Error('Composição gráfica não conciliada com o motor');
  const investimento=finite(inputs.investimento),cc=finite(inputs.cc);
  return {before,after,savings,antes:x.antes,depois:x.depois,economia:x.economia,anual:x.anual,investimento,cc,payback:x.paybackAnos,reducao:x.antes>0?100*x.economia/x.antes:null,custoKWp:cc>0?investimento/cc:null,balanco:b};
 }
 function projecao(d,anos){
  if(![10,15,25].includes(anos))throw Error('Horizonte inválido');
  const inicio=-d.investimento,fim=finite(d.anual*anos-d.investimento);
  const retorno=d.anual>0?d.investimento/d.anual:null;
  return {anos,inicio,fim,retorno,cruzamento:retorno!==null&&retorno>=0&&retorno<=anos?retorno:null,economiaAcumulada:finite(d.anual*anos)};
 }
 const title=(name,content,note='')=>'<section class="ga-chart"><h3>'+name+'</h3>'+content+(note?'<p class="ga-muted">'+note+'</p>':'')+'</section>';
 const sw=(c)=>'<i class="ga-chart-swatch" style="background:'+c+'" aria-hidden="true"></i>';
 const legend=(names,cs)=>'<div class="ga-chart-legend">'+names.map((n,i)=>'<span>'+sw(cs[i])+n+'</span>').join('')+'</div>';
 const seg=(value,max,c,label,format)=>value>0?'<span class="ga-chart-segment" style="width:'+(100*value/max)+'%;background:'+c+'"'+tipAttrs(label+': '+format(value))+'></span>':'';
 function bar(name,values,max,cs,names,format){return '<div class="ga-bar-label"><strong>'+name+'</strong><span>'+format(sum(values))+'</span></div><div class="ga-chart-track">'+values.map((v,i)=>seg(v,max,cs[i],names[i],format)).join('')+'</div>';}
 function bill(d){
  const max=Math.max(d.antes,d.depois,1);
  const rows=labels.map((l,i)=>'<tr><td>'+sw(colors[i])+l+'</td><td>'+money(d.before[i])+'</td><td>'+money(d.after[i])+'</td></tr>').join('');
  const bars=d.before.concat(d.after).every(v=>v>=0)?bar('Antes',d.before,max,colors,labels,money)+bar('Depois',d.after,max,colors,labels,money)+legend(labels,colors):'<p class="ga-muted">Há parcelas negativas; consulte a composição assinada abaixo.</p>';
  return title('Fatura antes × depois (R$/mês)',bars+'<table class="ga-table ga-chart-table"><thead><tr><th>Componente</th><th>Antes</th><th>Depois</th></tr></thead><tbody>'+rows+'<tr class="ga-chart-total"><td>Total</td><td>'+money(d.antes)+'</td><td>'+money(d.depois)+'</td></tr></tbody></table>','Tributos somente quando informados manualmente. TE total de faturamento, distinta do componente TE Energia utilizado na conversão de créditos.');
 }
 function waterfall(b){
  const values=[b.consumo,b.direto,b.rede,b.injetado,b.mesmo,b.utilizadoOutroPosto,b.saldo];
  const base=[0,b.rede,0,0,Math.max(0,b.injetado-b.mesmo),b.saldo,0];
  const names=[['Consumo','bruto'],['Auto-','consumo'],['Consumo','da rede'],['Injeção','na rede'],['Mesmo','posto'],['Outro','posto¹'],['Saldo','final']];
  const cs=[colors[3],colors[0],colors[3],colors[3],colors[0],colors[0],colors[4]];
  const max=Math.max(b.consumo,b.injetado,1),top=22,baseline=166,h=144,w=55;
  const y=v=>baseline-v/max*h;
  let svg='<svg class="ga-chart-svg" viewBox="0 0 430 213" role="group" aria-label="Balanço fora de ponta: consumo, autoconsumo, rede, injeção, compensação e saldo">';
  for(let i=0;i<=3;i++){const val=max*i/3;svg+='<line x1="48" x2="428" y1="'+y(val)+'" y2="'+y(val)+'" class="ga-chart-grid"/><text x="44" y="'+(y(val)+3)+'" text-anchor="end" class="ga-axis">'+fmt(val,0)+'</text>';}
  values.forEach((v,i)=>{const x=51+i*w,yy=y(base[i]+v),height=v/max*h;svg+='<rect x="'+x+'" y="'+yy+'" width="35" height="'+height+'" rx="3" fill="'+cs[i]+'"'+tipAttrs(names[i].join(' ').replace('Auto- consumo','Autoconsumo')+': '+fmt(v)+' kWh')+'></rect><text x="'+(x+17.5)+'" y="181" text-anchor="middle" class="ga-axis"><tspan x="'+(x+17.5)+'">'+names[i][0]+'</tspan><tspan x="'+(x+17.5)+'" dy="12">'+names[i][1]+'</tspan></text>';});
  svg+='</svg>';
  return title('Balanço energético — Fora de ponta (kWh/mês)',svg+legend(['Consumo / injeção','Autoconsumo / créditos','Saldo'],[colors[3],colors[0],colors[4]]),'Consumo '+fmt(b.consumo)+' = autoconsumo '+fmt(b.direto)+' + rede '+fmt(b.rede)+'. Injeção '+fmt(b.injetado)+' = compensação no posto '+fmt(b.mesmo)+' + créditos usados em outro posto '+fmt(b.utilizadoOutroPosto)+' + saldo '+fmt(b.saldo)+'. ¹ Quantidade na origem, antes da conversão.');
 }
 function savings(d){
  const entries=d.savings.map((v,i)=>({v,c:colors[i],l:labels[i]}));
  let visual='';
  if(d.economia>0&&entries.every(e=>e.v>=-1e-9)){
   let offset=0;const circumference=2*Math.PI*64;
   const circles=entries.filter(e=>e.v>0).map(e=>{const length=e.v/d.economia*circumference;const s='<circle cx="120" cy="85" r="64" fill="none" stroke="'+e.c+'" stroke-width="23" stroke-dasharray="'+length+' '+circumference+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 120 85)"'+tipAttrs(e.l+': '+money(e.v))+'></circle>';offset+=length;return s;}).join('');
   visual='<svg class="ga-donut" viewBox="0 0 240 170" role="group" aria-label="Participação das economias por componente">'+circles+'<text x="120" y="80" text-anchor="middle" class="ga-axis">Economia mensal</text><text x="120" y="98" text-anchor="middle" class="ga-donut-value">'+money(d.economia)+'</text></svg>';
  }else{
   const max=Math.max(1,...entries.map(e=>Math.abs(e.v)));
   visual='<p class="ga-muted">Barras assinadas: valores positivos são economias; negativos são aumentos.</p>'+entries.map(e=>'<div class="ga-bar-label"><span>'+e.l+'</span><strong>'+money(e.v)+'</strong></div><div class="ga-signed-track"><span style="left:'+(e.v<0?50-50*Math.abs(e.v)/max:50)+'%;width:'+(50*Math.abs(e.v)/max)+'%;background:'+(e.v<0?red:e.c)+'"'+tipAttrs(e.l+': '+money(e.v))+'></span></div>').join('');
  }
  return title('De onde vem a economia',visual+'<div class="ga-chart-values">'+entries.map(e=>'<div>'+sw(e.v<0?red:e.c)+'<span>'+e.l+'</span><strong>'+money(e.v)+'</strong></div>').join('')+'<div class="ga-chart-total"><strong>Economia líquida</strong><strong>'+money(d.economia)+'</strong></div></div>','Diferença entre as parcelas antes e depois. A compensação não é somada novamente como economia independente.');
 }
 function ponta(b){
  const names=['Autoconsumo direto','Mesmo posto','Créditos de outro posto','Consumo residual'];
  const cs=[colors[0],colors[1],colors[3],colors[4]];
  const values=[b.direto,b.mesmo,b.recebidoOutroPosto,b.residual],max=Math.max(1,b.consumo);
  return title('Balanço energético — Ponta (kWh/mês)',bar('Consumo bruto',[b.consumo],max,['#fa4100'],['Consumo bruto'],v=>fmt(v)+' kWh')+bar('Cobertura do consumo',values,max,cs,names,v=>fmt(v)+' kWh')+legend(names,cs)+'<div class="ga-chart-values">'+names.map((n,i)=>'<div>'+sw(cs[i])+'<span>'+n+'</span><strong>'+fmt(values[i])+' kWh</strong></div>').join('')+'</div>','Créditos recebidos são expressos em kWh do posto de destino.');
 }
 function payback(d,anos){
  const p=projecao(d,anos),lo=Math.min(p.inicio,p.fim,0),hi=Math.max(p.inicio,p.fim,0),pad=Math.max((hi-lo)*.06,1);
  const X=t=>72+t/anos*342,Y=v=>20+(hi+pad-v)/(hi-lo+2*pad)*168,z=Y(0);
  const compact=v=>Math.abs(v)>=1000000?fmt(v/1000000,1)+' mi':Math.abs(v)>=1000?fmt(v/1000,0)+' mil':fmt(v,0);
  let svg='<svg class="ga-chart-svg" viewBox="0 0 430 226" role="group" aria-label="Fluxo acumulado do investimento, '+anos+' anos">';
  for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4;svg+='<line x1="72" x2="414" y1="'+Y(v)+'" y2="'+Y(v)+'" class="ga-chart-grid"/><text x="68" y="'+(Y(v)+3)+'" text-anchor="end" class="ga-axis">R$ '+compact(v)+'</text>';}
  svg+='<line x1="72" x2="414" y1="'+z+'" y2="'+z+'" class="ga-zero"/>';
  function portion(t1,v1,t2,v2,c){if(t2<=t1)return;svg+='<path d="M'+X(t1)+' '+z+' L'+X(t1)+' '+Y(v1)+' L'+X(t2)+' '+Y(v2)+' L'+X(t2)+' '+z+' Z" fill="'+c+'" fill-opacity=".12"/><path d="M'+X(t1)+' '+Y(v1)+' L'+X(t2)+' '+Y(v2)+'" fill="none" stroke="'+c+'" stroke-width="2.6"/>'; }
  if(p.cruzamento!==null){portion(0,p.inicio,p.cruzamento,0,red);portion(p.cruzamento,0,anos,p.fim,colors[0]);}
  else portion(0,p.inicio,anos,p.fim,p.fim<=0?red:colors[0]);
  // Faixas transparentes: qualquer posição no gráfico mostra o saldo do ano mais próximo.
  for(let a=0;a<=anos;a++){const l=X(Math.max(0,a-.5)),r=X(Math.min(anos,a+.5)),v=p.inicio+d.anual*a;svg+='<rect class="ga-chart-hit" x="'+l+'" y="20" width="'+(r-l)+'" height="168" fill="transparent"'+tipAttrs('Ano '+a+' · Saldo acumulado: '+money(v))+'/>';}
  if(p.cruzamento!==null){const xx=X(p.cruzamento);svg+='<line x1="'+xx+'" x2="'+xx+'" y1="'+z+'" y2="190" stroke="'+colors[0]+'" stroke-dasharray="3 3" pointer-events="none"/><circle cx="'+xx+'" cy="'+z+'" r="10" fill="transparent"'+tipAttrs('Payback: '+fmt(p.cruzamento)+' anos · saldo '+money(0))+'/><circle cx="'+xx+'" cy="'+z+'" r="4" fill="white" stroke="'+colors[0]+'" stroke-width="2" pointer-events="none"/>';}
  for(let i=0;i<=5;i++){const a=anos*i/5;svg+='<text x="'+X(a)+'" y="210" text-anchor="middle" class="ga-axis">Ano '+fmt(a,0)+'</text>';}
  svg+='</svg>';
  const msg=p.retorno===null?'Sem retorno no modelo (economia não positiva).':p.cruzamento===null?'Payback estimado: '+fmt(p.retorno)+' anos — fora do horizonte selecionado.':'Payback estimado: '+fmt(p.retorno)+' anos.';
  return svg+'<p class="ga-payback-label">'+msg+'</p>'+legend(['Investimento ainda não recuperado','Saldo positivo'],[red,colors[0]])+'<div class="ga-metrics"><div class="ga-metric"><span>Economia acumulada em '+anos+' anos</span><strong>'+money(p.economiaAcumulada)+'</strong></div><div class="ga-metric"><span>Saldo após investimento</span><strong class="'+(p.fim<0?'ga-negative':'')+'">'+money(p.fim)+'</strong></div></div><p class="ga-muted">Projeção linear a tarifa constante, sem manutenção, degradação, inflação, financiamento ou reajustes. Não representa retorno garantido.</p>';
 }
 function render(d,anos=10){
  const summary='<div class="ga-metrics"><div class="ga-metric"><span>Variação da fatura (redução positiva)</span><strong class="'+(d.reducao!==null&&d.reducao<0?'ga-negative':'')+'">'+(d.reducao===null?'Não aplicável':fmt(d.reducao)+'%')+'</strong></div><div class="ga-metric"><span>Investimento por kWp</span><strong>'+(d.custoKWp===null?'Não aplicável':money(d.custoKWp))+'</strong></div></div>';
  const controls='<label class="ga-period">Horizonte da projeção<select id="ga-chart-horizon">'+[10,15,25].map(n=>'<option value="'+n+'"'+(n===anos?' selected':'')+'>'+n+' anos</option>').join('')+'</select></label>';
  return '<div class="ga-dashboard"><div id="ga-chart-tooltip" class="ga-chart-tooltip" role="tooltip" hidden></div>'+summary+bill(d)+waterfall(d.balanco.fora)+savings(d)+ponta(d.balanco.ponta)+title('Retorno do investimento (Payback)',controls+'<div id="ga-payback-chart">'+payback(d,anos)+'</div>')+'</div>';
 }
 return Object.freeze({dados,projecao,render,payback,bindTooltips});
});
