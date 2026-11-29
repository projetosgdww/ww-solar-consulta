'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),R=require('../economia-grupo-a-regulatorio.js');
const b={subgrupo:'A4',modalidade:'verde',potenciaCA:100,ano:2026,geracao:'local',art26:'nao',mercado:'cativo',fonte:'fv-nao-despachavel',bOptante:false};
const a=(x={})=>R.analisar({...b,...x});
test('limites CA exatos: 75, 500, 1000, 3000, 5000',()=>{
 assert.equal(a({potenciaCA:75}).classificacao,'micro');assert.equal(a({potenciaCA:75.01}).classificacao,'mini');
 assert.equal(a({potenciaCA:500}).garantiaPercentual,0);assert.equal(a({potenciaCA:500.01}).garantiaPercentual,2.5);
 assert.equal(a({potenciaCA:999.99}).garantiaPercentual,2.5);assert.equal(a({potenciaCA:1000}).garantiaPercentual,5);
 assert.equal(a({potenciaCA:3000}).classificacao,'mini');assert.equal(a({potenciaCA:3000.01}).classificacao,'fora-do-escopo');
 assert.equal(a({potenciaCA:5000,art26:'confirmado'}).classificacao,'mini');
 assert.equal(a({potenciaCA:5000.01,art26:'confirmado'}).classificacao,'fora-do-escopo');
 assert.equal(a({potenciaCA:4000,art26:'pendente'}).classificacao,'excepcao-a-verificar');
 assert.equal(a({potenciaCA:4000,fonte:'fv-despachavel-confirmada'}).classificacao,'fora-do-escopo');
});
test('GD III não é determinado só por potência',()=>{
 assert.equal(a({potenciaCA:1000}).regime,'GD II');
 assert.equal(a({potenciaCA:500,geracao:'remoto'}).regime,'GD II');
 assert.equal(a({potenciaCA:501,geracao:'remoto'}).regime,'GD III');
 assert.equal(a({potenciaCA:501,geracao:'remoto',art26:'confirmado'}).regime,'GD I');
 assert.equal(a({potenciaCA:501,geracao:'compartilhada',maiorParticipacao:24.99}).regime,'GD II');
 assert.equal(a({potenciaCA:501,geracao:'compartilhada',maiorParticipacao:25}).regime,'GD III');
 assert.equal(a({potenciaCA:501,geracao:'compartilhada'}).regime,null);
});
test('modalidades por subgrupo e impedimentos de escopo',()=>{
 assert.deepEqual(R.modalidades('A1'),['azul']);assert.deepEqual(R.modalidades('AS'),['azul','verde']);
 assert.throws(()=>a({subgrupo:'A3'}),RangeError);
 assert.equal(a({subgrupo:'A3',modalidade:'azul'}).aptoEstudoFinanceiro,false);
 assert.equal(a({mercado:'livre'}).aptoEstudoFinanceiro,false);
 assert.equal(a({ano:2029}).regime,null);
 assert.equal(a({ano:2027}).fioB,75);
});
test('B-Optante exige três critérios, sem habilitar faturamento',()=>{
 const opt={bOptante:true,transformadoresKVA:112.5,geracaoNaUC:true,enviaOuRecebe:false};
 assert.equal(a(opt).optanteElegivel,true);assert.equal(a(opt).aptoEstudoFinanceiro,false);
 assert.equal(a({...opt,transformadoresKVA:112.51}).optanteElegivel,false);
 assert.equal(a({...opt,enviaOuRecebe:true}).optanteElegivel,false);
});
test('dispensas da garantia não se estendem a toda geração compartilhada',()=>{
 const c={potenciaCA:1000,geracao:'compartilhada',maiorParticipacao:25};
 assert.equal(a(c).garantiaPercentual,5);
 assert.equal(a({...c,formaCompartilhada:'consorcio-cooperativa'}).garantiaPercentual,0);
 assert.equal(a({potenciaCA:1000,geracao:'emuc'}).garantiaPercentual,0);
});
