/* Enquadramento preliminar Grupo A. Lei 14.300 arts. 1, 4, 9, 26, 27;
 REN 1000 art. 292; modalidades ANEEL. Não é parecer de acesso. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoAReg=api;})(globalThis,function(){
 'use strict';
 const subgrupos=Object.freeze(['A1','A2','A3','A3a','A4','AS']);
 const modalidades=sub=>{if(!subgrupos.includes(sub))throw new RangeError('Subgrupo inválido');return ['A3a','A4','AS'].includes(sub)?['azul','verde']:['azul'];};
 const numero=(v,k,min=0,max=Infinity)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw new RangeError(k+' inválido');return v;};
 const flag=(v,k)=>{if(typeof v!=='boolean')throw new RangeError(k+' deve ser confirmado');return v;};
 function analisar(v){
  const kw=numero(v.potenciaCA,'Potência CA'),ano=numero(v.ano,'Ano',2023,9999);
  if(!Number.isInteger(ano)||kw===0)throw new RangeError('Ano ou potência inválido');
  if(!modalidades(v.subgrupo).includes(v.modalidade))throw new RangeError('Modalidade incompatível com subgrupo');
  const modos=['local','remoto','compartilhada','emuc'];
  if(!modos.includes(v.geracao))throw new RangeError('Modalidade de geração inválida');
  const art26=v.art26;if(!['confirmado','nao','pendente'].includes(art26))throw new RangeError('Situação art. 26 inválida');
  const mercado=v.mercado;if(!['cativo','livre','pendente'].includes(mercado))throw new RangeError('Mercado inválido');
  const fonte=v.fonte;if(!['fv-nao-despachavel','fv-despachavel-confirmada','outra-despachavel-confirmada'].includes(fonte))throw new RangeError('Fonte inválida');
  const optante=flag(v.bOptante,'B-Optante');
  const bloqueios=[],avisos=[];
  const limite=art26==='confirmado'&&ano<=2045?5000:fonte==='outra-despachavel-confirmada'?5000:3000;
  const classificacao=kw<=75?'micro':kw<=limite?'mini':kw<=5000&&art26==='pendente'?'excepcao-a-verificar':'fora-do-escopo';
  if(classificacao==='fora-do-escopo'||classificacao==='excepcao-a-verificar')bloqueios.push('Potência CA fora do limite confirmado do SCEE');
  if(mercado!=='cativo')bloqueios.push('Mercado livre ou situação não confirmada: motor SCEE cativo indisponível');
  if(art26==='pendente')bloqueios.push('Confirmar enquadramento no art. 26 e seus prazos');
  let regime=null;
  if(!bloqueios.length){
   if(art26==='confirmado'&&ano<=2045)regime='GD I';
   else if(art26==='confirmado'){bloqueios.push('Fim da vigência do art. 26: revisar regra aplicável');}
   else if(ano>2028){bloqueios.push('Regra pós-2028 depende de validação, inclusive transição do art. 27 §2º');}
   else {
    const especial=kw>500&&fonte==='fv-nao-despachavel';
    if(especial&&v.geracao==='compartilhada'&&(v.maiorParticipacao===null||v.maiorParticipacao===undefined))bloqueios.push('Informe a maior participação individual no excedente');
    else {
     const participacao=v.geracao==='compartilhada'&&v.maiorParticipacao!=null?numero(v.maiorParticipacao,'Participação',0,100):0;
     regime=especial&&(v.geracao==='remoto'||(v.geracao==='compartilhada'&&participacao>=25))?'GD III':'GD II';
    }
   }
  }
  let optanteElegivel=null;
  if(optante){
   const trafo=numero(v.transformadoresKVA,'Transformadores kVA');
   const local=flag(v.geracaoNaUC,'Geração própria'),rateio=flag(v.enviaOuRecebe,'Envio ou recebimento de excedentes');
   optanteElegivel=trafo>0&&trafo<=112.5&&local&&!rateio&&v.geracao==='local';
   if(!optanteElegivel)bloqueios.push('B-Optante incompatível com critérios gerais do art. 292 §3º; exceções judiciais exigem análise individual');
   bloqueios.push('B-Optante exige motor de faturamento separado, ainda não homologado');
  }
  const dispensa=v.geracao==='emuc'||(v.geracao==='compartilhada'&&v.formaCompartilhada==='consorcio-cooperativa');
  const garantiaPercentual=classificacao==='mini'?(dispensa||kw<=500?0:kw<1000?2.5:5):classificacao==='micro'?0:null;
  const fioB=regime==='GD II'?({2023:15,2024:30,2025:45,2026:60,2027:75,2028:90}[ano]??null):regime==='GD III'?100:regime==='GD I'?0:null;
  if(ano>=2027)avisos.push('ECR e referências futuras exigem validação separada');
  if(garantiaPercentual>0)avisos.push('Garantia indicativa para projeto novo, quando exigível; não é custo mensal');
  avisos.push('Tensão e capacidade de conexão dependem da distribuidora; classificação não autoriza instalação');
  if(fonte!=='fv-nao-despachavel')bloqueios.push('Armazenamento ou outra fonte: modelo energético e financeiro ainda não homologado');
  if(v.geracao!=='local')bloqueios.push('Rateio e faturamento de beneficiárias ainda não homologados');
  if(v.subgrupo!=='A4')bloqueios.push('Motor financeiro inicial restrito ao A4; perfil e faturamento deste subgrupo pendentes');
  return {classificacao,limiteCA:limite,regime,fioB,garantiaPercentual,optanteElegivel,modalidades:modalidades(v.subgrupo),bloqueios,avisos,aptoEstudoFinanceiro:bloqueios.length===0};
 }
 return Object.freeze({subgrupos,modalidades,analisar});
});
