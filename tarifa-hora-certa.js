(function(root){
'use strict';
function calculate({consumption,totals,te,flat,injected,source,target}){
 const valid=n=>Number.isFinite(n)&&n>=0;
 if(![consumption,totals,te].every(a=>Array.isArray(a)&&a.length===3&&a.every(valid))||!valid(flat)||!valid(injected)||![source,target].every(n=>Number.isInteger(n)&&n>=0&&n<3)||te.some((n,i)=>n<=0||n>totals[i]))throw new RangeError('Informe valores válidos. A TE deve ser positiva e não superar TE + TUSD.');
 const hourly=consumption.reduce((s,n,i)=>s+n*totals[i],0);
 const conventional=consumption.reduce((s,n)=>s+n,0)*flat;
 return {hourly,conventional,equivalent:injected*te[source]/te[target],ratio:te[source]/te[target]};
}
if(typeof module==='object'&&module.exports)module.exports={calculate};
if(typeof document==='undefined')return;
const form=document.getElementById('hora-form');if(!form)return;
const rows=document.getElementById('rate-rows');
const posts=['Fora de ponta','Intermediário','Ponta'];
const ref=root.WWSolarTariff?.referenceAt(new Date()),white=ref?.white,period=ref?.period;
const defaults=posts.map((_,i)=>[ [200,50,100][i],white?white.posts[i].te+white.posts[i].tusd:'',white?white.posts[i].te:'' ]);
posts.forEach((name,i)=>{
 const row=document.createElement('tr'),head=document.createElement('th');
 head.scope='row';head.textContent=name;row.append(head);
 ['Consumo','TE mais TUSD','TE'].forEach((label,j)=>{
  const cell=document.createElement('td'),input=document.createElement('input');
  input.type='number';input.min='0';input.step='any';input.required=true;input.disabled=j!==0;
  input.id='hora-'+j+'-'+i;input.defaultValue=String(defaults[i][j]);
  input.setAttribute('aria-label',name+' '+label);cell.append(input);row.append(cell);
 });rows.append(row);
});
const get=id=>document.getElementById(id);
const flat=get('flat');flat.defaultValue=period?String(period.te+period.tusd):'';flat.value=flat.defaultValue;
get('rates-source').textContent=white&&period?'Referência ANEEL · Enel CE B1 · ato '+white.reh+' · '+white.start+' a '+white.end+' · sem tributos. Tarifa Branca usada para comparação.'
 :'Sem referência oficial vigente cadastrada. Selecione informar tarifas para continuar.';

const num=id=>get(id).value.trim()===''?NaN:Number(get(id).value);
const money=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
function render(){
 try{
  const arr=j=>posts.map((_,i)=>num('hora-'+j+'-'+i));
  const r=calculate({consumption:arr(0),totals:arr(1),te:arr(2),flat:num('flat'),injected:num('injected'),source:num('source'),target:num('target')});
  get('hora-result').textContent='Antes dos créditos — por horário: '+money(r.hourly)+' · convencional: '+money(r.conventional)+'.';
  get('credit-result').textContent='Equivalência pela TE: '+fmt(num('injected'))+' kWh injetados equivalem a '+fmt(r.equivalent)+' kWh no posto de consumo selecionado.';
 }catch(e){get('hora-result').textContent=e.message;get('credit-result').textContent='';}
}
function syncRates(){
 const custom=document.getElementById('custom-rates').checked;
 const fields=[get('flat')];
 for(let j=1;j<3;j++)for(let i=0;i<3;i++)fields.push(get('hora-'+j+'-'+i));
 for(const field of fields){field.disabled=!custom;if(!custom)field.value=field.defaultValue;}
}
get('custom-rates').addEventListener('change',syncRates);
form.addEventListener('input',render);form.addEventListener('change',render);
form.addEventListener('reset',()=>setTimeout(()=>{syncRates();render();},0));form.addEventListener('submit',e=>e.preventDefault());syncRates();render();
})(globalThis);


