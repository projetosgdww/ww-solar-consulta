'use strict';
(function(root){
 const models=Object.freeze({
  'moura-48msl100':Object.freeze({name:'Moura 48MSL100',nominal:4.8,source:'https://www.moura.com.br/assets/pdf/produtos/estacionarias/catalogo-msl.pdf'}),
  custom:Object.freeze({name:'Modelo personalizado',nominal:null})
 });
 // Educational energy estimate. Efficiency of discharge and inverter are separate boundaries.
 function calculate({monthly,days,nominal,dod,batteryEfficiency,inverterEfficiency,agingFactor}){
  const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  if(!inRange(monthly,0.01,1000000)||!inRange(days,0.01,365)||!inRange(nominal,0.001,100000)||!inRange(dod,0.01,1)||!inRange(batteryEfficiency,0.01,1)||!inRange(inverterEfficiency,0.01,1)||!inRange(agingFactor,1,10))throw new RangeError('Informe valores positivos e eficiências de até 100%.');
  const daily=monthly/30,loadEnergy=daily*days,dcRequired=loadEnergy/inverterEfficiency;
  const usable=nominal*dod*batteryEfficiency/agingFactor,delivered=usable*inverterEfficiency;
  const count=Math.ceil(loadEnergy/delivered);
  if(!Number.isSafeInteger(count))throw new RangeError('Resultado fora do intervalo de cálculo.');
  return {daily,loadEnergy,dcRequired,usable,delivered,count,nominalBank:count*nominal,deliveredBank:count*delivered};
 }
 const api=Object.freeze({models,calculate});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarBattery=api;
})(typeof globalThis==='object'?globalThis:this);

