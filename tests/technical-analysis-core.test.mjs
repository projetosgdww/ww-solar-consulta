import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateGeneration,sellingPriceCents,performanceProjection,evaluateElectrical} from '../technical-analysis/core.mjs';
function runChecks(){
 const tests=[];
 const assert=(name,condition)=>{if(!condition)throw new Error(name);tests.push(name)};
 const approx=(a,b)=>Math.abs(a-b)<1e-7;
 const common={dcKwp:10,pr:.77,monthlyHsp:Array(12).fill(5),source:"synthetic test"};
 const normal=estimateGeneration({...common,year:2027}),leap=estimateGeneration({...common,year:2028});
 assert("365 days",normal.daysTotal===365&&normal.months[1].days===28);assert("366 days",leap.daysTotal===366&&leap.months[1].days===29);
 assert("energy totals",approx(normal.annualKwh,10*5*365*.77)&&approx(leap.annualKwh-normal.annualKwh,38.5));
 assert("monthly seasonality",estimateGeneration({...common,year:2027,monthlyHsp:[3,...Array(11).fill(6)]}).months[0].kwh<normal.months[0].kwh);
 assert("exact centavos",sellingPriceCents(100000,2500)===133333&&sellingPriceCents(100001,2500)===133335);
 assert("degradation",approx(performanceProjection(100,[.99,.98]).totalKwh,197));
 let rejected=false;try{estimateGeneration({...common,year:2027,monthlyHsp:[5]});}catch{rejected=true}assert("missing months rejected",rejected);
 const input={module:{wp:500,voc:50,vmp:40,imp:12.5,isc:13,vocTempCoefficient:-.0025,vmpTempCoefficient:-.003,maxSystemV:1500},inverter:{acW:10000,maxDcW:15000,maxDcV:1000,mpptMinV:200,mpptMaxV:900,startupV:250,inputs:[{maxStrings:2,maxImp:30,maxIsc:40,maxStringImp:15,maxStringIsc:20,maxDcW:15000}]},mppts:[[10,10]],conditions:{minCellC:5,maxCellC:70,operatingCurrentFactor:1.1,shortCircuitFactor:1.25,voltageFactor:1.02},expectedModules:20};
 assert("electrical preliminary",evaluateElectrical(input).status==="preliminary_pass");
 assert("parallel overcurrent",evaluateElectrical({...input,conditions:{...input.conditions,operatingCurrentFactor:1.5}}).status==="incompatible");
 assert("cold voltage",evaluateElectrical({...input,mppts:[[20]],expectedModules:20}).status==="incompatible");
 assert("missing coefficient",evaluateElectrical({...input,module:{...input.module,vmpTempCoefficient:undefined}}).status==="incomplete");
 assert("unequal parallel",evaluateElectrical({...input,mppts:[[10,9]]}).status==="incomplete");
 assert("wrong count",evaluateElectrical({...input,expectedModules:21}).status==="incompatible");
 assert("external voltage limit",evaluateElectrical({...input,externalProtection:{maxV:500,maxOperatingA:20,maxDesignIscA:20}}).status==="incompatible");
 return tests;
}
test('technical calculation cases',()=>assert.equal(runChecks().length,14));
