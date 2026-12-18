// WW Solar Technical Analysis — isolated, no catalog side effects.
function finite(v,name,min=0,max=Infinity){if(typeof v!=="number"||!Number.isFinite(v)||v<min||v>max)throw new RangeError(name+" inválido");return v;}

function integer(v,name,min=0,max=Number.MAX_SAFE_INTEGER){finite(v,name,min,max);if(!Number.isSafeInteger(v))throw new RangeError(name+" deve ser inteiro");return v;}

function estimateGeneration({year,dcKwp,pr,monthlyHsp,source}){
 integer(year,"Ano",1900,2200);finite(dcKwp,"Potência kWp",0.001);finite(pr,"PR",0.01,1);
 if(!Array.isArray(monthlyHsp)||monthlyHsp.length!==12)throw new Error("Informe 12 valores mensais de HSP");
 if(typeof source!=="string"||!source.trim())throw new Error("Fonte da irradiação obrigatória");
 let cumulativeKwh=0,daysTotal=0,irradiationTotal=0;
 const months=monthlyHsp.map((hsp,i)=>{finite(hsp,"HSP",0,24);const days=new Date(Date.UTC(year,i+1,0)).getUTCDate();const kwh=dcKwp*hsp*days*pr;cumulativeKwh+=kwh;daysTotal+=days;irradiationTotal+=hsp*days;return {month:i+1,days,hsp,kwh,cumulativeKwh};});
 return {year,source,dcKwp,pr,lossFraction:1-pr,months,daysTotal,annualKwh:cumulativeKwh,averageMonthlyKwh:cumulativeKwh/12,weightedHsp:irradiationTotal/daysTotal,specificYield:cumulativeKwh/dcKwp};
}

function sellingPriceCents(costCents,marginBps){integer(costCents,"Custo em centavos",1);integer(marginBps,"Margem em pontos-base",0,9999);const denominator=BigInt(10000-marginBps);const cents=(BigInt(costCents)*10000n+denominator/2n)/denominator;if(cents>BigInt(Number.MAX_SAFE_INTEGER))throw new RangeError("Preço acima do limite");return Number(cents);}

function performanceProjection(annualKwh,retention){
 finite(annualKwh,"Geração anual",0);
 if(!Array.isArray(retention)||retention.length===0||retention.length>50)throw new Error("Curva de retenção explícita obrigatória");
 let previous=1,totalKwh=0;
 const years=retention.map((fraction,i)=>{finite(fraction,"Retenção",0,1);if(fraction>previous)throw new Error("Curva de degradação deve ser não crescente");previous=fraction;const kwh=annualKwh*fraction;totalKwh+=kwh;return {year:i+1,fraction,kwh,cumulativeKwh:totalKwh};});
 return {years,totalKwh};
}

function evaluateElectrical(input){
 const checks=[];
 const add=(id,actual,limit,operator="max")=>{const passed=operator==="min"?actual>=limit:actual<=limit;checks.push({id,actual,limit,operator,passed});};
 try{
 const {module:m,inverter:v,mppts,conditions:c,expectedModules}=input;
 integer(expectedModules,"Quantidade de módulos",1);
 for(const k of ["wp","voc","vmp","imp","isc"])finite(m[k],k,0.001);
 if(m.voc<=m.vmp||m.isc<m.imp)throw new Error("Dados elétricos do módulo inconsistentes");
 finite(m.vocTempCoefficient,"Coeficiente Voc por °C",-0.02,0);finite(m.vmpTempCoefficient,"Coeficiente Vmp por °C",-0.02,0);
 finite(c.minCellC,"Temperatura mínima de célula",-100,100);finite(c.maxCellC,"Temperatura máxima de célula",-100,150);
 if(c.minCellC>c.maxCellC)throw new Error("Temperaturas invertidas");
 finite(c.operatingCurrentFactor,"Fator de corrente operacional",1,10);finite(c.shortCircuitFactor,"Fator de curto-circuito",1,10);finite(c.voltageFactor,"Fator de tolerância de tensão",1,2);
 for(const k of ["acW","maxDcW","maxDcV","mpptMinV","mpptMaxV","startupV"])finite(v[k],k,0.001);
 if(v.mpptMinV>=v.mpptMaxV||v.mpptMaxV>v.maxDcV)throw new Error("Limites de tensão inconsistentes");
 if(!Array.isArray(v.inputs)||v.inputs.length===0||!Array.isArray(mppts)||mppts.length!==v.inputs.length)throw new Error("Informe todos os MPPTs");
 let total=0;
 const groups=mppts.map((strings,i)=>{
 const lim=v.inputs[i];integer(lim.maxStrings,"Entradas por MPPT",1);
 for(const k of ["maxImp","maxIsc","maxStringImp","maxStringIsc","maxDcW"])finite(lim[k],k,0.001);
 if(!Array.isArray(strings))throw new Error("Strings inválidas");
 const prefix="mppt"+(i+1);
 add(prefix+".entradas",strings.length,lim.maxStrings);
 if(strings.length===0)return {mppt:i+1,strings:0,modules:0};
 if(!strings.every(s=>s===strings[0]))throw new Error("Strings em paralelo devem ter comprimentos iguais nesta avaliação");
 const n=integer(strings[0],"Módulos por string",1);
 const modules=n*strings.length;total+=modules;
 const vocCold=n*m.voc*(1+m.vocTempCoefficient*(c.minCellC-25))*c.voltageFactor;
 const vmpHot=n*m.vmp*(1+m.vmpTempCoefficient*(c.maxCellC-25));
 const vmpCold=n*m.vmp*(1+m.vmpTempCoefficient*(c.minCellC-25))*c.voltageFactor;
 if(Math.min(vocCold,vmpHot,vmpCold)<=0)throw new Error("Correção de temperatura inválida");
 const imp=m.imp*c.operatingCurrentFactor,isc=m.isc*c.shortCircuitFactor;
 add(prefix+".voc",vocCold,v.maxDcV);add(prefix+".vmp_min",vmpHot,v.mpptMinV,"min");add(prefix+".vmp_max",vmpCold,v.mpptMaxV);add(prefix+".partida_conservadora",vmpHot,v.startupV,"min");
 add(prefix+".imp_string",imp,lim.maxStringImp);add(prefix+".isc_string",isc,lim.maxStringIsc);
 add(prefix+".imp_total",imp*strings.length,lim.maxImp);add(prefix+".isc_total",isc*strings.length,lim.maxIsc);add(prefix+".dc_w",modules*m.wp,lim.maxDcW);
 if(m.maxSystemV!==undefined){finite(m.maxSystemV,"Limite do módulo",1);add(prefix+".modulo_v",vocCold,m.maxSystemV);}
 if(input.externalProtection!==undefined){
 const p=input.externalProtection;for(const k of ["maxV","maxOperatingA","maxDesignIscA"])finite(p[k],k,0.001);
 add(prefix+".protecao_v",vocCold,p.maxV);add(prefix+".protecao_imp",imp,p.maxOperatingA);add(prefix+".protecao_isc",isc,p.maxDesignIscA);
 }
 return {mppt:i+1,strings:strings.length,modules,vocCold,vmpHot,vmpCold,impString:imp,iscString:isc,impTotal:imp*strings.length,iscTotal:isc*strings.length};
 });
 add("quantidade_max",total,expectedModules);add("quantidade_min",total,expectedModules,"min");add("potencia_dc",total*m.wp,v.maxDcW);
 return {status:checks.every(x=>x.passed)?"preliminary_pass":"incompatible",checks,groups,totalModules:total,dcW:total*m.wp,dcAcRatio:total*m.wp/v.acW,limitations:["Não é aprovação de engenharia","Conferir fontes, temperaturas, irradiância, orientação, proteção, cabos, conectores e normas","Proteções externas modeladas por circuito independente; topologias diferentes exigem avaliação específica"]};
 }catch(e){return {status:"incomplete",checks,reason:e.message};}
}
export {estimateGeneration,sellingPriceCents,performanceProjection,evaluateElectrical};
