/* WW Solar — Grupo A: núcleo experimental de dimensionamento e balanço.
   Não calcula fatura, tributos, demanda faturável ou elegibilidade ao SCEE.
   Unidades: energia kWh, potência CC kWp, potência CA kW, TE R$/kWh. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoA=api;})(globalThis,function(){
 'use strict';
 const number=(v,name,min=0,strict=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||(strict&&v===min))throw new RangeError('Valor inválido: '+name);return v;};
 const positive=(v,n)=>number(v,n,0,true);
 const sum=(a,b)=>{const n=a+b;if(!Number.isFinite(n))throw new RangeError('Resultado fora do limite numérico');return n;};
 const result=(v,n)=>number(v,n);
 // Estimativa de geração integralmente fora de ponta, sem saldos anteriores.
 // A TE deve ser a referência homologada aplicável ao receptor, não TE+TUSD.
 function dimensionar(v){
  const ponta=number(v.consumoPonta,'consumo ponta'),fora=number(v.consumoFora,'consumo fora de ponta');
  const teP=positive(v.tePonta,'TE ponta'),teF=positive(v.teFora,'TE fora de ponta');
  const produtividade=positive(v.produtividade,'produtividade mensal líquida');
  const ratio=positive(v.relacaoCCCA,'relação CC/CA');
  const fator=positive(teP/teF,'fator TE ponta/fora');
  const geracao=sum(fora,result(ponta*fator,'equivalente ponta'));
  const potenciaCC=result(geracao/produtividade,'potência CC');
  const potenciaCA=result(potenciaCC/ratio,'potência CA');
  const modulo=positive(v.moduloWp,'potência do módulo');
  const quantidade=Math.ceil(result(potenciaCC*1000/modulo,'quantidade de módulos'));
  if(!Number.isSafeInteger(quantidade))throw new RangeError('Quantidade fora do limite');
  const ccModulos=result(quantidade*modulo/1000,'potência CC arredondada');
  const caReferencia=result(ccModulos/ratio,'potência CA de referência');
  const limite=v.limiteCA===undefined||v.limiteCA===null?null:positive(v.limiteCA,'limite CA informado para estudo');
  return {fator,geracao,potenciaCC,potenciaCA,quantidade,ccModulos,caReferencia,limiteCA:limite,
   excedeLimite:limite===null?null:caReferencia>limite,
   geracaoNoLimite:limite===null?null:result(limite*ratio*produtividade,'geração no limite')};
 }
 function produtividadeSolar(v){
  const h=positive(v.hsp,'horas de sol pico por dia'),dias=positive(v.dias,'dias do ciclo'),pr=positive(v.pr,'performance ratio');
  if(pr>1||dias>366||h>24)throw new RangeError('Premissas de produtividade inválidas');
  return positive(h*dias*pr,'produtividade');
 }
 // Consumo bruto e geração separados por posto; autoconsumo direto informado,
 // nunca inferido pela simples coincidência de totais mensais.
 // Sem créditos de outros ciclos, rateio, tarifas de compensação ou faturamento.
 function balanco(v){
  const teP=positive(v.tePonta,'TE ponta'),teF=positive(v.teFora,'TE fora');
  const make=(x,name)=>{
   const consumo=number(x.consumo,name+' consumo'),geracao=number(x.geracao,name+' geração'),direto=number(x.direto,name+' autoconsumo');
   if(direto>Math.min(consumo,geracao))throw new RangeError('Autoconsumo incompatível: '+name);
   const rede=consumo-direto,injetado=geracao-direto,mesmo=Math.min(rede,injetado);
   return {consumo,geracao,direto,rede,injetado,mesmo,residual:rede-mesmo,saldo:injetado-mesmo,recebidoOutroPosto:0,utilizadoOutroPosto:0};
  };
  const ponta=make(v.ponta,'ponta'),fora=make(v.fora,'fora de ponta');
  function transfer(origem,destino,teOrigem,teDestino){
   if(origem.saldo===0||destino.residual===0)return;
   const fator=positive(teOrigem/teDestino,'fator de conversão');
   const recebido=Math.min(destino.residual,origem.saldo*fator);
   const utilizado=Math.min(origem.saldo,recebido/fator);
   origem.saldo=Math.max(0,origem.saldo-utilizado);origem.utilizadoOutroPosto=utilizado;
   destino.residual=Math.max(0,destino.residual-recebido);destino.recebidoOutroPosto=recebido;
  }
  transfer(fora,ponta,teF,teP);transfer(ponta,fora,teP,teF);
  return {ponta,fora};
 }
 return Object.freeze({dimensionar,produtividadeSolar,balanco});
});
