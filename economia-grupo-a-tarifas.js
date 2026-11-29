/* Perfis tarifários versionados. Nada é aprovado por este módulo:
   somente registros previamente validados contra atos e tabelas oficiais podem ser usados. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarGrupoATarifas=api;})(globalThis,function(){
 'use strict';
 const campos=['distribuidoraCNPJ','subgrupo','modalidade','classe','subclasse','detalhe','regime','competenciaAno'];
 const data=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const valor=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const positivo=v=>valor(v)&&v>0;
 const str=v=>typeof v==='string'&&v.trim().length>0;
 function validar(p){
  if(!p||!campos.every(k=>k==='competenciaAno'?Number.isInteger(p[k]):str(p[k])))return false;
  if(!/^\d{14}$/.test(p.distribuidoraCNPJ)||!['A1','A2','A3','A3a','A4','AS'].includes(p.subgrupo))return false;
  if(!['verde','azul'].includes(p.modalidade)||(p.modalidade==='verde'&&!['A3a','A4','AS'].includes(p.subgrupo)))return false;
  if(!['GD I','GD II','GD III'].includes(p.regime)||p.base!=='aplicacao'||p.tributos!=='sem-tributos')return false;
  if(!data(p.inicio)||!data(p.fim)||p.inicio>p.fim||p.status!=='validado')return false;
  if(!p.fontes||!['consumo','compensacao','injecao'].every(k=>str(p.fontes[k]?.ato)&&/^https:\/\//.test(p.fontes[k]?.url||'')&&str(p.fontes[k]?.tabela)))return false;
  if(!p.energia||!['ponta','fora'].every(k=>{const e=p.energia[k];return e&&positivo(e.te)&&valor(e.tusd)&&valor(e.custoCompensado)}))return false;
  if(!p.demanda||!(p.modalidade==='verde'?positivo(p.demanda.unica):positivo(p.demanda.ponta)&&positivo(p.demanda.fora)))return false;
  if(!positivo(p.tusdg)||p.unidadeEnergia!=='R$/kWh'||p.unidadeDemanda!=='R$/kW')return false;
  return true;
 }
 function selecionar(perfis,q){
  if(!Array.isArray(perfis)||!q||!data(q.data)||!campos.every(k=>k==='competenciaAno'?Number.isInteger(q[k]):str(q[k]))||Number(q.data.slice(0,4))!==q.competenciaAno)throw new RangeError('Consulta tarifária incompleta');
  const encontrados=perfis.filter(p=>p&&campos.every(k=>p[k]===q[k])&&data(p.inicio)&&data(p.fim)&&p.inicio<=q.data&&q.data<=p.fim);
  if(encontrados.length!==1)return {ok:false,motivo:encontrados.length?'perfis-ambiguos':'perfil-ausente'};
  if(!validar(encontrados[0]))return {ok:false,motivo:'perfil-nao-validado'};
  return {ok:true,perfil:encontrados[0]};
 }
 return Object.freeze({validar,selecionar});
});
