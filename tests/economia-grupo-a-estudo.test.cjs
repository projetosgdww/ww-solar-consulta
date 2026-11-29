'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const S=require('../economia-grupo-a-estudo.js'),C=require('../economia-grupo-a-core.js'),F=require('../economia-grupo-a-financeiro.js'),R=require('../economia-grupo-a-regulatorio.js'),T=require('../economia-grupo-a-tarifas.js');
const ref=require('../dados/economia-grupo-a-enel-ce-2026-08-26-referencia.json'),tab=require('../dados/economia-grupo-a-enel-ce-2026-08-26-scee-estudo.json');
const q={"distribuidoraCNPJ":"07047251000170","classe":"Não se aplica","subclasse":"Não se aplica","detalhe":"Não se aplica","subgrupo":"A4","modalidade":"verde","regime":"GD II","data":"2026-11-29"},v={"escopoConfirmado":true,"perfil":{"distribuidoraCNPJ":"07047251000170","classe":"Não se aplica","subclasse":"Não se aplica","detalhe":"Não se aplica","subgrupo":"A4","modalidade":"verde","regime":"GD II","data":"2026-11-29"},"enquadramento":{"potenciaCA":100,"geracao":"local","art26":"nao","mercado":"cativo","fonte":"fv-nao-despachavel","bOptante":false},"financeiro":{"ponta":{"consumo":1000,"geracao":0,"direto":0},"fora":{"consumo":12000,"geracao":16000,"direto":8000},"demandaAntes":{"unica":{"contratada":100,"medida":100}},"demandaDepois":{"unica":{"contratada":100,"medida":100}},"injecao":{"contratada":100,"medida":80},"outrosAntes":0,"outrosDepois":0,"investimento":300000}};
const p=(over={})=>S.perfil(ref,tab,{...q,...over});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('18 perfis experimentais: três combinações, três regimes e dois anos',()=>{for(const [subgrupo,modalidade] of [['A3','azul'],['A4','azul'],['A4','verde']])for(const regime of ['GD I','GD II','GD III'])for(const data of ['2026-11-29','2027-01-01']){const x=p({subgrupo,modalidade,regime,data});assert.equal(x.status,'experimental-nao-homologado');assert.equal(T.validar(x),false);near(x.energia.ponta.teEnergia/x.energia.fora.teEnergia,392.254094259/228.054705964);}});
test('descontos separados, TE negativa preservada e unidades',()=>{
 near(p().energia.ponta.custoCompensado,1134.07*.4384/1000);near(p().energia.fora.custoCompensado,0);
 near(p({data:'2027-01-01'}).energia.ponta.custoCompensado,1134.07*.548/1000);
 near(p({regime:'GD III'}).energia.ponta.custoCompensado,(1134.07*.8198+20.53*.1177)/1000);
 near(p({regime:'GD I'}).energia.ponta.custoCompensado,0);
 near(p().demanda.unica,20.82);near(p().tusdg,15.12);near(p({modalidade:'azul'}).demanda.ponta,41.65);
});
test('bloqueia perfil ausente, vencido, ambíguo ou classe especial',()=>{for(const over of [{subgrupo:'A2'},{data:'2026-08-25'},{data:'2027-04-22'},{classe:'Rural'},{data:'2026-02-30'},{subgrupo:'A3'}])assert.throws(()=>p(over));assert.throws(()=>S.perfil({...ref,linhas:[...ref.linhas,...ref.linhas]},tab,q));});
test('integração de balanço e faturamento, sem dupla cobrança de energia',()=>{const x=S.simular(v,ref,tab,C,F,R);near(x.balanco.ponta.recebidoOutroPosto,1000);near(x.balanco.fora.saldo,4000-1000*(392.254094259/228.054705964));near(x.antes,1000*1.50504+12000*.33090+2082);near(x.depois,2082+1000*1134.07*.4384/1000);near(x.economia,x.antes-x.depois);});
test('bloqueia 2027, rateio, B-optante e enquadramento divergente',()=>{for(const z of [{...v,perfil:{...q,data:'2027-01-01'}},{...v,escopoConfirmado:false},{...v,enquadramento:{...v.enquadramento,geracao:'remoto'}},{...v,perfil:{...q,regime:'GD I'}}])assert.throws(()=>S.simular(z,ref,tab,C,F,R));});
test('dimensionamento usa TE Energia em vez de TE total',()=>{const x=S.dimensionar({perfil:q,dimensionamento:{consumoPonta:1000,consumoFora:12000,produtividade:128,relacaoCCCA:1.25,moduloWp:660}},ref,tab,C);near(x.geracao,12000+1000*392.254094259/228.054705964);});

test('bandeira proporcional aplica os dias de cada cor apenas sobre os kWh faturáveis',()=>{
 const parcial={...v,perfil:{...q,data:'2026-10-15'},financeiro:{...v.financeiro,fora:{consumo:12000,geracao:6000,direto:3000}}};
 const base=S.simular(parcial,ref,tab,C,F,R);
 const resultado=S.complementar(base,{bandeira:'ciclo',inicioCiclo:'2026-09-16',tributos:null,investimento:300000});
 const b=resultado.complementos.bandeira;
 assert.equal(b.totalDias,30);
 assert.deepEqual(b.faixas,[{nome:'Amarela',dias:15,tarifa:.01885},{nome:'Verde',dias:15,tarifa:0}]);
 near(b.tarifa,.01885/2);
 near(b.antes,13000*.01885/2);
 near(b.depois,7000*.01885/2);
 near(resultado.depois,base.depois+b.depois);
});

test('bandeira proporcional conta as duas pontas do intervalo e rejeita datas inválidas',()=>{
 const umDia=S.bandeira('2026-09-30','ciclo','2026-09-30');
 assert.equal(umDia.totalDias,1);
 near(umDia.tarifa,.01885);
 const mesmaCor=S.bandeira('2026-09-01','ciclo','2026-08-31');
 assert.equal(mesmaCor.faixas.length,1);
 assert.equal(mesmaCor.totalDias,2);
 near(mesmaCor.tarifa,.01885);
 for(const inicio of ['', '2026-08-25', '2026-09-31', '2026-10-01']){
  assert.throws(()=>S.bandeira('2026-09-30','ciclo',inicio));
 }
 assert.throws(()=>S.bandeira('2027-01-01','ciclo','2026-12-20'));
});
