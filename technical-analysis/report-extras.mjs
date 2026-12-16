import {evaluateElectrical} from './core.mjs';
const colors=['#FA4100','#172123','#81F002','#65776e','#a5b7ac'];
const fmt=(v,d=1)=>v.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const el=(t,s,c)=>{const e=document.createElement(t);if(s!==undefined)e.textContent=s;if(c)e.className=c;return e;};
const svg=(t,a={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v] of Object.entries(a))e.setAttribute(k,String(v));return e;};
function label(s,x,y,t,a={}){const e=svg('text',{x,y,fill:'#536962','font-size':11,...a});e.textContent=t;s.append(e);return e;}
function title(e,t){const n=svg('title');n.textContent=t;e.append(n);return e;}
function canvas(w,h,name){return svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':name});}
function card(heading,sub){const e=el('section',undefined,'ta-card');e.append(el('h3',heading));if(sub)e.append(el('p',sub));return e;}
function heading(t,sub){const e=el('div',undefined,'ta-section-heading');e.append(el('h2',t),el('p',sub));return e;}
function fact(name,value){const e=el('div',undefined,'ta-fact');e.append(el('small',name),el('strong',value));return e;}
function facts(items){const e=el('div',undefined,'ta-facts');items.forEach(([k,v])=>e.append(fact(k,v)));return e;}
function legend(items){const e=el('div',undefined,'ta-legend');items.forEach(([name,c])=>{const n=el('span');const sw=svg('svg',{viewBox:'0 0 12 12','aria-hidden':'true'});sw.append(svg('rect',{width:12,height:12,rx:2,fill:c}));n.append(sw,el('span',name));e.append(n);});return e;}
const lossNames=['Temperatura','Sujeira','Cabeamento','Conversão','Outras'];
export function lossBreakdown(pr,weights=[35,25,15,15,10]){
 if(!Number.isFinite(pr)||pr<0||pr>1||!Array.isArray(weights)||weights.length!==5||weights.some(v=>!Number.isFinite(v)||v<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-100)>1e-8)throw Error('Distribuição de perdas inválida');
 return weights.map(w=>(1-pr)*100*w/100);
}
export function coverageScore(checks){
 if(!Array.isArray(checks)||!checks.length||checks.some(x=>typeof x!=='boolean'))throw Error('Evidências inválidas');
 return 100*checks.filter(Boolean).length/checks.length;
}
const structures=[{name:'Estrutura A',type:'Biapoiada',price:2400,w:[25,null,null],wind:180,docs:[true,true,false,false,false],corrosion:[true,false,false],maint:[true,false],mechanical:[true,false,false]},{name:'Estrutura B',type:'Monoposte',price:3100,w:[25,15,12],wind:180,docs:[true,true,true,false,false],corrosion:[true,true,true],maint:[true,true],mechanical:[true,true,false]}];
function structureDrawing(monopole){
 const s=canvas(340,145,'Ilustração genérica de estrutura '+(monopole?'monoposte':'biapoiada')+' — sem escala');
 const line=(x1,y1,x2,y2,c='#172123',width=4)=>s.append(svg('line',{x1,y1,x2,y2,stroke:c,'stroke-width':width,'stroke-linecap':'round'}));
 s.append(svg('line',{x1:20,y1:125,x2:320,y2:125,stroke:'#9aad9f','stroke-dasharray':'6 4'}));
 const base=x=>s.append(svg('rect',{x:x-13,y:118,width:26,height:14,rx:2,fill:'#65776e'}));
 if(monopole){line(170,117,170,56,'#172123',9);line(170,91,112,68);line(170,91,236,46);base(170);}
 else{line(80,118,80,76);line(252,118,252,42);line(80,99,252,59,'#65776e',3);base(80);base(252);}
 s.append(svg('polygon',{points:'45,74 291,28 296,38 50,84',fill:'#172123',stroke:'#FA4100','stroke-width':2}));
 label(s,170,17,'ESQUEMA ILUSTRATIVO',{'text-anchor':'middle','font-weight':700});return s;
}
function bars(rows,unit,max){
 const s=canvas(460,Math.max(100,rows.length*58+20),'Comparativo '+unit);rows.forEach((r,i)=>{
 const y=22+i*58;label(s,4,y,r[0],{'font-weight':700});
 r.slice(1).forEach((v,j)=>{const yy=y+6+j*17;if(v===null){label(s,155,yy+10,'Não informado',{'font-size':10});return;}const width=v/max*230;s.append(title(svg('rect',{x:155,y:yy,width,height:12,rx:3,fill:colors[j]}),fmt(v,1)+' '+unit));label(s,160+width,yy+10,fmt(v,unit==='R$'?0:1),{'font-size':10});});
 });return s;
}
function radar(){
 const s=canvas(360,280,'Radar de cobertura de evidências fictícias, não de segurança');const names=['Documentos','Corrosão','Manutenção','Mecânica','Garantias'];const cx=180,cy=132,r=86;
 const point=(i,v)=>[cx+Math.sin(i*2*Math.PI/5)*r*v/100,cy-Math.cos(i*2*Math.PI/5)*r*v/100];
 for(const v of [25,50,75,100])s.append(svg('polygon',{points:names.map((_,i)=>point(i,v).join(',')).join(' '),fill:'none',stroke:'#dbe6da'}));
 names.forEach((n,i)=>{const [x,y]=point(i,100),[tx,ty]=point(i,125);s.append(svg('line',{x1:cx,y1:cy,x2:x,y2:y,stroke:'#dbe6da'}));label(s,tx,ty,n,{'text-anchor':'middle','font-size':10});});
 structures.forEach((a,j)=>{const values=[a.docs,a.corrosion,a.maint,a.mechanical,a.w.map(v=>v!==null)].map(coverageScore);s.append(svg('polygon',{points:values.map((v,i)=>point(i,v).join(',')).join(' '),fill:colors[j],'fill-opacity':.10,stroke:colors[j],'stroke-width':2}));values.forEach((v,i)=>{const [x,y]=point(i,v);s.append(title(svg('circle',{cx:x,cy:y,r:4,fill:colors[j]}),a.name+' · '+names[i]+': '+fmt(v)+'%'));});});
 return s;
}
function deviceDrawing(kind){const s=canvas(200,130,'Equipamento genérico ilustrativo: '+kind);
 if(kind==='Módulo'){s.append(svg('rect',{x:65,y:8,width:70,height:110,rx:3,fill:'#172123',stroke:'#65776e','stroke-width':3}));for(let i=1;i<5;i++)s.append(svg('line',{x1:65+i*14,x2:65+i*14,y1:8,y2:118,stroke:'#65776e'}));for(let i=1;i<8;i++)s.append(svg('line',{x1:65,x2:135,y1:8+i*13.75,y2:8+i*13.75,stroke:'#65776e'}));}
 else {const inv=kind==='Inversor';s.append(svg('rect',{x:48,y:17,width:104,height:88,rx:8,fill:inv?'#fff':'#172123',stroke:'#65776e','stroke-width':2}),svg('rect',{x:58,y:25,width:84,height:19,rx:4,fill:'#172123'}),svg('circle',{cx:70,cy:34,r:3,fill:'#81F002'}));label(s,100,67,inv?'INVERSOR':'DPS CC',{'text-anchor':'middle',fill:inv?'#172123':'#fff','font-weight':700});for(let i=0;i<4;i++)s.append(svg('rect',{x:62+i*22,y:105,width:8,height:10,rx:2,fill:i%2?'#FA4100':'#65776e'}));}return s;}
export function demoElectrical(temp,currentGain){
 const module={wp:500,voc:50,vmp:40,imp:12.5,isc:13,vocTempCoefficient:-.0025,vmpTempCoefficient:-.003,maxSystemV:1500};
 const inverter={acW:8000,maxDcW:12000,maxDcV:1000,mpptMinV:200,mpptMaxV:850,startupV:250,inputs:[{maxStrings:2,maxImp:30,maxIsc:40,maxStringImp:18,maxStringIsc:25,maxDcW:8000},{maxStrings:2,maxImp:20,maxIsc:30,maxStringImp:18,maxStringIsc:25,maxDcW:8000}]};
 const mppts=[[5,5],[10]];
 // Fixture independente de 20 módulos. Fatores hipotéticos, não fatores normativos.
 const result=evaluateElectrical({module,inverter,mppts,expectedModules:20,conditions:{minCellC:temp,maxCellC:65,operatingCurrentFactor:1+currentGain/100,shortCircuitFactor:1.25*(1+currentGain/100),voltageFactor:1.01},externalProtection:{maxV:900,maxOperatingA:25,maxDesignIscA:25}});
 return {result,module,inverter,mppts};
}
function electricalSection(){
 const e=card('Dimensionamento elétrico — exemplo independente','Equipamentos e topologia fictícios: 20 módulos de 500 W, 10 kWp CC, inversor 8 kW. Não acompanha a potência editável do simulador energético e não é projeto executivo.');
 const grid=el('div',undefined,'ta-two');const drawing=el('div',undefined,'ta-diagram'),side=el('div');
 const form=el('form',undefined,'ta-electrical-controls');form.addEventListener('submit',ev=>ev.preventDefault());
 const range=(name,min,max,value)=>{const l=el('label',name),output=el('strong',String(value)),i=el('input');i.type='range';i.min=String(min);i.max=String(max);i.value=String(value);l.append(output,i);form.append(l);return {i,output};};
 const temp=range('Temperatura mínima de célula (°C)',-10,25,10),gain=range('Acréscimo de corrente hipotético (%)',0,40,8);
 const out=el('div'),checks=el('div',undefined,'ta-limits');side.append(form,out,checks);grid.append(drawing,side);e.append(grid);
 function render(){
 const t=Number(temp.i.value),g=Number(gain.i.value);temp.output.textContent=t+' °C';gain.output.textContent=g+'%';
 const {result,inverter,mppts}=demoElectrical(t,g);const s=canvas(650,260,'Diagrama conceitual de strings e MPPTs — não é ligação executiva');
 const box=(x,y,w,h,txt,dark=false)=>{s.append(svg('rect',{x,y,width:w,height:h,rx:8,fill:dark?'#172123':'#f8faf7',stroke:dark?'#172123':'#b7c9bc'}));label(s,x+w/2,y+h/2+4,txt,{'text-anchor':'middle','font-size':12,fill:dark?'#fff':'#172123','font-weight':700});};
 const wire=(x1,y1,x2,y2)=>s.append(svg('line',{x1,y1,x2,y2,stroke:'#FA4100','stroke-width':2}));
 [0,1,2].forEach(i=>{const y=24+i*76;box(10,y,145,44,i===2?'S3 · 10 módulos':'S'+(i+1)+' · 5 módulos');wire(155,y+22,192,y+22);box(192,y,98,44,'Proteção CC');wire(290,y+22,335,i===2?198:84);});
 box(335,58,138,52,'MPPT 1 · 2 strings',true);box(335,172,138,52,'MPPT 2 · 1 string',true);wire(473,84,500,130);wire(473,198,500,130);box(500,105,140,50,'Saída CA · 8 kW',true);drawing.replaceChildren(s);
 if(result.status==='incomplete'){out.textContent=result.reason;checks.replaceChildren();return;}
 const groups=result.groups.filter(x=>x.strings);out.replaceChildren(facts([['Voc máxima corrigida',fmt(Math.max(...groups.map(x=>x.vocCold)))+' V'],['Vmp a 65 °C',fmt(Math.min(...groups.map(x=>x.vmpHot)))+' V (mín.)'],['Corrente operacional',fmt(Math.max(...groups.map(x=>x.impTotal)))+' A (máx.)'],['Relação CC/CA',fmt(result.dcAcRatio*100)+'%']]),el('p',result.status==='preliminary_pass'?'Verificações preliminares atendidas no exemplo.':'Atenção: há limites não atendidos no exemplo.',result.status==='preliminary_pass'?'ta-good':'ta-warn'));
 checks.replaceChildren();
 groups.forEach((m,i)=>{const limit=inverter.inputs[i];for(const [name,v,l] of [['Imp MPPT '+m.mppt,m.impTotal,limit.maxImp],['Isc MPPT '+m.mppt,m.iscTotal,limit.maxIsc],['Voc MPPT '+m.mppt,m.vocCold,inverter.maxDcV]]){const row=el('div',undefined,'ta-limit');const p=el('progress');p.max=Math.max(100,v/l*100);p.value=v/l*100;p.setAttribute('aria-label',name);row.append(el('span',name),el('strong',fmt(v/l*100)+'% · '+fmt(v)+' / '+fmt(l)),p);if(v>l)row.classList.add('ta-over');checks.append(row);}});
 const failed=result.checks.filter(c=>!c.passed);if(failed.length)checks.append(el('p','Verificações não atendidas: '+failed.map(c=>c.id).join(', '),'ta-warn'));
 }
 form.addEventListener('input',render);render();return e;
}
function securitySection(){
 const e=card('Segurança e certificações','Demonstração de filtros e estados documentais; não atesta conformidade de produtos reais.');
 const statuses=[['Vento','Em análise','Velocidade declarada não substitui estudo do local.'],['Corrosão','Pendente','Verificar classe ambiental e termo de garantia.'],['DPS CC','Pendente','Conferir tensão, corrente e topologia.'],['AFCI','Pendente','Verificar versão exata do inversor.'],['Inmetro','Pendente','Consultar registro do modelo e lote.'],['Documentação','Em análise','Revisão e origem dos arquivos.'],['Normas aplicáveis','Em análise','Verificar requisitos e evidências do projeto.']];
 const toolbar=el('div',undefined,'ta-filter'),grid=el('div',undefined,'ta-security');e.append(toolbar,grid);
 function render(filter){grid.replaceChildren();statuses.filter(r=>filter==='Todos'||r[1]===filter).forEach(r=>{const c=el('div',undefined,'ta-option');c.append(el('small',r[1],'ta-state'),el('strong',r[0]),el('p',r[2]));grid.append(c);});if(!grid.children.length)grid.append(el('p','Nenhum item nesta categoria.'));for(const b of toolbar.children)b.setAttribute('aria-pressed',String(b.textContent===filter));}
 for(const f of ['Todos','Confirmado','Em análise','Pendente']){const b=el('button',f);b.type='button';b.addEventListener('click',()=>render(f));toolbar.append(b);}render('Todos');return e;
}
export function mountReportExtras(wrap,energy,commercial){
 const nav=el('nav',undefined,'ta-report-nav');nav.setAttribute('aria-label','Navegação do relatório');const makeLink=(id,t)=>{const a=el('a',t);a.href='#'+id;nav.append(a);};
 energy.id='ta-generation';commercial.id='ta-commercial';
 const energyLayout=el('div',undefined,'ta-energy-layout');energy.before(energyLayout);energyLayout.append(energy);
 const loss=card('Distribuição das perdas','Divisão hipotética apenas para visualização; não é medição nem cálculo de perdas por componente.');const lossGraph=el('div'),lossLegend=el('div');loss.append(lossGraph,lossLegend);energyLayout.append(loss);
 const structure=el('section',undefined,'ta-section');structure.id='ta-structures';structure.append(heading('Comparativo de estruturas','Dois modelos genéricos, valores e coberturas fictícios.'));
 const sc=el('div',undefined,'ta-two');structures.forEach((a,i)=>{const c=card(a.name+' · '+a.type,'Modelo demonstrativo · sem escala');const pic=el('div',undefined,'ta-illustration');pic.append(structureDrawing(i===1));c.append(pic,facts([['Valor ilustrativo',brl(a.price)],['Vento declarado (exemplo)',a.wind+' km/h'],['Garantia C3',a.w[0]+' anos'],['Garantia C4 / C5',a.w.slice(1).map(x=>x===null?'Não informado':x+' a').join(' / ')]]),el('p','Pendências: fundação, fixação dos módulos e verificação de cargas no local.'));sc.append(c);});structure.append(sc);
 const compare=el('div',undefined,'ta-two'),r=card('Radar de cobertura documental','Percentual de critérios com evidência fictícia em cada grupo. Não é nota de segurança, desempenho ou robustez.');r.append(radar(),legend(structures.map((a,i)=>[a.name,colors[i]])));const w=card('Garantias e investimento','Anos e reais em escalas separadas. Ausência de informação não equivale a zero.');w.append(bars(['C3','C4','C5'].map((n,i)=>[n,...structures.map(a=>a.w[i])]),'anos',25),bars([['Preço',...structures.map(a=>a.price)]],'R$',3100),legend(structures.map((a,i)=>[a.name,colors[i]])));compare.append(r,w);structure.append(compare);
 const equipment=el('section',undefined,'ta-section');equipment.id='ta-equipment';equipment.append(heading('Equipamentos principais','Especificações fictícias, apenas para validar a apresentação.'));const eq=el('div',undefined,'ta-three');
 for(const [kind,items] of [['Módulo',[['Potência','500 W'],['Tecnologia','Exemplo bifacial'],['Voc / Vmp','50 / 40 V']]],['Inversor',[['Potência CA','8 kW'],['MPPTs','2'],['Tensão CC máxima','1.000 V']]],['Proteção CC',[['Tipo','Circuito independente'],['Tensão','900 V (exemplo)'],['Corrente','25 A (exemplo)']]]]){const c=card(kind,'Sem fabricante real associado');const pic=el('div',undefined,'ta-illustration');pic.append(deviceDrawing(kind));c.append(pic,facts(items));const d=el('details');d.append(el('summary','Ver detalhes técnicos'),el('p','Fonte e revisão documental pendentes. Não utilizar esta ficha para instalação.'));c.append(d);eq.append(c);}equipment.append(eq);
 const electrical=electricalSection();electrical.id='ta-electrical';const security=securitySection();security.id='ta-security';commercial.before(structure,equipment,electrical,security);
 const conclusion=el('section',undefined,'ta-hero ta-conclusion');conclusion.id='ta-conclusion';conclusion.append(el('small','WW SOLAR / ESTUDO PRELIMINAR'),el('h2','Conclusão técnica e recomendações'));const cg=el('div',undefined,'ta-three');for(const [t,p] of [['Resumo','Simulação energética e comparação de alternativas genéricas.'],['Recomendação','Nenhuma indicação definitiva sem documentação e equalização das propostas.'],['Condições para aprovação','Validar proteção, corrente, fixação, vento, solo e documentos.']]){const c=el('div',undefined,'ta-conclusion-card');c.append(el('strong',t),el('p',p));cg.append(c);}conclusion.append(cg);commercial.after(conclusion);
 for(const [id,t] of [['ta-generation','Geração'],['ta-structures','Estruturas'],['ta-equipment','Equipamentos'],['ta-electrical','Dimensionamento'],['ta-security','Segurança'],['ta-commercial','Investimento'],['ta-conclusion','Conclusão']])makeLink(id,t);wrap.firstElementChild.after(nav);
 return {renderLoss(pr){const vals=lossBreakdown(pr),s=canvas(230,210,'Distribuição hipotética das perdas');const total=vals.reduce((a,b)=>a+b,0),circ=2*Math.PI*65;let off=0;s.append(svg('circle',{cx:115,cy:100,r:65,stroke:'#e3e9e3','stroke-width':26,fill:'none'}));vals.forEach((v,i)=>{if(total<=0)return;const length=v/total*circ;s.append(title(svg('circle',{cx:115,cy:100,r:65,fill:'none',stroke:colors[i],'stroke-width':26,'stroke-dasharray':length+' '+(circ-length),'stroke-dashoffset':-off,transform:'rotate(-90 115 100)'}),lossNames[i]+': '+fmt(v,2)+' pontos percentuais'));off+=length;});label(s,115,102,fmt(total,1)+'%',{'text-anchor':'middle','font-size':24,'font-weight':700,fill:'#172123'});label(s,115,119,'perdas globais',{'text-anchor':'middle'});lossGraph.replaceChildren(s);lossLegend.replaceChildren(legend(vals.map((v,i)=>[lossNames[i]+' · '+fmt(v,2)+' p.p.',colors[i]])));},clearLoss(){lossGraph.replaceChildren();lossLegend.replaceChildren();}};
}
