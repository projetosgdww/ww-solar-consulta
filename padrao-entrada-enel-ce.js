/* Enel CE, GRI-EDBR-CNC-GRI-0017 v02 06/03/2025, Anexo F p.80.
 * Consulta ilustrativa por capacidade, não dimensionamento da instalação.
 * Faixas de carga não interpoladas; saída após proteção exige NBR 5410.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarPadraoEntrada=api;})(globalThis,function(){
 'use strict';
 const rows=Object.freeze([
 ['A1',1,20,'6 + 6',null,6,50,null,100,100,100,'3/4','Medidor'],
 ['A2',1,32,'6 + 6',null,6,50,null,100,100,100,'3/4','Medidor'],
 ['A3',1,40,'10 + 10',null,10,50,null,100,100,100,'3/4','Medidor'],
 ['B1',2,50,'2 × 16 + 16',null,16,50,null,100,100,100,'2','Medidor'],
 ['C1',3,25,'3 × 6 + 6',null,16,60,null,100,100,100,null,'Medidor'],
 ['C2',3,32,'3 × 10 + 10',null,16,60,null,100,100,100,null,'Medidor'],
 ['C3',3,40,'3 × 10 + 10',null,16,60,null,100,100,100,null,'Medidor'],
 ['C4',3,50,'3 × 16 + 16','16 (16)',16,null,60,200,200,200,null,'Poste'],
 ['C5',3,63,'3 × 16 + 16','16 (16)',16,null,60,null,200,200,null,'Poste'],
 ['C6',3,80,'3 × 35 + 54,5','25 (25)',16,null,60,null,300,300,null,'Poste'],
 ['C7',3,100,'3 × 35 + 54,5','35 (25)',16,null,60,null,300,300,null,'Poste']
 ].map(([categoria,fases,disjuntor,conexao,entrada,terra,dutoConexao,dutoEntrada,aco,fibra,concreto,pontalete,ponto])=>Object.freeze({categoria,fases,disjuntor,conexao,entrada,terra,dutoConexao,dutoEntrada,aco,fibra,concreto,pontalete,ponto,medicao:'Direta',caixa:fases===1?'Monofásica':'Polifásica',capacidade:fases===1?220*disjuntor/1000:fases===3?Math.sqrt(3)*380*disjuntor/1000:null})));
 // Apenas SKU FOTUS com potência CA expressa e um único inversor.
 // Não inferir fases da potência nem confundir potência dos módulos com CA.
 function avaliarKit(kit){
  const x=kit?.payload??{},sku=/^FOTUS-\d+-[A-Z0-9]+-(\d+(?:P\d+)?)(?:X(\d+))?$/.exec(String(kit?.id??''));
  const tipo=String(x.tipoRede??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const inv=String(x.inversor??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const combined=tipo+' '+inv;
  const mono=/\bmonofasic[oa]\b|\bmonofase\b/.test(combined),tri=/\btrifasic[oa]\b|\btrifase\b/.test(combined),bi=/\bbifasic[oa]\b/.test(combined);
  const fases=mono&&!tri&&!bi?1:tri&&!mono&&!bi?3:null;
  if(!sku)return {status:'sem-potencia'};
  const unit=Number(sku[1].replace('P','.')),q=sku[2]?Number(sku[2]):1;
  if(!Number.isFinite(unit)||unit<=0||!Number.isSafeInteger(q)||q<1)return {status:'sem-potencia'};
  const ca=unit*q;
  if(!Number.isFinite(ca))return {status:'sem-potencia'};
  const base={ca,q,fases};
  if(q!==1||/\b(?:microinversor(?:es)?|micro-inversor(?:es)?)\b/.test(inv))return {...base,status:'multiplo'};
  if(!fases)return {...base,status:'sem-fases'};
  // Tensão assumida apenas para comparação de uma rede aérea 220/380 V.
  // Se a ficha declara outra tensão, não emitir categoria.
  const volts=[...combined.matchAll(/\b(127|220|230|240|380|400|440)\s*v\b/g)].map(m=>Number(m[1]));
  if(volts.some(v=>v!==(fases===1?220:380))||/\b(?:127|440)\s*\/\s*(?:220|380|440)\b/.test(combined))return {...base,status:'tensao'};
  const corrente=ca*1000/(fases===1?220:Math.sqrt(3)*380);
  const categoria=rows.find(r=>r.fases===fases&&r.disjuntor>=corrente)??null;
  return {...base,corrente,categoria,status:categoria?'referencia':'insuficiente'};
 }
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 const formatFases=(f,sec)=>f===1?sec+' mm²':f+' cabos de '+sec+' mm²';
 function renderKit(doc,kit){
  const r=avaliarKit(kit),details=doc.createElement('details');details.className='ww-kit-pe';
  const add=(tag,t,parent=details)=>{const e=doc.createElement(tag);e.textContent=t;parent.append(e);return e;};
  add('summary','Referência de conexão elétrica — RDA');
  add('p','Enel Ceará · Rede aérea 220/380 V · Anexo F, versão 02 de 06/03/2025.');
  if(r.ca!=null)add('p','Potência CA identificada no SKU: '+fmt(r.ca)+' kW.');
  const msg={'sem-potencia':'Potência CA não confirmada no cadastro. Consulte a ficha técnica.','multiplo':'Composição com múltiplos inversores ou microinversores: avaliar corrente por fase e distribuição dos circuitos.','sem-fases':'Tipo de ligação não confirmado ou divergente. Consulte a ficha técnica.','tensao':'Tensão indicada não corresponde à hipótese de rede desta consulta.','insuficiente':'Sem categoria correspondente na comparação nominal. Solicite avaliação técnica.'};
  if(r.status!=='referencia'){add('p',msg[r.status]);return details;}
  const c=r.categoria;
  add('p','Comparação teórica em '+(r.fases===1?'220 V monofásico':'380 V trifásico')+', fator de potência unitário'+(r.fases===3?' e fases equilibradas':'')+'. Não confirma a tensão nem a corrente máxima do equipamento.');
  const dl=doc.createElement('dl');dl.className='ww-kit-detail-specs';
  for(const [label,value] of [
   ['Tipo de referência',r.fases===1?'Monofásico':'Trifásico'],
   ['Corrente CA estimada',fmt(r.corrente)+' A'],
   ['Categoria de referência — Enel Ceará',c.categoria],
   ['Disjuntor da categoria',c.disjuntor+' A'],
   ['Capacidade nominal teórica',fmt(c.capacidade)+' kVA'],
   ['Ramal de conexão — '+(c.fases===1?'fase':'fases'),formatFases(c.fases,c.conexao.split('+')[0].trim().split('×').pop().trim())],
   ['Ramal de conexão — neutro',c.conexao.split('+')[1].trim()+' mm²'],
   ...(c.entrada?[
    ['Ramal de entrada — '+(c.fases===1?'fase':'fases'),formatFases(c.fases,c.entrada.split('(')[0].trim())],
    ['Ramal de entrada — neutro',c.entrada.split('(')[1].replace(')','').trim()+' mm²']
   ]:[]),
   ['Cabo de saída do disjuntor','Dimensionar em projeto — ABNT NBR 5410'],
   ['Aterramento (cobre)',c.terra+' mm²'],
   ...(c.dutoConexao?[['Eletroduto de conexão',c.dutoConexao+' mm']]:[]),
   ...(c.dutoEntrada?[['Eletroduto de entrada',c.dutoEntrada+' mm']]:[]),
   ['Eletroduto de aterramento','20 mm'],
   ['Poste aço / fibra / concreto',[c.aco,c.fibra,c.concreto].map(n=>n??'—').join(' / ')+' daN'],
   ['Medição / caixa',c.medicao+' / '+c.caixa],
   ['Ponto de conexão',c.ponto]
  ]){const item=doc.createElement('div');add('dt',label,item);add('dd',value,item);dl.append(item);}
  details.append(dl);
  add('p','Referência preliminar, não dimensionamento executivo. Saída do disjuntor: verificar capacidade de corrente, proteção e queda de tensão (item 7.12.5.1 da norma Enel e ABNT NBR 5410). Confirme corrente máxima CA, carga, demanda, rede e aprovação da Enel. Materiais CA não inclusos.');
  return details;
 }
 return Object.freeze({rows,avaliarKit,renderKit});
});
