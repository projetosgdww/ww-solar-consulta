// Projeto elétrico de homologação WW Solar. Faixas pela potência CA total dos inversores.
export function projectPricingForPayload(p){
 if(!p||typeof p.inversor!=='string')return null;
 const clean=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const description=clean(p.inversor);
 const rated=description.match(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)\s*K\s*W\b/)||
  (/\b(?:DEYE|SAJ|GOODWE)\b/.test(description)?description.match(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)K(?=-|\s|$)/):null);
 if(!rated)return null;
 const unit=Number(rated[1].replace(',','.'));
 const brand=description.split('|')[0].trim();
 const lines=(Array.isArray(p.componentesIncluidos)?p.componentesIncluidos:[]).filter(s=>typeof s==='string');
 const matches=lines.map(s=>clean(s).match(/^(\d+)\s*(?:[×X]\s*)?(.+)$/)).filter(Boolean)
  .filter(m=>/^(?:MICRO\s*INVERSOR|INVERSOR)\b/.test(m[2])||
   (brand.length>=3&&description.includes('|')&&m[2].startsWith(brand+' |')));
 const stated=Number.isSafeInteger(p.quantidadeInversores)&&p.quantidadeInversores>0?p.quantidadeInversores:null;
 if(matches.length>1)return null;
 const listed=matches.length===1?Number(matches[0][1]):null;
 if(stated&&listed&&stated!==listed)return null;
 const count=stated||listed;
 if(!Number.isSafeInteger(count)||count<1||!Number.isFinite(unit)||unit<=0)return null;
 // Watts inteiros evitam erros nas fronteiras das faixas.
 const unitW=Math.round(unit*1000),totalW=unitW*count;
 if(Math.abs(unitW-unit*1000)>0.001||!Number.isSafeInteger(totalW)||totalW<=0||totalW>60000)return null;
 const tier=totalW<=3000?[3,'PRJ-B-003',30000]:
  totalW<10000?[10,'PRJ-B-010',40000]:
  totalW<20000?[20,'PRJ-B-020',50000]:
  totalW<30000?[30,'PRJ-B-030',60000]:
  totalW<40000?[40,'PRJ-B-040',70000]:
  totalW<50000?[50,'PRJ-B-050',80000]:[60,'PRJ-B-060',90000];
 return {acKw:totalW/1000,quantity:count,tierId:tier[1],priceCents:tier[2]};
}
export function isExcludedKit(value){return (typeof value==='string'?value:value?.id)==='WW-FOTUS-60-70-SOLO-40';}
export function includedProjectPrice(row){
 if(isExcludedKit(row))return {...row,price:null,projectPricingApplied:true,projectPricing:null};
 if(row?.kind==='piece'&&/^PRJ-B-\d{3}$/.test(String(row.id))){
   const title=String(row.title||'').replace(/projeto elétrico(?: fotovoltaico)?(?: de homologação)?/i,'Projeto elétrico de homologação');
   return {...row,title};
  }
  if(row?.kind!=='kit')return row;
 if(row.projectPricingApplied===true)return row;
 const project=projectPricingForPayload(row.payload);
 const base=Math.round(Number(row.price)*100);
 if(!project||!Number.isSafeInteger(base)||base<=0)return {...row,price:null,projectPricingApplied:true,projectPricing:null};
 return {...row,price:(base+project.priceCents)/100,projectPricingApplied:true,projectPricing:project};
}
