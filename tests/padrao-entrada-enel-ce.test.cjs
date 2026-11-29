'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../padrao-entrada-enel-ce.js');
const a=(over={})=>P.avaliar({geracao:640,produtividade:128,fases:1,rede:'rda-220-380',caInformada:null,...over});
test('11 categorias do Anexo F, referência CC/CA e limites de capacidade',()=>{
 assert.equal(P.rows.length,11);assert.equal(a().cc,5);assert.equal(a().ca,4);assert.equal(a().categoria.categoria,'A1');
 assert.equal(a({caInformada:4.41}).categoria.categoria,'A2');assert.equal(a({caInformada:8.81}).status,'insuficiente');
 assert.equal(a({fases:3,caInformada:40}).categoria.categoria,'C5');assert.equal(a({fases:3,caInformada:66}).status,'insuficiente');
 assert.equal(a({caInformada:76}).status,'fora');
});
test('não presume rede ou fases, não dimensiona bifásico por kW e preserva lacunas da tabela',()=>{
 assert.equal(a({rede:'outra'}).categoria,null);assert.equal(a({fases:0}).categoria,null);assert.equal(a({fases:2}).status,'bifasica');assert.equal(a({fases:2}).categoria.capacidade,null);
 assert.equal(a({geracao:0}),null);assert.equal(a({caInformada:-1}),null);
 assert.equal(P.rows.find(r=>r.categoria==='C6').conexao,'3 × 35 + 54,5');assert.equal(P.rows.find(r=>r.categoria==='C7').entrada,'35 (25)');assert.equal(P.rows[0].entrada,null);
});
test('interface separada do formulário financeiro, saída não prescrita',()=>{
 const h=fs.readFileSync('economia-solar.html','utf8'),s=fs.readFileSync('padrao-entrada-enel-ce.js','utf8');
 assert.ok(h.includes('</form><details class="dash-details eco-pe"'));assert.ok(h.includes('padrao-entrada-enel-ce.js'));assert.match(s,/Dimensionar conforme NBR 5410/);
});
