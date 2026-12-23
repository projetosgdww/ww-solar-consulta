'use strict';
(function(root){
 const presets=Object.freeze({
  'deye-estudo':Object.freeze({name:'Fotus · Deye 6 kW + SE-F5-L',pv:4.34,battery:5.12,inverter:6,chargeLimit:2.56,dischargeLimit:6.144}),
  custom:Object.freeze({name:'Sistema personalizado'})
 });
 const appliances=Object.freeze({
  ac9:{name:'Ar-condicionado 9.000 BTU',watts:500},
  ac12:{name:'Ar-condicionado 12.000 BTU',watts:800},
  ac18:{name:'Ar-condicionado 18.000 BTU',watts:1200},
  fridge:{name:'Geladeira',watts:120},
  tv:{name:'TV',watts:100},
  fan:{name:'Ventilador',watts:60},
  light:{name:'Lâmpada LED',watts:12},
  custom:{name:'Outro equipamento',watts:100}
 });
 function calculate(x){
  const check=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
  const ranges={pv:[0.001,100000],battery:[0.001,100000],inverter:[0.001,100000],chargeLimit:[0.001,100000],dischargeLimit:[0.001,100000],dod:[0.01,1],dischargeEff:[0.01,1],inverterEff:[0.01,1],chargeEff:[0.01,1],aging:[1,10],startSoc:[0,1],targetSoc:[0,1],pvActual:[0,100000],localShare:[0,1],sunHours:[0,24]};
  for(const [k,[min,max]] of Object.entries(ranges))if(!check(x[k],min,max))throw Error('Confira os valores da simulação.');
  const reserve=1-x.dod;
  if(x.targetSoc<x.startSoc||x.startSoc<reserve-1e-9)throw Error('A carga inicial deve ficar acima da reserva e abaixo da meta.');
  if(!Array.isArray(x.loads)||!x.loads.length)throw Error('Adicione ao menos um equipamento.');
  let power=0,energy=0;
  for(const l of x.loads){
   if(!check(l.watts,0,1000000)||!Number.isInteger(l.qty)||!check(l.qty,1,10000)||!check(l.hours,0,24))throw Error('Confira potência, quantidade e horas dos equipamentos.');
   power+=l.watts*l.qty/1000;energy+=l.watts*l.qty*l.hours/1000;
  }
  if(power<=0||energy<=0)throw Error('Informe consumo e tempo de uso positivos.');
  const usableDc=x.battery*x.dod/x.aging;
  const usableAc=usableDc*x.dischargeEff*x.inverterEff;
  // Todos os aparelhos começam juntos e desligam ao fim do tempo informado.
  let remaining=usableAc,hours=0,previous=0;
  const ends=[...new Set(x.loads.map(l=>l.hours))].sort((a,b)=>a-b);
  for(const end of ends){
   const active=x.loads.filter(l=>l.hours>previous).reduce((sum,l)=>sum+l.watts*l.qty/1000,0);
   const interval=end-previous,needed=active*interval;
   if(active>0&&remaining<needed){hours=previous+remaining/active;break;}
   remaining-=needed;hours=end;previous=end;
  }
  const completed=energy<=usableAc+1e-10;
  const requiredBatteries=Math.ceil((energy*x.aging)/(x.battery*x.dod*x.dischargeEff*x.inverterEff)-1e-10);
  const availablePower=Math.min(x.inverter,x.dischargeLimit*x.inverterEff);
  const local=x.pvActual*x.localShare,surplus=Math.max(0,x.pvActual-local);
  const chargeInput=Math.min(surplus,x.chargeLimit);
  const needed=x.battery*(x.targetSoc-x.startSoc);
  const chargeHours=needed===0?0:chargeInput>0?needed/(chargeInput*x.chargeEff):Infinity;
  const activeHours=Math.min(x.sunHours,chargeHours);
  const stored=activeHours*chargeInput*x.chargeEff;
  const exportEnergy=Math.max(0,surplus*x.sunHours-activeHours*chargeInput);
  return {power,energy,usableAc,hours,completed,requiredBatteries,availablePower,powerOk:power<=availablePower,energyOk:energy<=usableAc,
   local,surplus,chargeInput,needed,chargeHours,stored,exportEnergy,targetReached:stored>=needed-1e-9};
 }
 const systemKeys=['pv','battery','inverter','chargeLimit','dischargeLimit'];
 function kitPreset(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const result={};
  for(const key of systemKeys){const n=value[key];if(!Number.isFinite(n)||n<0.001||n>100000)return null;result[key]=n;}
  return result;
 }
 function kitLink(value){
  const p=kitPreset(value);if(!p)return null;
  return './simulador-hibrido?'+new URLSearchParams(p).toString();
 }
 function cardKitLink(payload){
  if(!payload||typeof payload!=='object')return null;
  const configured=kitLink(payload.hibrido);
  if(configured)return configured;
  if(typeof payload.inversor==='string'&&/h[ií]brid[oa]/i.test(payload.inversor))
   return './simulador-hibrido?manual=1';
  return null;
 }
 const api=Object.freeze({presets,appliances,calculate,kitPreset,kitLink,cardKitLink});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarHybrid=api;
})(typeof globalThis==='object'?globalThis:this);
