/* Estudo experimental, Enel CE. Não habilita perfis homologados.
 * REN 1000 arts. 655-G §5, 655-J; Despacho 3324/2026, tabelas 1 e 4.
 * Sem tributos, ECR, benefícios, créditos anteriores, rateio ou ciclos entre vigências. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoAEstudo=api;})(globalThis,function(){
 'use strict';
 const NA='Não se aplica',CNPJ='07047251000170';
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 function one(rows,match){const x=rows.filter(match);if(x.length!==1)throw new Error('Registro ausente ou ambíguo');return x[0];}
 function perfil(ref,tab,q){
  if(!ref||!tab||ref.distribuidoraCNPJ!==CNPJ||tab.distribuidoraCNPJ!==CNPJ||ref.inicio!=='2026-08-26'||ref.fim!=='2027-04-21'||tab.inicio!==ref.inicio||tab.fim!==ref.fim||ref.base!=='Tarifa de Aplicação'||ref.classe!==NA||ref.subclasse!==NA||ref.acessante!==NA)throw new Error('Referência incompatível');
  if(!validDate(q.data)||q.data<ref.inicio||q.data>ref.fim)throw new Error('Data fora da vigência');
  if(q.distribuidoraCNPJ!==CNPJ||q.classe!==NA||q.subclasse!==NA||q.detalhe!==NA)throw new Error('Escopo ordinário Enel Ceará');
  const ano=Number(q.data.slice(0,4)),m=q.modalidade==='verde'?'Verde':q.modalidade==='azul'?'Azul':null;
  if(!m||!['A3','A4'].includes(q.subgrupo)||q.subgrupo==='A3'&&m==='Verde'||!['GD I','GD II','GD III'].includes(q.regime))throw new Error('Perfil não disponível');
  function row(mod,det,posto,unidade){const r=one(ref.linhas,r=>r.subgrupo===q.subgrupo&&r.modalidade===mod&&r.detalhe===det&&r.posto===posto&&r.unidade===unidade);if(!Number.isFinite(r.te)||!Number.isFinite(r.tusd)||r.tusd<0)throw new Error('Tarifa inválida');return r;}
  function energia(posto){
   const a=row(m,NA,posto,'R$/MWh'),b=row(m,'SCEE',posto,'R$/MWh');
   const d=one(tab.linhas,r=>r.subgrupo===q.subgrupo&&r.modalidade===q.modalidade&&r.posto===posto);
   const k=d.descontos[q.regime==='GD II'?'GD II '+ano:q.regime];
   if(!k||!Number.isFinite(k.tusd)||!Number.isFinite(k.te)||k.tusd<0||k.tusd>100||k.te<0||k.te>200||!Number.isFinite(d.teEnergiaMWh)||d.teEnergiaMWh<=0||a.te<=0)throw new Error('Desconto ou componente inválido');
   const custoTUSD=b.tusd*(1-k.tusd/100)/1000,custoTE=b.te*(1-k.te/100)/1000,custoCompensado=custoTUSD+custoTE;
   if(!Number.isFinite(custoCompensado)||custoCompensado<0)throw new Error('Custo fora do escopo');
   return {te:a.te/1000,tusd:a.tusd/1000,teEnergia:d.teEnergiaMWh/1000,sceeTE:b.te/1000,sceeTUSD:b.tusd/1000,descontoTUSD:k.tusd,descontoTE:k.te,custoTUSD,custoTE,custoCompensado};
  }
  const demanda=p=>row(m,NA,p,'R$/kW').tusd,tusdg=row('Geração',NA,NA,'R$/kW').tusd;
  const d=m==='Verde'?{unica:demanda(NA)}:{ponta:demanda('Ponta'),fora:demanda('Fora ponta')};
  if(tusdg<=0||Object.values(d).some(x=>x<=0))throw new Error('Demanda inválida');
  return {status:'experimental-nao-homologado',subgrupo:q.subgrupo,modalidade:q.modalidade,regime:q.regime,ano,data:q.data,energia:{ponta:energia('Ponta'),fora:energia('Fora ponta')},demanda:d,tusdg};
 }
 function dimensionar(v,ref,tab,C){
  const p=perfil(ref,tab,v.perfil);
  return {...C.dimensionar({...v.dimensionamento,tePonta:p.energia.ponta.teEnergia,teFora:p.energia.fora.teEnergia}),perfil:p,experimental:true};
 }
 function simular(v,ref,tab,C,F,R){
  if(v.escopoConfirmado!==true)throw new Error('Confirme as premissas experimentais');
  const p=perfil(ref,tab,v.perfil);
  if(p.ano!==2026)throw new Error('Faturamento de 2027 bloqueado: ECR pendente');
  if(p.subgrupo!=='A4'||p.regime==='GD III')throw new Error('Motor financeiro inicial A4 local GD I/II');
  const r=R.analisar({...v.enquadramento,subgrupo:p.subgrupo,modalidade:p.modalidade,ano:p.ano});
  if(!r.aptoEstudoFinanceiro||r.regime!==p.regime)throw new Error('Enquadramento incompatível: '+r.bloqueios.join('; '));
  const f=v.financeiro;
  // A TE de faturamento não é o componente usado na conversão de kWh.
  const adapter={balanco:b=>C.balanco({...b,tePonta:p.energia.ponta.teEnergia,teFora:p.energia.fora.teEnergia})};
  const aplicar=d=>Object.fromEntries(Object.entries(p.demanda).map(([k,t])=>[k,{...d[k],tarifa:t}]));
  const out=F.simular({...f,referenciaConfirmada:true,modalidade:p.modalidade,tarifas:p.energia,demandaAntes:aplicar(f.demandaAntes),demandaDepois:aplicar(f.demandaDepois),injecao:{...f.injecao,tarifa:p.tusdg}},adapter);
  return {...out,perfil:p,enquadramento:r,anualizacaoHipotetica:true,observacao:'Economia anual e payback extrapolam um mês a tarifa constante. Sem tributos, bandeiras, ECR ou créditos anteriores. Não é fatura real.'};
 }

 // Bandeiras por competência ou proporcionais aos dias do ciclo (REN 1000 art. 307).
 // ANEEL: https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias
 // Lei 14.300 art. 19: não incidem sobre energia compensada.
 const flags=Object.freeze({verde:0,amarela:.01885,vermelha1:.04463,vermelha2:.07877});
 const meses=Object.freeze({'2026-08':'amarela','2026-09':'amarela','2026-10':'verde','2026-11':'verde','2026-12':'verde'});
 const nomes=Object.freeze({verde:'Verde',amarela:'Amarela',vermelha1:'Vermelha patamar 1',vermelha2:'Vermelha patamar 2'});
 const diaEmMs=86400000;
 const unidadesPorReal=100000; // As tarifas oficiais em R$/kWh têm até cinco casas decimais.
 const dataBandeira=d=>validDate(d)&&d>='2026-08-26'&&d<='2026-12-31';
 function bandeiraCiclo(inicio,fim){
  if(!inicio)throw Error('Informe o primeiro dia do ciclo.');
  if(!dataBandeira(inicio)||inicio>fim)throw Error('O ciclo deve estar na vigência suportada, do primeiro ao último dia faturado.');
  const fimMs=Date.parse(fim+'T00:00:00Z');
  const diasPorTipo=new Map();
  for(let dia=Date.parse(inicio+'T00:00:00Z');dia<=fimMs;dia+=diaEmMs){
   const tipo=meses[new Date(dia).toISOString().slice(0,7)];
   if(!Object.hasOwn(flags,tipo))throw Error('Bandeira não confirmada para todo o ciclo');
   diasPorTipo.set(tipo,(diasPorTipo.get(tipo)||0)+1);
  }
  const faixas=Array.from(diasPorTipo,([tipo,dias])=>({nome:nomes[tipo],dias,tarifa:flags[tipo]}));
  const totalDias=faixas.reduce((s,f)=>s+f.dias,0);
  const unidadesPonderadas=faixas.reduce((s,f)=>s+f.dias*Math.round(f.tarifa*unidadesPorReal),0);
  const tarifa=unidadesPonderadas/(totalDias*unidadesPorReal);
  return {nome:'Proporcional ao ciclo',tarifa,modo:'oficial-proporcional',faixas,totalDias,unidadesPonderadas};
 }
 function bandeira(data,modo='auto',inicioCiclo){
  if(!dataBandeira(data))throw Error('Bandeira fora da competência suportada');
  if(modo==='ciclo')return bandeiraCiclo(inicioCiclo,data);
  const tipo=modo==='auto'?meses[data.slice(0,7)]:modo;
  if(!Object.hasOwn(flags,tipo))throw Error('Bandeira não confirmada');
  return {tipo,nome:nomes[tipo],tarifa:flags[tipo],modo:modo==='auto'?'oficial-mensal':'cenario-manual'};
 }
 function complementar(x,v){
  const n=(a,k)=>{if(typeof a!=='number'||!Number.isFinite(a)||a<0)throw Error('Valor inválido: '+k);return a;};
  const b=bandeira(x.perfil.data,v.bandeira,v.inicioCiclo);
  const antesKwh=x.balanco.ponta.consumo+x.balanco.fora.consumo,depoisKwh=x.balanco.ponta.residual+x.balanco.fora.residual;
  const valorBandeira=kwh=>b.faixas?kwh*b.unidadesPonderadas/(b.totalDias*unidadesPorReal):kwh*b.tarifa;
  const antesB=n(valorBandeira(antesKwh),'bandeira antes'),depoisB=n(valorBandeira(depoisKwh),'bandeira depois');
  const tributos=v.tributos===null?null:Object.fromEntries(['icms','pis','cofins'].map(k=>[k,{antes:n(v.tributos?.[k]?.antes,k+' antes'),depois:n(v.tributos?.[k]?.depois,k+' depois')}]));
  const total=(k)=>tributos?Object.values(tributos).reduce((s,t)=>s+t[k],0):0;
  const antesT=n(total('antes'),'tributos antes'),depoisT=n(total('depois'),'tributos depois');
  const antes=n(x.antes+antesB+antesT,'total antes'),depois=n(x.depois+depoisB+depoisT,'total depois'),economia=antes-depois,anual=economia*12,investimento=n(v.investimento,'investimento');
  if(!Number.isFinite(anual))throw Error('Resultado fora do limite');
  return {...x,antes,depois,economia,anual,paybackAnos:anual>0?investimento/anual:null,complementos:{bandeira:{...b,antes:antesB,depois:depoisB,antesKwh,depoisKwh},tributos,antesT,depoisT,subtotalAntes:x.antes,subtotalDepois:x.depois},observacao:'Estudo experimental de mês único. Tributos, quando incluídos, são valores manuais, não cálculo fiscal. Sem ECR ou créditos anteriores; projeção a tarifa constante.'};
 }
 return Object.freeze({perfil,dimensionar,simular,bandeira,complementar});
});
