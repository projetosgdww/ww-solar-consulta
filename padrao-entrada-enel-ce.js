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
 // Reconhece potência CA explicitamente identificada no SKU ou na composição.
 // Nunca usa kWp dos módulos, nem presume a quantidade para SKUs desconhecidos.
 const normal=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // Alguns fabricantes codificam a potência nominal no próprio modelo (ex.: GW5KW).
 // Aceita o número imediatamente antes de KW mesmo sem espaço, mas exige que não
 // seja continuação de outro algarismo; não lê potência CC dos módulos.
 const kw=v=>[...new Set([...v.matchAll(/(?<!\d)(\d+(?:[.,]\d+)?)\s*kw\b/g)].map(m=>Number(m[1].replace(',','.'))))];
 function avaliarKit(kit){
  const x=kit?.payload??{},id=String(kit?.id??'').toUpperCase();
  const fotus=/^FOTUS-\d+-[A-Z0-9]+-(\d+(?:P\d+)?)(?:X(\d+))?$/.exec(id);
  const comercial=/^[A-Z][A-Z0-9]*-(\d+(?:[P,]\d+)?)(?:X(\d+))?KW-\d+$/.exec(id);
  const sku=fotus||comercial,tipo=normal(x.tipoRede),inv=normal(x.inversor);
  // Somente linhas de equipamentos, não kits de fixação ou acessórios.
  const equip=/^(?:(\d+)\s*(?:[x×]\s*)?)?(?:micro[- ]?inversor|inversor)(?:es|\(es\))?(?=\s|$)/;
  const rawComponents=Array.isArray(x.componentesIncluidos)?x.componentesIncluidos.map(normal):[];
  const explicit=kw(inv);
  // Em parte do consolidado o campo inversor tem marca/modelo/potência e a
  // composição repete a mesma marca/potência com quantidade, mas omite a palavra
  // "inversor". Só usa essa linha quando marca e potência nominal coincidem.
  const brand=inv.split('|')[0].replace(/^.*?\b(?:micro[- ]?inversor|inversores?)\s+/,'').trim();
  const brandToken=brand.split(/\s+/).at(-1);
  const describedBrandLine=rawComponents.filter(t=>{
   const q=/^(\d+)\s*[x×]\s*/.exec(t),powers=kw(t);
   return q&&brandToken&&brandToken.length>=3&&t.includes(brandToken)&&explicit.length===1&&powers.length===1&&powers[0]===explicit[0];
  });
  const components=rawComponents.filter(t=>equip.test(t)||describedBrandLine.includes(t));
  const combined=[tipo,inv,...components].join(' ');
  const mono=/\bmonofasic[oa]\b|\bmonofase\b/.test(combined),tri=/\btrifasic[oa]\b|\btrifase\b/.test(combined),bi=/\bbifasic[oa]\b/.test(combined);
  const fases=mono&&!tri&&!bi?1:tri&&!mono&&!bi?3:null;
  const parts=components.map(t=>({q:Number(equip.exec(t)?.[1]??/^\s*(\d+)\s*[x×]\s*/.exec(t)?.[1]),kw:kw(t)}));
  const micro=/\bmicro[- ]?inversor(?:es)?\b/.test(combined)||/\bmlpe\b/.test(inv);
  const skuQ=sku?Number(sku[2]||1):null;
  const invQ=Number((/^\s*(\d+)\s*[x×]\s*/.exec(inv)||[])[1])||null;
  // Composição com várias linhas pode ter potências e fases distintas.
  if(parts.length>1)return {status:'multiplo'};
  if(explicit.length>1||parts.some(p=>p.kw.length>1))return {status:'divergente'};
  const skuPower=sku?Number(sku[1].replace(/[P,]/,'.')):null;
  const values=[skuPower,...explicit,...parts.flatMap(p=>p.kw)].filter(v=>v!==null);
  if(!values.length||values.some(v=>!Number.isFinite(v)||v<=0))return {status:'sem-potencia'};
  if(values.some(v=>v!==values[0]))return {status:'divergente'};
  if(parts.some(p=>!Number.isSafeInteger(p.q)||p.q<1))return {status:'sem-quantidade'};
  const counts=[skuQ,invQ,...parts.map(p=>p.q)].filter(v=>v!==null);
  if(counts.some(v=>!Number.isSafeInteger(v)||v<1||v>100)||counts.some(v=>v!==counts[0]))return {status:'divergente'};
  // Microinversores e múltiplos exigem quantidade explícita na composição.
  if(!parts.length&&(micro||(skuQ??1)>1||(invQ??1)>1))return {status:'multiplo'};
  if(!parts.length&&!fotus)return {status:'sem-quantidade'};
  const q=counts[0]??1,ca=values[0]*q,base={ca,q,fases,micro,unit:values[0]};
  // Microinversores podem ter distribuição de fases não identificada no cadastro.
  if(q>1&&micro&&fases!==1)return {...base,status:'multiplo'};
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
 // Pré-estudo de alimentador geral, NÃO circuito CA exclusivo do inversor.
 // Recorte de referência: NBR 5410:2004 corrigida 2008, 6.2.5, 6.2.6, 6.2.7.
 // Cobre/PVC 70°C, método B1, 2 ou 3 condutores carregados; sem agrupamento.
 const cabos=Object.freeze([[2.5,24,21],[4,32,28],[6,41,36],[10,57,50],[16,76,68],[25,101,89],[35,125,110],[50,151,134],[70,192,171]].map(Object.freeze));
 const fatores=Object.freeze({30:1,35:.94,40:.87,45:.79,50:.71});
 function estimarSaida({fases,metros,disjuntor,temperatura=40,limite=2}){
  if(![1,3].includes(fases)||!Number.isFinite(metros)||metros<1||metros>100||!Number.isFinite(disjuntor)||disjuntor<10||disjuntor>100||!Object.hasOwn(fatores,temperatura)||![1,2,3].includes(limite))return {status:'invalido'};
  // Hipótese de carga até In. Resistividade aproximada a quente; despreza reatância.
  // No trifásico, verificar também cenário conservador de carga fase-neutro.
  const fator=fatores[temperatura],rho=.024;
  for(const [sec,i2,i3] of cabos){
   const iz=(fases===1?i2:i3)*fator;
   const r=rho*metros/sec;
   const mono=100*2*r*disjuntor/220;
   const tri=fases===3?100*Math.sqrt(3)*r*disjuntor/380:null;
   if(iz>=disjuntor&&mono<=limite&&(tri===null||tri<=limite))return {status:'estimativa',sec,iz,mono,tri,limite,metros,disjuntor,fator};
  }
  return {status:'fora'};
 }
 function renderSaida(doc,c){
  const box=doc.createElement('section');box.className='ww-kit-cabo';
  const add=(tag,t,parent=box)=>{const e=doc.createElement(tag);e.textContent=t;parent.append(e);return e;};
  add('p','Pré-estudo do trecho entre o disjuntor geral e o quadro de distribuição. Não é o circuito exclusivo do inversor.');
  const fields=add('div','');fields.className='ww-kit-cabo-fields';
  const field=(label,tag,value,opts)=>{const l=add('label',label,fields),e=add(tag,'',l);if(tag==='input'){e.type='number';e.min=opts[0];e.max=opts[1];e.step='1';}else for(const [v,t] of opts){const o=add('option',t,e);o.value=String(v);}e.value=String(value);return e;};
  const dist=field('Distância do percurso (m)','input',15,[1,100]);
  const dj=field('Disjuntor geral (A)','input',c.disjuntor,[10,100]);
  const temp=field('Temperatura ambiente (°C)','select',40,[30,35,40,45,50].map(v=>[v,v+' °C']));
  const lim=field('Meta de queda neste trecho','select',2,[1,2,3].map(v=>[v,v+'%']));
  add('p','Hipóteses editáveis: 15 m, disjuntor da categoria e 40 °C. Cobre/PVC 70 °C, método B1 (condutores isolados ou cabos unipolares em eletroduto aparente junto à parede), 2 condutores carregados no monofásico ou 3 no trifásico, circuito único, sem agrupamento, sol direto ou harmônicas relevantes. Meta de 2% é uma escolha de estudo, não limite universal da norma.');
  const out=add('p','');out.className='ww-kit-cabo-result';out.setAttribute?.('role','status');
  function render(){
   const r=estimarSaida({fases:c.fases,metros:Number(dist.value),disjuntor:Number(dj.value),temperatura:Number(temp.value),limite:Number(lim.value)});
   if(r.status!=='estimativa'){out.textContent=r.status==='invalido'?'Informe distância de 1 a 100 m e disjuntor de 10 a 100 A.':'Nenhuma seção do recorte atende às hipóteses. Necessária avaliação técnica.';return;}
   out.textContent='Seção estimada (fase e neutro): '+fmt(r.sec)+' mm² cada · Capacidade corrigida: '+fmt(r.iz)+' A · Queda resistiva fase-neutro: '+fmt(r.mono)+'%'+(r.tri===null?'':' · Trifásica equilibrada: '+fmt(r.tri)+'%')+'.';
  }
  for(const e of [dist,dj,temp,lim])e.addEventListener?.('input',render);
  render();
  add('p','Estimativa para orçamento, não autorização de instalação. Usa a corrente nominal do disjuntor como hipótese, resistência aproximada a quente (0,024 Ω·mm²/m) e desconsidera reatância. Valide corrente de projeto, condições reais, neutro, PE, curto-circuito, proteção, seccionamento e queda de tensão acumulada conforme ABNT NBR 5410:2004 (corrigida 2008), itens 5.3, 6.2.5 a 6.2.7. Não utilize para comprar ou instalar cabos sem projeto.');
  return box;
 }
 // Comparação HISTÓRICA: ET 0124 v04 (26/10/2023), tabela 1, p.33-34.
 // Somente vão até 30 m. Não equivale à ET 0017 v02 de 2025.
 // Não transpor categorias/correntes sem correspondência na tabela anterior.
 const ramalHistorico=Object.freeze({A1:Object.freeze([4,6]),A2:Object.freeze([6,10]),A3:Object.freeze([6,10]),C1:Object.freeze([4,6]),C2:Object.freeze([6,10]),C3:Object.freeze([6,10]),C4:Object.freeze([16,null]),C5:Object.freeze([16,null]),C6:Object.freeze([35,null]),C7:Object.freeze([35,null])});
 function compararMateriais(categoria){const r=ramalHistorico[categoria];return r?{cobre:r[0],aluminio:r[1],tipo:['C4','C5','C6','C7'].includes(categoria)?'multiplexado':'concêntrico'}:null;}
 // SVGs locais, decorativos e sem dependências externas.
 function navIcon(doc,name){
  if(typeof doc.createElementNS!=='function')return null;
  const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'ww-kit-pe-icon'}))svg.setAttribute(k,v);
  const paths={back:['M19 12H5','m12 19-7-7 7-7'],close:['m6 6 12 12','M18 6 6 18'],rda:['m13 2-9 12h7l-1 8 10-12h-7z'],cabo:['M12 22v-5','M9 8V3','M15 8V3','M7 8h10v4a5 5 0 0 1-10 0z','M5 8h14']};
  for(const d of paths[name]??[]){const p=doc.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);}
  return svg;
 }
 function decorateButton(doc,button,name,replace=false){
  const svg=navIcon(doc,name);if(!svg)return;
  if(replace){button.textContent='';button.append(svg);}
  else button.prepend(svg);
 }
 function renderKit(doc,kit,host=null){
  const r=avaliarKit(kit),root=doc.createElement('div');root.className='ww-kit-pe';
  const details=doc.createElement('section'),dialog=host?.dialog??doc.createElement('dialog');
  if(!host)dialog.className='ww-kit-pe-dialog';
  const rdaTitle='Referência de conexão elétrica — RDA',caboTitle='Simular cabo de saída do disjuntor — Cobre (Cu)';
  const add=(tag,t,parent=details)=>{const e=doc.createElement(tag);e.textContent=t;parent.append(e);return e;};
  const header=host?.header??add('div','',dialog);header.className='ww-kit-pe-modal-header';
  const title=host?.title??add('h2',rdaTitle,header);title.tabIndex=-1;
  const close=host?.close??add('button','×',header);close.type='button';close.className='ww-kit-pe-close';close.setAttribute?.('aria-label','Fechar detalhes do kit');
  const headerBack=add('button','←',header);headerBack.type='button';headerBack.className='ww-kit-pe-header-back';headerBack.setAttribute?.('aria-label','Voltar');headerBack.setAttribute?.('title','Voltar');
  decorateButton(doc,headerBack,'back',true);decorateButton(doc,close,'close',true);
  const context=host?.context??add('p','',dialog);context.className='ww-kit-pe-modal-context';
  if(!host)context.textContent=(r.ca!=null?'Inversores: '+fmt(r.ca)+' kW · ':'')+'Kit '+String(kit?.id??'');
  const body=host?.body??add('div','',dialog);body.className='ww-kit-pe-modal-body';
  details.hidden=Boolean(host);body.append(details);
  const cable=add('section','',body);cable.hidden=true;
  const back=add('button','← Voltar à referência RDA',cable);back.type='button';back.className='ww-kit-pe-action ww-kit-pe-back';
  if(host){
   const backKit=add('button','← Voltar aos detalhes do kit',details);backKit.type='button';backKit.className='ww-kit-pe-action ww-kit-pe-back';backKit.addEventListener?.('click',()=>view('kit'));
   const backCable=add('button','← Voltar aos detalhes do kit',cable);backCable.type='button';backCable.className='ww-kit-pe-action ww-kit-pe-back';backCable.addEventListener?.('click',()=>view('kit'));
  }
  let opener=null,current=host?'kit':'rda',cableOrigin=host?'kit':'rda';
  headerBack.addEventListener?.('click',()=>{if(current==='kit'||(!host&&current==='rda'))dialog.close();else view(current==='cabo'?cableOrigin:'kit');});
  function view(which){
   const showKit=Boolean(host)&&which==='kit',showCable=which==='cabo'&&r.status==='referencia';
   current=showKit?'kit':showCable?'cabo':'rda';
   if(host)host.overview.hidden=!showKit;
   details.hidden=showKit||showCable;cable.hidden=!showCable;
   title.textContent=showKit?host.overviewTitle:showCable?caboTitle:rdaTitle;dialog.setAttribute?.('aria-label',title.textContent);
   body.scrollTop=0;title.focus?.();
  }
  function launch(which,button){
   if(!host)opener=button;
   if(which==='cabo')cableOrigin=host?'kit':'rda';
   if(!dialog.open){if(typeof dialog.showModal!=='function')return;dialog.showModal();}
   view(which);
  }
  function action(label,parent,which){
   const b=add('button',label,parent);b.type='button';b.className='ww-kit-pe-action';
   decorateButton(doc,b,which==='rda'?'rda':'cabo');
   b.setAttribute?.('aria-haspopup','dialog');
   b.addEventListener?.('click',()=>launch(which,b));return b;
  }
  action(rdaTitle,root,'rda');
  if(r.status==='referencia')action(caboTitle,root,'cabo');
  if(!host)root.append(dialog);
  back.addEventListener?.('click',()=>view('rda'));
  if(host)host.reset=()=>view('kit');
  else{
   close.addEventListener?.('click',()=>dialog.close());
   dialog.addEventListener?.('close',()=>{if(opener?.isConnected!==false)opener?.focus?.();opener=null;});
  }
  // Native dialog handles Escape, focus containment and background inertness.

  add('p','Enel Ceará · Rede aérea 220/380 V · Anexo F, versão 02 de 06/03/2025.');
  if(r.ca!=null)add('p','Potência CA identificada no cadastro: '+fmt(r.ca)+' kW'+(r.q>1?' ('+r.q+' inversores de '+fmt(r.unit)+' kW)':'')+'.');
  const msg={'divergente':'Potência CA divergente entre SKU e composição. Consulte a ficha técnica.','sem-quantidade':'Quantidade de inversores não confirmada na composição. Consulte a ficha técnica.','sem-potencia':'Potência CA não confirmada no cadastro. Consulte a ficha técnica.','multiplo':'Composição com múltiplos inversores ou microinversores: avaliar corrente por fase e distribuição dos circuitos.','sem-fases':'Tipo de ligação não confirmado ou divergente. Consulte a ficha técnica.','tensao':'Tensão indicada não corresponde à hipótese de rede desta consulta.','insuficiente':'Sem categoria correspondente na comparação nominal. Solicite avaliação técnica.'};
  if(r.status!=='referencia'){add('p',msg[r.status]);return root;}
  const c=r.categoria;
  if(r.q>1)add('p',r.fases===3?'Hipótese de comparação: '+r.q+' inversores trifásicos de '+fmt(r.unit)+' kW em 380 V, com fases equilibradas. A referência usa a potência CA total. Confirme as correntes máximas, os circuitos e a conexão com o responsável técnico e a Enel.':'Hipótese de comparação: todos os inversores ligados à mesma fase de 220 V. Confirme a distribuição real dos circuitos e a soma das correntes máximas.');
  add('p','Comparação teórica em '+(r.fases===1?'220 V monofásico':'380 V trifásico')+', fator de potência unitário'+(r.fases===3?' e fases equilibradas':'')+'. Não confirma a tensão nem a corrente máxima do equipamento.');
  const group=(heading,pairs,note)=>{
   const section=doc.createElement('section');section.className='ww-kit-pe-group';
   add('h4',heading,section);
   const dl=doc.createElement('dl');dl.className='ww-kit-detail-specs';
   for(const [label,value] of pairs){const item=doc.createElement('div');add('dt',label,item);add('dd',value,item);dl.append(item);}
   section.append(dl);if(note)add('p',note,section);details.append(section);return section;
  };
  group('Referência do fornecimento',[
   ['Tipo de referência',r.fases===1?'Monofásico':'Trifásico'],
   ['Corrente CA estimada',fmt(r.corrente)+' A'],
   ['Categoria de referência — Enel Ceará',c.categoria],
   ['Disjuntor da categoria',c.disjuntor+' A'],
   ['Capacidade nominal teórica',fmt(c.capacidade)+' kVA'],
   ['Ponto de conexão',c.ponto]
  ],'Categoria ilustrativa pela potência CA. O padrão definitivo depende da carga instalada, demanda, corrente máxima do inversor e condições da rede.');
  const historico=compararMateriais(c.categoria);
  group('1. Ramal de conexão — responsabilidade da Enel',[
   ['Ramal de conexão — '+(c.fases===1?'fase':'fases'),formatFases(c.fases,c.conexao.split('+')[0].trim().split('×').pop().trim())],
   ['Ramal de conexão — neutro',c.conexao.split('+')[1].trim()+' mm²'],
   ['Material e tipo do cabo','Definidos pela Enel'],
   ['Equipamento de medição',c.medicao]
  ],'Referência vigente: Anexo F (2025), sem distinção por material. A Enel fornece e instala o ramal.');
  if(historico){
   const comp=group('Cobre × alumínio — referência histórica (2023)',[
    ['Cobre',historico.cobre+' mm²'],
    ['Alumínio',historico.aluminio==null?'Não indicado na tabela anterior':historico.aluminio+' mm²']
   ],'Tabela 1 de 26/10/2023, ramal '+historico.tipo+' até 30 m. Norma substituída: valores não autorizam a ligação nem substituem o Anexo F vigente. Uso de alumínio sujeito à Enel e à área de corrosão.');
   comp.className+=' ww-kit-pe-historico';
  }
  group('2. Padrão de entrada — responsabilidade do consumidor',[
   ['Material do ramal de entrada','Cobre unipolar · PVC 70 °C · 450/750 V'],
   ...(c.entrada?[
    ['Ramal de entrada — '+(c.fases===1?'fase':'fases'),formatFases(c.fases,c.entrada.split('(')[0].trim())],
    ['Ramal de entrada — neutro',c.entrada.split('(')[1].replace(')','').trim()+' mm²']
   ]:[['Seção do ramal de entrada','Definir em projeto; tabela sem seção específica']]),
   ['Aterramento (cobre)',c.terra+' mm²'],
   ...(c.dutoConexao?[['Eletroduto de conexão',c.dutoConexao+' mm']]:[]),
   ...(c.dutoEntrada?[['Eletroduto de entrada',c.dutoEntrada+' mm']]:[]),
   ['Eletroduto de aterramento','20 mm'],
   ['Poste aço / fibra / concreto',[c.aco,c.fibra,c.concreto].map(n=>n??'—').join(' / ')+' daN'],
   ['Medição / caixa',c.medicao+' / '+c.caixa]
  ],(c.ponto==='Medidor'?'Trecho entre o borne de carga do medidor e a proteção geral. ':'Trecho entre o ponto de conexão no poste e a proteção geral. ')+'O consumidor fornece a caixa, eletrodutos, proteção e os demais materiais do padrão. Confira o item 7.12.5 da norma Enel.');
  const saida=doc.createElement('section');saida.className='ww-kit-pe-group';add('h4','3. Alimentador após o disjuntor — consumidor',saida);
  const go=add('button',caboTitle,saida);go.type='button';go.className='ww-kit-pe-action';decorateButton(doc,go,'cabo');go.addEventListener?.('click',()=>{cableOrigin='rda';view('cabo');});details.append(saida);
  cable.append(renderSaida(doc,c));
  add('p','Referência preliminar, não dimensionamento executivo. Confirme corrente máxima CA, carga, demanda, rede e aprovação da Enel. Materiais CA não inclusos.');
  return root;
 }
 return Object.freeze({rows,avaliarKit,renderKit,estimarSaida,compararMateriais});
});
