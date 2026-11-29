/* Enel CE, GRI-EDBR-CNC-GRI-0017 v02 06/03/2025, Anexo F p.80.
 * Consulta ilustrativa por capacidade, não dimensionamento da instalação.
 * Faixas de carga não interpoladas; saída após proteção exige NBR 5410.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.WWSolarPadraoEntrada=api;api.mount(root.document,root.WWSolarClienteCore?.GENERATION_FACTOR??128);}})(globalThis,function(){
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
 function avaliar({geracao,produtividade,fases,rede,caInformada}){
  if(!Number.isFinite(geracao)||geracao<=0||!Number.isFinite(produtividade)||produtividade<=0)return null;
  const cc=geracao/produtividade,ca=caInformada==null?cc/1.25:caInformada;
  if(!Number.isFinite(ca)||ca<=0)return null;
  const base={cc,ca,estimada:caInformada==null,categoria:null,status:'rede'};
  if(rede!=='rda-220-380')return base;
  if(![1,2,3].includes(fases))return {...base,status:'fases'};
  if(ca>75)return {...base,status:'fora'};
  if(fases===2)return {...base,status:'bifasica',categoria:rows.find(r=>r.categoria==='B1')};
  const categoria=rows.find(r=>r.fases===fases&&r.capacidade+1e-9>=ca)??null;
  return {...base,status:categoria?'referencia':'insuficiente',categoria};
 }
 const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
 function mount(doc,produtividade){
  const form=doc?.getElementById('form'),kit=doc?.getElementById('kit'),box=doc?.getElementById('eco-padrao-entrada');
  if(!form||!kit||!box)return;
  const el=id=>doc.getElementById(id),rede=el('eco-pe-rede'),fases=el('eco-pe-fases'),ca=el('eco-pe-ca'),out=el('eco-pe-output'),status=el('eco-pe-status');
  function render(){
   const raw=ca.value.trim(),r=avaliar({geracao:Number(form.elements.geracao.value),produtividade,fases:Number(fases.value),rede:rede.value,caInformada:raw===''?null:Number(raw)});
   out.replaceChildren();
   if(!r){status.textContent='Informe a geração mensal e, se desejar, a potência CA válida dos inversores.';return;}
   status.textContent='Módulos: '+fmt(r.cc)+' kWp · Inversores: '+fmt(r.ca)+' kW ('+(r.estimada?'estimativa CC/CA 125%':'informada')+'). ';
   const mensagens={rede:'Confirme a rede aérea 220/380 V para consultar a tabela.',fases:'Confirme as fases físicas da ligação.',fora:'Potência acima do escopo desta consulta. Solicite análise técnica.',insuficiente:'Nenhuma categoria da fase selecionada atende à comparação teórica. Avalie adequação com a Enel e o projetista.',bifasica:'Categoria B1 da tabela; a compatibilidade da geração depende da tensão, topologia e corrente de cada fase.',referencia:'Categoria de comparação pela capacidade nominal, assumindo fator de potência unitário e, no trifásico, equilíbrio entre fases. Não confirma adequação.'};
   status.textContent+=mensagens[r.status];
   const c=r.categoria;if(!c)return;
   const title=doc.createElement('p');title.className='eco-pe-title';title.textContent='Referência '+c.categoria+' · '+({1:'Monofásico',2:'Bifásico',3:'Trifásico'}[c.fases])+' · '+c.disjuntor+' A';out.append(title);
   const dl=doc.createElement('dl');
   const pairs=[['Capacidade teórica',c.capacidade===null?'Consultar topologia':fmt(c.capacidade)+' kVA'],['Ramal de conexão',c.conexao+' mm²'],['Ramal de entrada (fase e neutro)',c.entrada?c.entrada+' mm²':'Sem seção indicada no Anexo F'],['Saída do disjuntor','Dimensionar conforme NBR 5410'],['Aterramento (cobre)',c.terra+' mm²'],['Eletroduto de conexão',c.dutoConexao?c.dutoConexao+' mm':'—'],['Eletroduto de entrada',c.dutoEntrada?c.dutoEntrada+' mm':'—'],['Eletroduto de aterramento','20 mm'],['Poste aço / fibra / concreto',[c.aco,c.fibra,c.concreto].map(n=>n??'—').join(' / ')+' daN'],['Pontalete',c.pontalete?c.pontalete+'″':'—'],['Medição / caixa',c.medicao+' / '+c.caixa],['Ponto de conexão',c.ponto]];
   for(const [k,v] of pairs){const dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=k;dd.textContent=v;dl.append(dt,dd);}out.append(dl);
  }
  form.addEventListener('input',render);form.addEventListener('submit',render);
  box.addEventListener('input',render);
  if(typeof MutationObserver==='function')new MutationObserver(render).observe(kit,{childList:true,characterData:true,subtree:true});
  doc.getElementById('eco-reset')?.addEventListener('click',()=>{rede.value='';fases.value='';ca.value='';render();});
  render();
 }
 return Object.freeze({rows,avaliar,mount});
});
