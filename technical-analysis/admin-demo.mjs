import {estimateGeneration,sellingPriceCents,performanceProjection} from './core.mjs';
import {mountReportExtras} from './report-extras.mjs';
const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const demoHsp=[5,5.2,5.1,4.8,4.9,5,5.3,5.9,6.1,6,5.8,5.2];
const fmt=(n,d=0)=>n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e;}
function svgEl(tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;}
function metric(label,value,unit){const e=el('div',undefined,'ta-metric');e.append(el('small',label),el('strong',value),el('span',unit));return e;}
function chart(container,rows,{label,unit,kind='bar',secondary=false,selected=-1,onSelect}){
 const w=760,h=280,left=62,right=secondary?55:25,top=24,bottom=42,plotW=w-left-right,plotH=h-top-bottom;
 const s=svgEl('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label});const max=Math.max(1,...rows.map(r=>r.value))*1.15;
 const px=i=>left+(i+.5)*plotW/rows.length,py=v=>top+plotH*(1-v/max);
 const text=(x,y,v,attrs={})=>{const t=svgEl('text',{x,y,fill:'#687a73','font-size':11,...attrs});t.textContent=v;return t;};
 for(let i=0;i<=4;i++){const v=max*i/4,y=py(v);s.append(svgEl('line',{x1:left,x2:w-right,y1:y,y2:y,stroke:'#e3e9e3','stroke-dasharray':'3 4'}),text(left-8,y+4,fmt(v),{'text-anchor':'end'}));}
 if(kind==='line'){s.append(svgEl('polygon',{points:[px(0)+','+(top+plotH),...rows.map((r,i)=>px(i)+','+py(r.value)),px(rows.length-1)+','+(top+plotH)].join(' '),fill:'#FA4100','fill-opacity':'.10'}));s.append(svgEl('polyline',{points:rows.map((r,i)=>px(i)+','+py(r.value)).join(' '),stroke:'#FA4100','stroke-width':3,fill:'none','stroke-linejoin':'round'}));}
 rows.forEach((r,i)=>{
 const x=px(i),y=py(r.value),g=svgEl('g',{});
 const mark=kind==='line'?svgEl('circle',{cx:x,cy:y,r:3.5,fill:'#FA4100'}):svgEl('rect',{x:x-plotW/rows.length*.32,y,width:plotW/rows.length*.64,height:top+plotH-y,rx:4,fill:i===selected?'#FA4100':'#26463e'});
 const title=svgEl('title',{});title.textContent=r.label+': '+fmt(r.value,2)+' '+unit+(secondary?' · '+fmt(r.hsp,2)+' HSP':'');mark.append(title);g.append(mark);
 if(onSelect){g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',title.textContent);g.addEventListener('click',()=>onSelect(i));g.addEventListener('pointerenter',()=>{const d=container.nextElementSibling;if(d)d.textContent=title.textContent;});g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(i);}});}
 s.append(g);if(rows.length<=12||i%5===0||i===rows.length-1)s.append(text(x,h-14,r.label,{'text-anchor':'middle'}));
 });
 if(secondary){const maxH=Math.max(1,...rows.map(r=>r.hsp))*1.1;const hy=v=>top+plotH*(1-v/maxH);s.append(svgEl('polyline',{points:rows.map((r,i)=>px(i)+','+hy(r.hsp)).join(' '),fill:'none',stroke:'#FA4100','stroke-width':3,'stroke-linejoin':'round','pointer-events':'none'}));for(let i=0;i<=4;i++){const v=maxH*i/4;s.append(text(w-right+7,hy(v)+4,fmt(v,1),{fill:'#a83000'}));}rows.forEach((r,i)=>s.append(svgEl('circle',{cx:px(i),cy:hy(r.hsp),r:3,fill:'#FA4100','pointer-events':'none'})));}
 container.replaceChildren(s);
}
function mountTechnicalDemo(root){
 if(root.querySelector('.ta-demo'))return;
 const wrap=el('div',undefined,'ta-demo');
 const hero=el('header',undefined,'ta-hero');hero.append(el('small','WW SOLAR / ANÁLISE TÉCNICA'),el('h2','Engenharia e desempenho fotovoltaico'),el('p','Protótipo DEV · dados inteiramente ilustrativos · não é proposta nem aprovação técnica'));
 wrap.append(hero);
 const form=el('form',undefined,'ta-form');form.addEventListener('submit',e=>e.preventDefault());
 const fields={};
 const field=(key,label,value,min,max,step)=>{const l=el('label',label),i=el('input');i.type='number';i.value=String(value);i.min=String(min);i.max=String(max);i.step=String(step);i.required=true;l.append(i);fields[key]=i;form.append(l);};
 field('year','Ano',2027,1900,2200,1);field('dc','Potência CC (kWp)',10,0.01,100000,.01);field('ac','Potência CA (kW)',8,.01,100000,.01);field('pr','PR (%)',77,1,100,.1);field('margin','Margem demonstrativa (%)',25,0,90,.1);
 const monthly=el('details',undefined,'ta-monthly');monthly.append(el('summary','Editar as 12 HSP demonstrativas'));const monthlyGrid=el('div',undefined,'ta-month-grid');const hs=demoHsp.map((v,i)=>{const l=el('label',monthNames[i]),n=el('input');n.type='number';n.min='0';n.max='24';n.step='.001';n.required=true;n.value=String(v);l.append(n);monthlyGrid.append(l);return n;});monthly.append(monthlyGrid);form.append(monthly);
 const metrics=el('div',undefined,'ta-metrics'),status=el('p',undefined,'ta-status');status.setAttribute('role','status');wrap.append(form,status,metrics);
 const energy=el('section',undefined,'ta-card'),energyChart=el('div',undefined,'ta-chart'),monthDetail=el('p',undefined,'ta-detail');
 energy.append(el('h3','Geração e irradiação mês a mês'),el('p','Barras: kWh · Linha laranja: HSP · selecione o mês'),energyChart,monthDetail);wrap.append(energy);
 const charts=el('div',undefined,'ta-two');const a=el('section',undefined,'ta-card'),b=el('section',undefined,'ta-card'),ac=el('div',undefined,'ta-chart'),bc=el('div',undefined,'ta-chart');a.append(el('h3','Geração acumulada'),ac);b.append(el('h3','Projeção de 30 anos'),el('p','Curva fictícia de retenção: 99% no ano 1 e -0,4 ponto percentual/ano. Não é garantia de fabricante.'),bc);charts.append(a,b);wrap.append(charts);
 const commercial=el('section',undefined,'ta-card');commercial.append(el('h3','Comparativo de alternativas — exemplo'),el('p','Valores fictícios exclusivamente para testar a regra de venda.'));const opts=el('div',undefined,'ta-two');commercial.append(opts);wrap.append(commercial);
 const tableCard=el('section',undefined,'ta-card'),table=el('table'),thead=el('thead'),tr=el('tr'),tbody=el('tbody');for(const k of ['Mês','Dias','HSP','Geração (kWh)','Acumulado (kWh)'])tr.append(el('th',k));thead.append(tr);table.append(thead,tbody);const scroll=el('div',undefined,'ta-scroll');scroll.append(table);tableCard.append(el('h3','Memória de cálculo'),scroll);wrap.append(tableCard);
 const share=el('section',undefined,'ta-card');const disabled=el('button','Gerar link de 24 horas','button button-accent');disabled.disabled=true;share.append(el('h3','Compartilhamento'),el('p','A liberação depende da API privada e da autorização específica do Super Admin. Nenhum dado é salvo ou enviado por esta demonstração.'),disabled);wrap.append(share);
 const extras=mountReportExtras(wrap,energy,commercial);
 root.replaceChildren(wrap);
 let selected=0;
 function render(){
 try{
 if(!form.checkValidity())throw Error('Confira todos os campos numéricos.');
 const dc=Number(fields.dc.value),ca=Number(fields.ac.value),pr=Number(fields.pr.value)/100,year=Number(fields.year.value),margin=Math.round(Number(fields.margin.value)*100);
 const g=estimateGeneration({year,dcKwp:dc,pr,monthlyHsp:hs.map(i=>Number(i.value)),source:'Série sintética de homologação — não usar comercialmente'});
 metrics.replaceChildren(metric('Potência instalada',fmt(dc,2),'kWp'),metric('Potência do inversor',fmt(ca,2),'kW'),metric('Módulos de 500 W (equiv.)',Number.isInteger(dc*2)?fmt(dc*2):'—','un. · exemplo'),metric('CC/CA',fmt(dc/ca*100,1),'%'),metric('Desempenho',fmt(pr*100,1),'%'),metric('Média mensal',fmt(g.averageMonthlyKwh),'kWh/mês'),metric('Geração anual',fmt(g.annualKwh),'kWh/ano'),metric('Irradiação ponderada',fmt(g.weightedHsp,3),'kWh/m²/dia'));
 extras.renderLoss(pr);
 const m=g.months[selected];monthDetail.textContent=monthNames[selected]+' · '+m.days+' dias · '+fmt(m.hsp,3)+' HSP · '+fmt(m.kwh,2)+' kWh';
 chart(energyChart,g.months.map((m,i)=>({label:monthNames[i],value:m.kwh,hsp:m.hsp})),{label:'Geração e irradiação mensais',unit:'kWh',secondary:true,selected,onSelect:i=>{selected=i;render();}});
 chart(ac,g.months.map((m,i)=>({label:monthNames[i],value:m.cumulativeKwh})),{label:'Geração acumulada',unit:'kWh',kind:'line'});
 const projection=performanceProjection(g.annualKwh,Array.from({length:30},(_,i)=>.99-.004*i));chart(bc,projection.years.map(y=>({label:String(y.year),value:y.kwh})),{label:'Geração anual ilustrativa em 30 anos',unit:'kWh',kind:'line'});
 opts.replaceChildren();for(const [name,cost] of [['Alternativa A',1000000],['Alternativa B',1150000]]){const card=el('div',undefined,'ta-option');card.append(el('h4',name),el('p','Custo fictício: '+money(cost)),el('strong',money(sellingPriceCents(cost,margin))),el('small','Preço de venda demonstrativo'),el('p','Garantia, vento e compatibilidade: pendentes de documentos reais.'));opts.append(card);}
 tbody.replaceChildren();for(const m of g.months){const tr=el('tr');for(const v of [monthNames[m.month-1],m.days,fmt(m.hsp,3),fmt(m.kwh,2),fmt(m.cumulativeKwh,2)])tr.append(el('td',v));tbody.append(tr);}
 status.textContent='Cálculos demonstrativos atualizados.';
 }catch(e){extras.clearLoss();metrics.replaceChildren();energyChart.replaceChildren();ac.replaceChildren();bc.replaceChildren();opts.replaceChildren();tbody.replaceChildren();monthDetail.textContent='';status.textContent=e.message;}
 }
 form.addEventListener('input',render);render();
}
export {mountTechnicalDemo};
