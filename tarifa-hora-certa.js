(function(root){
'use strict';
const valid=n=>Number.isFinite(n)&&n>=0;
function calculateCosts({consumption,totals,flat}){
 if(![consumption,totals].every(a=>Array.isArray(a)&&a.length===3&&a.every(valid))||!valid(flat))throw new RangeError('Informe consumo e tarifas válidos.');
 return {
  hourly:consumption.reduce((s,n,i)=>s+n*totals[i],0),
  conventional:consumption.reduce((s,n)=>s+n,0)*flat
 };
}
// Art. 655-G, § 5º: both rates are TE Energia applicable to the receiving unit.
function convertCredit({injected,source,target,teEnergia}){
 if(!valid(injected)||![source,target].every(n=>Number.isInteger(n)&&n>=0&&n<3)||
 !Array.isArray(teEnergia)||teEnergia.length!==3||!teEnergia.every(n=>Number.isFinite(n)&&n>0))
  throw new RangeError('Informe a TE Energia positiva dos três postos da unidade recebedora.');
 const ratio=teEnergia[source]/teEnergia[target];
 return {equivalent:injected*ratio,ratio};
}
function calculate(input){return {...calculateCosts(input),...convertCredit(input)};}
if(typeof module==='object'&&module.exports)module.exports={calculate,calculateCosts,convertCredit};
if(typeof document==='undefined')return;
const form=document.getElementById('hora-form');if(!form)return;
const get=id=>document.getElementById(id);
const rows=get('rate-rows'),posts=['Fora de ponta','Intermediário','Ponta'];
const ref=root.WWSolarTariff?.referenceAt(new Date()),white=ref?.white,period=ref?.period;
// TE Energia is a separate tariff component. Values from ANEEL component data
// for ENEL CE, B1 residential, Branca, tariff of application, act 3324/2026.
const creditReference=Object.freeze({reh:'3324/2026',start:'2026-08-26',end:'2027-04-21',values:Object.freeze([.228055,.228055,.392254])});
const credit=white&&white.reh===creditReference.reh&&white.start===creditReference.start&&white.end===creditReference.end?creditReference:null;
const defaults=posts.map((_,i)=>[[200,50,100][i],white?white.posts[i].te+white.posts[i].tusd:'',white?white.posts[i].te:'']);
posts.forEach((name,i)=>{
 const row=document.createElement('tr'),head=document.createElement('th');
 head.scope='row';head.textContent=name;row.append(head);
 ['Consumo','TE mais TUSD','TE total'].forEach((label,j)=>{
  const cell=document.createElement('td'),input=document.createElement('input');
  input.type='number';input.min='0';input.step='any';input.required=true;input.disabled=j!==0;
  input.id='hora-'+j+'-'+i;input.defaultValue=String(defaults[i][j]);
  input.setAttribute('aria-label',name+' '+label);cell.append(input);row.append(cell);
 });rows.append(row);
 const field=get('credit-te-'+i);
 field.defaultValue=credit?String(credit.values[i]):'';field.value=field.defaultValue;
});
const flat=get('flat');flat.defaultValue=period?String(period.te+period.tusd):'';flat.value=flat.defaultValue;
get('rates-source').textContent=white&&period?'Referência ANEEL · Enel CE B1 · ato '+white.reh+' · '+white.start+' a '+white.end+' · sem tributos. Tarifa Branca usada para comparação.'
 :'Sem referência oficial vigente cadastrada. Selecione informar tarifas para continuar.';
get('credit-source').textContent=credit?'TE Energia · ANEEL · Enel CE B1 Branca · ato '+credit.reh+' · '+credit.start+' a '+credit.end+'.'
 :'Sem TE Energia vigente cadastrada. Informe os componentes da unidade recebedora para converter créditos.';
const num=id=>get(id).value.trim()===''?NaN:Number(get(id).value);
const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
function render(){
 const arr=j=>posts.map((_,i)=>num('hora-'+j+'-'+i));
 try{
  const r=calculateCosts({consumption:arr(0),totals:arr(1),flat:num('flat')});
  get('hora-result').textContent='Antes dos créditos — por horário: '+money(r.hourly)+' · convencional: '+money(r.conventional)+'.';
 }catch(e){get('hora-result').textContent=e.message;}
 try{
  const r=convertCredit({teEnergia:posts.map((_,i)=>num('credit-te-'+i)),injected:num('injected'),source:num('source'),target:num('target')});
  const rate=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:6});
  get('credit-result').textContent='Equivalência pela TE Energia: '+fmt(num('injected'))+' kWh × '+rate(num('credit-te-'+num('source')))+' ÷ '+rate(num('credit-te-'+num('target')))+' = '+fmt(r.equivalent)+' kWh no posto de consumo selecionado.';
 }catch(e){get('credit-result').textContent=e.message;}
}
function syncRates(){
 const custom=get('custom-rates').checked;
 const fields=[get('flat')];
 for(let j=1;j<3;j++)for(let i=0;i<3;i++)fields.push(get('hora-'+j+'-'+i));
 for(const field of fields){field.disabled=!custom;if(!custom)field.value=field.defaultValue;}
}
function syncCredit(){
 const custom=get('custom-credit').checked;
 for(let i=0;i<3;i++){const field=get('credit-te-'+i);field.disabled=!custom;if(!custom)field.value=field.defaultValue;}
 get('credit-source').textContent=custom?'TE Energia informada para a unidade recebedora.':credit?'TE Energia · ANEEL · Enel CE B1 Branca · ato '+credit.reh+' · '+credit.start+' a '+credit.end+'.':'Sem TE Energia vigente cadastrada. Informe os componentes da unidade recebedora para converter créditos.';
}
get('custom-rates').addEventListener('change',syncRates);
get('custom-credit').addEventListener('change',syncCredit);
form.addEventListener('input',render);form.addEventListener('change',render);
form.addEventListener('reset',()=>setTimeout(()=>{syncRates();syncCredit();render();},0));
form.addEventListener('submit',e=>e.preventDefault());syncRates();syncCredit();render();
})(globalThis);
