'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('../economia-grupo-a-tarifas.js');
// Todos os valores e atos são sintéticos, exclusivamente para teste.
const fonte={ato:'ATO FICTICIO',url:'https://example.invalid/ato',tabela:'teste'};
const p={distribuidoraCNPJ:'07047251000170',subgrupo:'A4',modalidade:'verde',classe:'industrial',subclasse:'NA',detalhe:'NA',regime:'GD II',competenciaAno:2026,base:'aplicacao',tributos:'sem-tributos',status:'validado',inicio:'2026-08-26',fim:'2027-04-21',fontes:{consumo:fonte,compensacao:fonte,injecao:fonte},energia:{ponta:{te:.4,tusd:1,custoCompensado:.2},fora:{te:.2,tusd:.15,custoCompensado:.1}},demanda:{unica:20},tusdg:15,unidadeEnergia:'R$/kWh',unidadeDemanda:'R$/kW'};
const q={...p,data:'2026-11-29'};
test('seleciona perfil exato por ano, regime e vigência',()=>{
 assert.equal(T.selecionar([p],q).ok,true);assert.equal(T.selecionar([p],{...q,data:'2026-08-25'}).motivo,'perfil-ausente');
 assert.equal(T.selecionar([p],{...q,regime:'GD III'}).motivo,'perfil-ausente');
 assert.equal(T.selecionar([p],{...q,competenciaAno:2027,data:'2027-01-01'}).motivo,'perfil-ausente');
});
test('não seleciona perfil em duplicidade ou sem validação',()=>{
 assert.equal(T.selecionar([p,p],q).motivo,'perfis-ambiguos');
 assert.equal(T.selecionar([{...p,status:'rascunho'}],q).motivo,'perfil-nao-validado');
 assert.equal(T.selecionar([],q).motivo,'perfil-ausente');
});
test('rejeita base econômica, unidade errada, ausência de compensação ou fonte',()=>{
 for(const x of [{base:'economica'},{unidadeEnergia:'R$/MWh'},{fontes:{consumo:fonte}},{energia:{...p.energia,fora:{te:.2,tusd:.15}}},{tusdg:null}])assert.equal(T.validar({...p,...x}),false);
});
test('azul requer demanda por posto, não usa verde automaticamente',()=>{
 assert.equal(T.validar({...p,modalidade:'azul'}),false);
 assert.equal(T.validar({...p,modalidade:'azul',demanda:{ponta:40,fora:20}}),true);
 assert.equal(T.validar({...p,subgrupo:'A2'}),false);
});
