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
 const panels=Object.freeze({
  'solar-n-plus-620':Object.freeze({name:'Solar N Plus 620 Wp',watts:620}),
  'ronma-620':Object.freeze({name:'Ronma Solar 620 Wp',watts:620}),
  custom:Object.freeze({name:'Outro painel',watts:null})
 });
 // Conservative scenario: all consumption passes through the battery.
 // PV yield factor excludes battery charge/discharge and inverter losses.
 function calculateSystem({monthly,days,watts,sunHours,pvYield,chargeEfficiency,batteryEfficiency,inverterEfficiency,recoveryDays,peakKw,margin,inverterKw}){
  const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  if(!range(monthly,.01,1000000)||!range(days,.01,365)||!range(watts,1,10000)||!range(sunHours,.1,24)||!range(pvYield,.01,1)||!range(chargeEfficiency,.01,1)||!range(batteryEfficiency,.01,1)||!range(inverterEfficiency,.01,1)||!range(recoveryDays,.1,365)||!range(peakKw,.01,100000)||!range(margin,0,200)||!range(inverterKw,.01,100000))throw new RangeError('Confira as premissas de geração e potência.');
  const daily=monthly/30, recoveryLoad=daily*days/recoveryDays;
  const dcDaily=(daily+recoveryLoad)/(inverterEfficiency*batteryEfficiency*chargeEfficiency);
  const requiredKwp=dcDaily/(sunHours*pvYield), count=Math.ceil(requiredKwp*1000/watts);
  if(!Number.isSafeInteger(count))throw new RangeError('Resultado fora do intervalo de cálculo.');
  const installedKwp=count*watts/1000, minimumInverter=peakKw*(1+margin/100);
  return {daily,recoveryLoad,dcDaily,requiredKwp,count,installedKwp,minimumInverter,inverterAdequate:inverterKw>=minimumInverter};
 }
 const api=Object.freeze({models,panels,calculate,calculateSystem});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarBattery=api;
})(typeof globalThis==='object'?globalThis:this);
