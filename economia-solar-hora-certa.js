'use strict';
(function(root){
const posts=['fora','intermediario','ponta'];
// Comparative energy-only study. Allocation order is an explicit modeling assumption.
function calculate({consumo,geracao,sim,gd,year=2027,gridShares,exportShares,rates,flat}){
 const finite=n=>Number.isFinite(n)&&n>=0&&n<=1e9;
 const shares=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=100)&&Math.abs(a.reduce((s,n)=>s+n,0)-100)<1e-7;
 const validRate=r=>r&&[r.te,r.tusd,r.fioB].every(n=>Number.isFinite(n)&&n>=0&&n<=10)&&r.te>0&&r.fioB<=r.tusd;
 const transition={2023:.15,2024:.30,2025:.45,2026:.60,2027:.75,2028:.90};
 if(!Object.hasOwn(transition,year)||![consumo,geracao].every(finite)||!Number.isFinite(sim)||sim<0||sim>100||![1,2].includes(gd)||!shares(gridShares)||!shares(exportShares)||!Array.isArray(rates)||rates.length!==3||!rates.every(validRate)||!validRate(flat))throw new RangeError('Confira tarifas e distribuições de 100%.');
 const self=Math.min(consumo,geracao*sim/100),grid=consumo-self,injected=geracao-self;
 const demand=gridShares.map(n=>grid*n/100),credits=exportShares.map(n=>injected*n/100);
 const remaining=[...credits],used=[0,0,0],transfers=[];
 // First offset the same period, then use other periods by TE equivalence.
 for(let i=0;i<3;i++){const n=Math.min(demand[i],remaining[i]);used[i]+=n;remaining[i]-=n;}
 for(const target of [0,1,2])for(const source of [0,1,2]){
  if(source===target)continue;
  const ratio=rates[source].te/rates[target].te;
  const n=Math.min(Math.max(0,demand[target]-used[target]),remaining[source]*ratio);
  if(n>0){used[target]+=n;remaining[source]=Math.max(0,remaining[source]-n/ratio);transfers.push({source,target,kwh:n});}
 }
 const incidence=gd===2?transition[year]:0;
 const before=gridShares.reduce((s,p,i)=>s+consumo*p/100*(rates[i].te+rates[i].tusd),0);
 const gross=demand.reduce((s,n,i)=>s+n*(rates[i].te+rates[i].tusd),0);
 const wire=used.reduce((s,n,i)=>s+n*rates[i].fioB*incidence,0);
 const credit=used.reduce((s,n,i)=>s+n*(rates[i].te+rates[i].tusd),0);
 const after=Math.max(0,gross-credit+wire);
 const flatBefore=consumo*(flat.te+flat.tusd);
 const flatUsed=Math.min(grid,injected);
 const flatAfter=(grid-flatUsed)*(flat.te+flat.tusd)+flatUsed*flat.fioB*incidence;
 return {before,after,saving:before-after,flatBefore,flatAfter,flatSaving:flatBefore-flatAfter,difference:after-flatAfter,self,grid,injected,demand,used,remaining,wire,transfers};
}
const api=Object.freeze({posts,calculate});
if(typeof module==='object'&&module.exports)module.exports=api;else root.WWSolarHoraCerta=api;
})(typeof globalThis==='object'?globalThis:this);
