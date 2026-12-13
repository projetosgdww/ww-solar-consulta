function evaluateAudit(input,ref){
 const result={status:'inconclusive',message:'Precisamos de mais informações para conferir o total da sua conta.',items:[],warnings:[],billedTotal:input.total};
 const value=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000;
 const rate=x=>typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x)&&Number.isFinite(Number(x));
 if(!value(input.consumption)||!value(input.total)||!['yes','no'].includes(input.solar))throw Error('Dados de entrada inválidos.');
 if(!ref?.ok||ref.month!==input.month||!Array.isArray(ref.periods)){result.warnings.push('Referência tarifária indisponível.');return result;}
 if(!input.standard){result.warnings.push('Confirme que é uma unidade residencial B1 convencional, sem Tarifa Social ou Desconto Social.');return result;}
 if(ref.coverage!=='complete'){result.warnings.push('O mês tem vigências distintas ou cobertura incompleta. Precisamos das datas de leitura e das rubricas da fatura.');return result;}
 const common=ref.periods.filter(p=>p.detail==='Não se aplica');
 if(common.length!==1||!rate(common[0].te_rs_kwh)||!rate(common[0].tusd_rs_kwh)||common[0].provenance?.validation!=='verified'){result.warnings.push('Tarifa residencial não validada ou ambígua.');return result;}
 const r=common[0],te=Number(r.te_rs_kwh),tusd=Number(r.tusd_rs_kwh);
 if(input.solar==='no'){result.items.push({label:'Referência da energia consumida (sem tributos)',value:input.consumption*(te+tusd),note:'Consumo da rede × TE e TUSD. Não inclui disponibilidade, bandeira, tributos, iluminação pública ou outros itens.'});}
 if(input.solar==='yes'){
  const gd=ref.gdRules?.filter(g=>g.regime==='GD II'&&g.year===Number(input.month.slice(0,4)))??[];
  if(input.gd==='GD II'&&value(input.compensated)&&input.compensated<=input.consumption&&r.fio_b_status==='verified'&&rate(r.fio_b_rs_kwh)&&gd.length===1&&rate(gd[0].fio_b_fraction)&&Number(gd[0].fio_b_fraction)<=1){
   result.items.push({label:'Referência do componente Fio B (GD II)',value:input.compensated*Number(r.fio_b_rs_kwh)*Number(gd[0].fio_b_fraction),note:'Somente componente estimado sem tributos, se aplicável a transição geral. Não é cobrança adicional ao piso nem o total da fatura.'});
  }else result.warnings.push('Para estimar o Fio B da transição geral GD II, informe o enquadramento e a energia efetivamente compensada. Injeção não é compensação.');
 }
 const datesValid=typeof input.start==='string'&&typeof input.end==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.start)&&/^\d{4}-\d{2}-\d{2}$/.test(input.end)&&input.start<=input.end&&input.start>=r.starts_on&&input.end<=r.ends_on&&input.end.startsWith(input.month);
 // Only compare explicitly declared consumption TE/TUSD before taxes, not SCEE, and a single valid tariff cycle.
 if(input.solar==='no'&&datesValid&&input.confirmTariff&&value(input.billedTe)&&value(input.billedTusd)){
  const match=Math.abs(input.billedTe-te)<=0.000010000001&&Math.abs(input.billedTusd-tusd)<=0.000010000001;
  result.tariffCheck={status:match?'compatible':'possible_difference',expectedTe:r.te_rs_kwh,expectedTusd:r.tusd_rs_kwh,billedTe:input.billedTe,billedTusd:input.billedTusd};
 }else if(input.confirmTariff)result.warnings.push('Não foi possível comparar as tarifas informadas: confira datas, escopo e valores sem tributos.');
 if(ref.taxes?.some(t=>t.rate==null||t.status!=='confirmed'))result.warnings.push('A base não confirma todos os tributos efetivos e as condições de isenção desta conta.');
 if(ref.flag?.amount_rs_kwh==null)result.warnings.push('Bandeira não confirmada nesta competência.');
 if(ref.ecr?.some(e=>!e.usableForBilling))result.warnings.push('O cenário ECR é preliminar e não foi utilizado.');
 result.warnings.push('A conta completa depende de créditos, tipo de ligação, bases tributárias, iluminação pública e demais cobranças. Esta pré-análise não confirma cobrança indevida.');
 return result;
}
const $=id=>document.getElementById(id),result=$('result'),form=$('form');let generation=0,controller;
const num=id=>$(id).value===''?null:Number($(id).value);
function showFields(){const solar=$('solar').value==='yes';$('solar-fields').hidden=!solar;$('tariff-fields').hidden=solar;$('tariff-details').hidden=!$('confirmTariff').checked;}
$('solar').onchange=showFields;$('confirmTariff').onchange=showFields;showFields();
const money=x=>x.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function draw(d){result.replaceChildren(node('h2','Análise inconclusiva do total'),node('p',d.message,'notice'));const total=node('div','','entry');total.append(node('span','Valor informado da fatura'),node('strong',money(d.billedTotal)));result.append(total);
for(const i of d.items){const div=node('div','','entry');div.append(node('span',i.label),node('strong',money(i.value)),node('p',i.note));result.append(div);}
if(d.tariffCheck){const t=d.tariffCheck;const div=node('div','','entry');div.append(node('h3',t.status==='compatible'?'Tarifas de consumo compatíveis':'Possível divergência nas tarifas de consumo'),node('p','Referência sem tributos: TE R$ '+t.expectedTe.replace('.',',')+' e TUSD R$ '+t.expectedTusd.replace('.',',')+' por kWh. Comparação apenas das duas tarifas, não do total.'));result.append(div);}
const ul=node('ul','');d.warnings.forEach(w=>ul.append(node('li',w)));result.append(node('h3','O que falta conferir'),ul,node('p','Recomendamos conferir as rubricas com um especialista antes de contestar qualquer cobrança.'));}
form.onsubmit=async e=>{e.preventDefault();const seq=++generation;controller?.abort();controller=new AbortController();const input={month:$('month').value,solar:$('solar').value,consumption:num('consumption'),total:num('total'),standard:$('standard').checked,gd:$('gd').value,compensated:num('compensated'),confirmTariff:$('solar').value==='no'&&$('confirmTariff').checked,start:$('start').value,end:$('end').value,billedTe:num('billedTe'),billedTusd:num('billedTusd')};result.hidden=false;result.replaceChildren(node('p','Consultando referência…'));$('submit').disabled=true;try{const r=await fetch('/api/auditoria-referencia-dev?competencia='+encodeURIComponent(input.month),{signal:controller.signal,cache:'no-store'});const ref=await r.json();if(seq!==generation)return;if(!r.ok||!ref.ok)throw Error('Não foi possível consultar a referência tarifária.');draw(evaluateAudit(input,ref));}catch(e){if(seq===generation&&e.name!=='AbortError')result.replaceChildren(node('h2','Análise indisponível'),node('p',e.message));}finally{if(seq===generation){$('submit').disabled=false;result.scrollIntoView({block:'nearest',behavior:'smooth'});}}};
