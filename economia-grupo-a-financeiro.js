/* WW Solar Grupo A — estudo econômico experimental A4 cativo ordinário.
 * Valores de entrada manuais, sem tributos. Não é motor de faturamento homologado.
 * Não presume regime GD, tarifas SCEE ou redução de demanda por geração.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoAFinanceiro=api;})(globalThis,function(){
 'use strict';
 const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw new RangeError('Valor inválido: '+k);return v;};
 const positive=(v,k)=>{if(n(v,k)===0)throw new RangeError('Valor deve ser positivo: '+k);return v;};
 const add=(...v)=>n(v.reduce((a,b)=>a+b,0),'total');
 const mul=(a,b)=>n(a*b,'produto');
 // Consumidor ordinário, sem regras especiais de sazonalidade ou período de testes.
 function demanda(v,tolerancia=.05){
  const contratada=n(v.contratada,'demanda contratada'),medida=n(v.medida,'demanda medida'),tarifa=positive(v.tarifa,'tarifa demanda');
  const faturavel=Math.max(contratada,medida),excedente=Math.max(0,medida-contratada);
  const ultrapassou=medida>contratada*(1+tolerancia)+1e-9;
  const regular=mul(faturavel,tarifa),ultrapassagem=ultrapassou?mul(excedente,2*tarifa):0;
  return {contratada,medida,faturavel,regular,ultrapassagem,ultrapassou,total:add(regular,ultrapassagem)};
 }
 function demandaConsumo(modalidade,contrato){
  if(modalidade==='verde'){
   const unica=demanda(contrato.unica);
   if(unica.contratada<30)throw new RangeError('Escopo A4 ordinário: contratação mínima de consumo de 30 kW');
   return {unica,maiorFaturavel:unica.faturavel,total:unica.total};
  }
  if(modalidade!=='azul')throw new RangeError('Modalidade inválida');
  const ponta=demanda(contrato.ponta),fora=demanda(contrato.fora);
  if(Math.max(ponta.contratada,fora.contratada)<30)throw new RangeError('Escopo A4 ordinário: contratação mínima de 30 kW em pelo menos um posto');
  return {ponta,fora,maiorFaturavel:Math.max(ponta.faturavel,fora.faturavel),total:add(ponta.total,fora.total)};
 }
 // Art. 294: parcela regular contratada de injeção menos a maior demanda
 // efetivamente usada no faturamento de consumo; ultrapassagem sobre contrato de injeção.
 // Exclui regimes especiais e exige que o enquadramento contratual seja confirmado.
 function injecao(v,maiorFaturavel){
  const contratada=n(v.contratada,'injeção contratada'),medida=n(v.medida,'injeção medida'),tarifa=positive(v.tarifa,'TUSDg');
  const diferenca=Math.max(0,contratada-n(maiorFaturavel,'maior demanda consumo'));
  const ultrapassou=medida>contratada*1.01+1e-9;
  const regular=mul(diferenca,tarifa),ultrapassagem=ultrapassou?mul(medida-contratada,2*tarifa):0;
  return {contratada,medida,diferenca,regular,ultrapassagem,ultrapassou,total:add(regular,ultrapassagem)};
 }
 function energia(p,t){
  const te=positive(t.te,'TE consumo'),tusd=n(t.tusd,'TUSD consumo');
  // Tarifa LÍQUIDA cobrada pela energia compensada, não percentual de desconto.
  // Sem valor presumido: mesmo zero exige entrada explícita.
  const compensada=n(t.custoCompensado,'custo líquido da energia compensada');
  const kwh=add(n(p.mesmo,'compensação mesmo posto'),n(p.recebidoOutroPosto,'compensação outro posto'));
  const antes=mul(n(p.consumo,'consumo bruto'),add(te,tusd)),residual=mul(n(p.residual,'energia residual'),add(te,tusd));
  const custoCompensacao=mul(kwh,compensada);
  return {kwhCompensado:kwh,antes,residual,custoCompensacao,depois:add(residual,custoCompensacao)};
 }
 function simular(v,C){
  if(!C||typeof C.balanco!=='function')throw new Error('Núcleo de balanço indisponível');
  if(v.referenciaConfirmada!==true)throw new Error('Confirme as premissas manuais da simulação; nenhuma tarifa oficial foi carregada');
  if(v.modalidade!=='verde'&&v.modalidade!=='azul')throw new RangeError('Modalidade inválida');
  const b=C.balanco({tePonta:v.tarifas.ponta.te,teFora:v.tarifas.fora.te,ponta:v.ponta,fora:v.fora});
  const ponta=energia(b.ponta,v.tarifas.ponta),fora=energia(b.fora,v.tarifas.fora);
  const antesD=demandaConsumo(v.modalidade,v.demandaAntes),depoisD=demandaConsumo(v.modalidade,v.demandaDepois);
  const g=injecao(v.injecao,depoisD.maiorFaturavel);
  const antes=add(ponta.antes,fora.antes,antesD.total,n(v.outrosAntes,'outros antes'));
  const depois=add(ponta.depois,fora.depois,depoisD.total,g.total,n(v.outrosDepois,'outros depois'));
  const investimento=n(v.investimento,'investimento'),economia=antes-depois,anual=economia*12;
  if(!Number.isFinite(anual))throw new RangeError('Resultado fora do limite');
  return {experimental:true,balanco:b,ponta,fora,antesD,depoisD,injecao:g,antes,depois,economia,anual,paybackAnos:anual>0?investimento/anual:null};
 }
 return Object.freeze({demanda,demandaConsumo,injecao,simular});
});
