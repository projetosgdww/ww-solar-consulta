import {performanceProjection} from './core.mjs';
// A transparent, illustrative 30-year scenario, NOT a manufacturer warranty curve.
// First year retains 99%; each later year loses 0.4 percentage points of the baseline.
export const LONG_TERM_ASSUMPTIONS=Object.freeze({firstYearRetention:0.99,annualPointReduction:0.004,years:30});
export function buildGenerationInsights(g){
 if(!g||!Array.isArray(g.months)||g.months.length!==12||!Number.isFinite(g.annualKwh)||g.annualKwh<0)throw Error('Geração anual inválida');
 let total=0;
 const months=g.months.map((m,i)=>{
  if(m.month!==i+1||!Number.isFinite(m.kwh)||m.kwh<0||!Number.isFinite(m.cumulativeKwh))throw Error('Mês da geração inválido');
  total+=m.kwh;if(Math.abs(total-m.cumulativeKwh)>.03)throw Error('Acumulado mensal inconsistente');
  return {month:i+1,kwh:m.kwh,cumulativeKwh:total,percentageOfYear:g.annualKwh?m.kwh/g.annualKwh*100:0};
 });
 if(Math.abs(total-g.annualKwh)>.03)throw Error('Geração anual não confere com os meses');
 const a=LONG_TERM_ASSUMPTIONS;
 const retention=Array.from({length:a.years},(_,i)=>Number((a.firstYearRetention-a.annualPointReduction*i).toFixed(4)));
 const projection=performanceProjection(g.annualKwh,retention);
 const peak=months.reduce((best,m)=>m.kwh>best.kwh?m:best,months[0]);
 const last=projection.years[projection.years.length-1];
 return {months,annualKwh:total,peakMonth:peak,projection:projection.years,total30Kwh:projection.totalKwh,firstYear:projection.years[0],lastYear:last,assumptions:a,source:g.source};
}
