(function(root){
  'use strict';
  function calculate(input){
    const {modulesOriginal,modulesFinal,powerOriginal,powerFinal,energy,tariff,year}=input;
    const values=[modulesOriginal,modulesFinal,powerOriginal,powerFinal,energy,tariff];
    if(values.some(v=>!Number.isFinite(v))||modulesOriginal<=0||modulesFinal<modulesOriginal||
      powerOriginal<=0||powerFinal<powerOriginal||energy<0||tariff<0||![2026,2027,2028].includes(year)){
      throw new RangeError('Informe valores válidos. As potências finais devem ser iguais ou superiores às originais.');
    }
    const installedRatio=powerOriginal/powerFinal;
    const moduleRatio=modulesOriginal/modulesFinal;
    const gd1=Math.min(installedRatio,moduleRatio);
    const gd2=1-gd1;
    const rate={2026:0.60,2027:0.75,2028:0.90}[year];
    return {installedRatio,moduleRatio,gd1,gd2,kwh1:energy*gd1,kwh2:energy*gd2,rate,charge:energy*gd2*tariff*rate};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={calculate};
  if(typeof document==='undefined')return;
  const form=document.getElementById('gd-form');
  if(!form)return;
  const el=id=>document.getElementById(id);
  const number=id=>el(id).value.trim()===''?NaN:Number(el(id).value);
  const fmt=(n,d=2)=>n.toLocaleString('pt-BR',{maximumFractionDigits:d});
  const pct=n=>fmt(n*100)+'%';
  const currency=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  function render(){
    try{
      if(!form.checkValidity())throw new RangeError('Preencha todos os campos com valores válidos.');
      const r=calculate({modulesOriginal:number('mod-original'),modulesFinal:number('mod-final'),
        powerOriginal:number('pot-original'),powerFinal:number('pot-final'),energy:number('energia'),
        tariff:number('fio-b'),year:number('ano')});
      el('calc-error').hidden=true;el('resultado').hidden=false;
      el('bar-gdi').style.width=pct(r.gd1).replace(',','.');
      el('bar-gdii').style.width=pct(r.gd2).replace(',','.');
      el('res-gdi').textContent=pct(r.gd1);el('res-gdii').textContent=pct(r.gd2);
      el('res-kwh-i').textContent=fmt(r.kwh1)+' kWh compensados';
      el('res-kwh-ii').textContent=fmt(r.kwh2)+' kWh compensados';
      el('res-ratios').textContent='Razão das potências instaladas '+pct(r.installedRatio)+' · Razão dos módulos '+pct(r.moduleRatio)+'. Aplicada a menor.';
      el('res-charge').textContent='Fio B estimado na parcela GD II: '+currency(r.charge)+' ('+pct(r.rate)+' da tarifa integral).';
    }catch(error){
      el('resultado').hidden=true;el('calc-error').hidden=false;el('calc-error').textContent=error.message;
    }
  }
  const reference=root.WWSolarTariff?.referenceAt(new Date()).period;
  function syncTariff(){
    const field=el('fio-b'),custom=el('custom-fio-b').checked;
    field.disabled=!custom;
    if(!custom)field.value=reference&&Number.isFinite(reference.fioB)?String(reference.fioB):'';
    el('fio-source').textContent=custom?'Tarifa informada pelo usuário.':reference&&Number.isFinite(reference.fioB)
      ?'ANEEL · ato '+reference.reh+' · '+reference.start+' a '+reference.end+' · sem tributos. O ano de cálculo define o percentual legal, sem prever reajustes.'
      :'Sem referência oficial vigente cadastrada. Informe a tarifa da conta para simular.';
  }
  el('custom-fio-b').addEventListener('change',syncTariff);
  form.addEventListener('input',render);
  form.addEventListener('change',render);
  form.addEventListener('reset',()=>setTimeout(()=>{syncTariff();render();},0));
  form.addEventListener('submit',event=>{event.preventDefault();render();});
  syncTariff();render();
})(typeof globalThis!=='undefined'?globalThis:this);


