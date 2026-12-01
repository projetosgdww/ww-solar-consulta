import {prepareQuote} from './quote-core.mjs';
import {performanceProjection} from './core.mjs';
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const el=(t,v,c)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=String(v);if(c)n.className=c;return n;};
const fmt=(v,d=0)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const money=v=>(v/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const svg=(t,a={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v] of Object.entries(a))e.setAttribute(k,String(v));return e;};
function label(s,x,y,v,a={}){const n=svg('text',{x,y,fill:'#536962','font-size':11,...a});n.textContent=v;s.append(n);}
function section(t,sub){const n=el('section',undefined,'ta-card');n.append(el('h3',t));if(sub)n.append(el('p',sub));return n;}
function detail(t,...nodes){const d=el('details',undefined,'ta-customer-details');d.append(el('summary',t),...nodes);return d;}
function metric(t,v,u){const n=el('div',undefined,'ta-metric');n.append(el('small',t),el('strong',v),el('span',u));return n;}
function chart(rows,{line=false,dual=false,unit='kWh',name='Geração',onSelect}={}){
 const w=720,h=260,l=60,r=dual?55:25,t=25,b=40,pw=w-l-r,ph=h-t-b,s=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':name});
 const max=Math.max(1,...rows.map(d=>d.value))*1.12,x=i=>l+(i+.5)*pw/rows.length,y=v=>t+ph*(1-v/max);
 for(let i=0;i<=4;i++){const v=i*max/4,yy=y(v);s.append(svg('line',{x1:l,x2:w-r,y1:yy,y2:yy,stroke:'#dbe6da','stroke-dasharray':'3 4'}));label(s,l-8,yy+4,fmt(v),{'text-anchor':'end'});}
 if(line){s.append(svg('polygon',{points:[x(0)+','+(t+ph),...rows.map((d,i)=>x(i)+','+y(d.value)),x(rows.length-1)+','+(t+ph)].join(' '),fill:'#FA4100','fill-opacity':.1}),svg('polyline',{points:rows.map((d,i)=>x(i)+','+y(d.value)).join(' '),fill:'none',stroke:'#FA4100','stroke-width':3}));}
 rows.forEach((d,i)=>{const g=svg('g'),mark=line?svg('circle',{cx:x(i),cy:y(d.value),r:3.5,fill:'#FA4100'}):svg('rect',{x:x(i)-pw/rows.length*.33,y:y(d.value),width:pw/rows.length*.66,height:t+ph-y(d.value),rx:4,fill:'#26463e'});const title=svg('title');title.textContent=d.label+' · '+fmt(d.value,2)+' '+unit+(dual?' · '+fmt(d.hsp,3)+' HSP':'');g.append(mark,title);if(onSelect){g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',title.textContent);g.addEventListener('pointerenter',()=>onSelect(i));g.addEventListener('focus',()=>onSelect(i));g.addEventListener('click',()=>onSelect(i));g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(i);}});}s.append(g);if(rows.length<=12||i%5===0||i===rows.length-1)label(s,x(i),h-12,d.label,{'text-anchor':'middle'});});
 if(dual){const m=Math.max(1,...rows.map(d=>d.hsp))*1.12,hy=v=>t+ph*(1-v/m);s.append(svg('polyline',{points:rows.map((d,i)=>x(i)+','+hy(d.hsp)).join(' '),fill:'none',stroke:'#FA4100','stroke-width':3,'pointer-events':'none'}));rows.forEach((d,i)=>s.append(svg('circle',{cx:x(i),cy:hy(d.hsp),r:3,fill:'#FA4100','pointer-events':'none'})));for(let i=0;i<=4;i++)label(s,w-r+7,hy(m*i/4)+4,fmt(m*i/4,1),{fill:'#a83000'});}
 return s;
}
function renderCustomer(root,s){
 const wrap=el('div',undefined,'ta-demo ta-customer'),p=s.project,g=s.generation,q=s.quote;
 const hero=el('header',undefined,'ta-hero');hero.append(el('small','WW SOLAR · PROPOSTA DEMONSTRATIVA'),el('h2',p.title),el('p',p.municipality+' · '+p.state+' | Estudo preliminar'));wrap.append(hero);
 const metrics=el('div',undefined,'ta-metrics');metrics.append(metric('Potência instalada',fmt(p.dcKwp,2),'kWp'),metric('Geração média mensal',fmt(g.averageMonthlyKwh),'kWh/mês estimados'),metric('Geração anual',fmt(g.annualKwh),'kWh/ano estimados'),metric('Investimento em equipamentos',money(q.salePriceCents),'valor demonstrativo'));wrap.append(metrics);
 const energy=section('Quanto o sistema pode gerar?','A produção varia durante o ano. Barras: energia em kWh. Linha laranja: irradiação média diária.');const info=el('p',undefined,'ta-detail');const select=i=>{const m=g.months[i];info.textContent=months[i]+' · '+m.days+' dias · '+fmt(m.kwh,1)+' kWh · '+fmt(m.hsp,3)+' HSP';};energy.append(chart(g.months.map((m,i)=>({label:months[i],value:m.kwh,hsp:m.hsp})),{dual:true,onSelect:select,name:'Geração e irradiação mensal'}),info);select(0);wrap.append(energy);
 const equipments=section('O que está incluído','Equipamentos e quantidades deste orçamento.');const grid=el('div',undefined,'ta-three');q.equipment.forEach(e=>{const c=el('div',undefined,'ta-option');c.append(el('small',e.kind),el('strong',e.quantity+' un.'),el('span',e.manufacturer+' · '+e.model));grid.append(c);});equipments.append(grid);wrap.append(equipments);
 const technical=section('Detalhes da análise','Abra apenas as informações que desejar consultar.');
 const acc=chart(g.months.map((m,i)=>({label:months[i],value:m.cumulativeKwh/1000})),{line:true,unit:'MWh',name:'Geração acumulada'});
 const proj=performanceProjection(g.annualKwh,Array.from({length:30},(_,i)=>.99-.004*i));
 const long=chart(proj.years.map(y=>({label:String(y.year),value:y.kwh/1000})),{line:true,unit:'MWh',name:'Projeção ilustrativa de 30 anos'});
 technical.append(detail('Geração acumulada no ano',acc),detail('Projeção de 30 anos',el('p','Curva ilustrativa de degradação; a garantia real depende do modelo e da documentação.'),long),detail('Irradiação e perdas',el('p','Fonte: '+g.source),el('p','PR: '+fmt(g.pr*100,1)+'% · perdas globais estimadas: '+fmt((1-g.pr)*100,1)+'%.')),detail('Dimensionamento, proteções e certificações',el('p','Inversor: '+fmt(p.acKw,2)+' kW · relação CC/CA: '+fmt(p.dcKwp/p.acKw*100,1)+'%.'),el('p','Validação das strings, MPPTs, garantias e registros documentais pendente. Não representa aprovação técnica.')));wrap.append(technical);
 const conclusion=section('Condições da proposta',s.disclaimer);conclusion.append(el('p','Este ambiente apresenta dados fictícios. Não há envio ao cliente, validade comercial ou contratação ativa.'));wrap.append(conclusion);root.replaceChildren(wrap);
}
export function mountSingleQuoteDemo(root){
 if(root.querySelector('.ta-single-root'))return;
 const outer=el('div',undefined,'ta-single-root ta-demo');const toolbar=el('div',undefined,'ta-filter'),edit=el('button','Definir informações'),view=el('button','Prévia do cliente');edit.type=view.type='button';toolbar.append(edit,view);outer.append(toolbar);
 const panel=el('section',undefined,'ta-card'),customer=el('div');outer.append(panel,customer);root.replaceChildren(outer);
 panel.append(el('h3','Dados do orçamento único'),el('p','Use somente informações fictícias nesta homologação. Não há persistência. Margem interna padrão: 25%.'));
 const form=el('form',undefined,'ta-form'),fields={};form.addEventListener('submit',e=>e.preventDefault());panel.append(form);
 function field(key,title,value,type='text',min,max,step){const l=el('label',title),i=el('input');i.type=type;i.value=String(value);i.required=true;if(min!==undefined)i.min=String(min);if(max!==undefined)i.max=String(max);if(step!==undefined)i.step=String(step);l.append(i);form.append(l);fields[key]=i;return i;}
 const n=(k,t,v,min,max,step)=>field(k,t,v,'number',min,max,step);
 field('title','Título','Kit fotovoltaico de solo — exemplo');field('municipality','Município','Município demonstrativo');field('state','UF','XX').maxLength=2;n('year','Ano de referência',2027,1900,2200,1);
 n('moduleCount','Quantidade de módulos',20,1,100000,1);n('moduleWp','Potência por módulo (W)',500,1,2000,1);field('moduleManufacturer','Fabricante do módulo','Fabricante exemplo');field('moduleModel','Modelo do módulo','M500');
 n('inverterCount','Quantidade de inversores',1,1,1000,1);n('inverterKw','Potência CA unitária (kW)',8,.01,100000,.01);field('inverterManufacturer','Fabricante do inversor','Fabricante exemplo');field('inverterModel','Modelo do inversor','I8');
 field('structureManufacturer','Fabricante da estrutura','Fabricante exemplo');field('structureModel','Modelo da estrutura','Solo');n('structureCount','Quantidade de estruturas',3,1,100000,1);n('protectionCount','Quantidade de proteções CC',1,0,100000,1);field('protectionManufacturer','Fabricante da proteção','Fabricante exemplo');field('protectionModel','Modelo da proteção','P1');
 n('costReais','Custo fictício (R$)',10000,.01,10000000,.01);n('pr','PR (%)',77,1,100,.1);field('source','Fonte da irradiação','Série sintética de homologação');
 const hs=el('details',undefined,'ta-monthly');hs.append(el('summary','Irradiação média diária dos 12 meses (HSP)'));const hgrid=el('div',undefined,'ta-month-grid');const inputs=[5,5.2,5.1,4.8,4.9,5,5.3,5.9,6.1,6,5.8,5.2].map((v,i)=>{const l=el('label',months[i]),a=el('input');a.type='number';a.min='0';a.max='24';a.step='.001';a.value=String(v);a.required=true;l.append(a);hgrid.append(l);return a;});hs.append(hgrid);form.append(hs);
 const status=el('p',undefined,'ta-status');status.setAttribute('role','status');const action=el('button','Visualizar orçamento', 'button');action.type='button';panel.append(status,action);
 function show(which){panel.hidden=which==='view';customer.hidden=which!=='view';edit.setAttribute('aria-pressed',String(which==='edit'));view.setAttribute('aria-pressed',String(which==='view'));}
 function read(){if(!form.checkValidity())throw Error('Confira os campos obrigatórios.');const d={};for(const [k,i] of Object.entries(fields))d[k]=i.type==='number'?Number(i.value):i.value;d.costCents=Math.round(d.costReais*100);d.pr/=100;d.monthlyHsp=inputs.map(i=>Number(i.value));return prepareQuote(d);}
 function preview(){try{renderCustomer(customer,read());status.textContent='Prévia atualizada.';show('view');}catch(e){customer.replaceChildren();status.textContent=e.message;show('edit');}}
 edit.addEventListener('click',()=>show('edit'));view.addEventListener('click',preview);action.addEventListener('click',preview);form.addEventListener('input',()=>{status.textContent='Dados alterados. Gere uma nova prévia.';customer.replaceChildren();});preview();
}
