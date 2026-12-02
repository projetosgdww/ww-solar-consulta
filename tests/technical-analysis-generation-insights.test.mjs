import test from 'node:test';import assert from 'node:assert/strict';
import {estimateGeneration} from '../technical-analysis/core.mjs';
import {buildGenerationInsights,LONG_TERM_ASSUMPTIONS} from '../technical-analysis/generation-insights.mjs';
const generation=estimateGeneration({year:2027,dcKwp:2.4,pr:.77,monthlyHsp:[5,5.2,5.1,4.8,4.9,5,5.3,5.9,6.1,6,5.8,5.2],source:'Série sintética de homologação'});
test('cumulative year table reaches baseline annual generation in December',()=>{
 const v=buildGenerationInsights(generation);
 assert.equal(v.months.length,12);
 assert.ok(Math.abs(v.months[11].cumulativeKwh-v.annualKwh)<.001);
 assert.ok(v.months.every((m,i)=>i===0||m.cumulativeKwh>=v.months[i-1].cumulativeKwh));
 assert.ok(Math.abs(v.months.reduce((n,m)=>n+m.percentageOfYear,0)-100)<1e-7);
});
test('30 year graph is yearly generation, with separate cumulative sum',()=>{
 const v=buildGenerationInsights(generation);
 assert.equal(v.projection.length,30);
 assert.equal(v.firstYear.fraction,.99);
 assert.equal(v.lastYear.fraction,.874);
 assert.ok(v.firstYear.kwh>v.lastYear.kwh);
 assert.ok(v.projection[29].cumulativeKwh>v.projection[29].kwh);
 assert.ok(Math.abs(v.total30Kwh-v.annualKwh*27.96)<.001);
 assert.equal(LONG_TERM_ASSUMPTIONS.annualPointReduction,.004);
});
test('inconsistent month-to-year totals are rejected rather than displayed',()=>{
 const wrong=structuredClone(generation);wrong.months[2].cumulativeKwh+=100;
 assert.throws(()=>buildGenerationInsights(wrong),/inconsistente/);
 const other=structuredClone(generation);other.annualKwh+=10;
 assert.throws(()=>buildGenerationInsights(other),/não confere/);
});
