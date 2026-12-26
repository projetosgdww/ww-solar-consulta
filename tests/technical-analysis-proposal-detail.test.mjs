import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareQuote,prepareProposal} from '../technical-analysis/quote-core.mjs';
const draft={title:'Kit exemplo',customerName:'Cliente Exemplo',municipality:'Canindé',state:'CE',year:2027,pr:.77,source:'Teste',monthlyHsp:Array(12).fill(5),moduleCount:10,moduleWp:620,moduleManufacturer:'A',moduleModel:'M',inverterCount:1,inverterKw:5,inverterManufacturer:'B',inverterModel:'I5',structureCount:2,structureManufacturer:'C',structureModel:'Fixação',protectionCount:0,costCents:1000000};
test('proposta completa preserva o formato anterior',()=>{
 const result=prepareProposal(draft,prepareQuote(draft));
 assert.equal(result.schemaVersion,4);assert.equal('proposalDetail' in result,false);
});
test('proposta simples preserva preço, composição e geração',()=>{
 const full=prepareProposal(draft),simple=prepareProposal({...draft,proposalDetail:'simple'});
 assert.equal(simple.proposalDetail,'simple');
 assert.deepEqual(simple.quote,full.quote);assert.deepEqual(simple.generation,full.generation);
 assert.deepEqual(simple.project,full.project);
});
test('formato desconhecido é rejeitado',()=>{
 assert.throws(()=>prepareProposal({...draft,proposalDetail:'other'}),/Formato de proposta inválido/);
});

test('cabeçalho do relatório identifica a proposta de energia solar',async()=>{
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../technical-analysis/report.html',import.meta.url),'utf8');
 assert.match(html,/PROPOSTA DE ENERGIA SOLAR/);
 assert.doesNotMatch(html,/PAINEL COMERCIAL/);
});

test('condições comerciais simples e completas informam frete e projeto incluído',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../technical-analysis/single-quote-demo.mjs',import.meta.url),'utf8');
 for(const start of ['Frete grátis. Projeto elétrico de homologação incluso. Instalação à parte. TRT paga pelo contratante.'])
  assert.equal(source.split(start).length-1,2);
 assert.doesNotMatch(source,/Instalação e projeto (?:são cotados separadamente|à parte)/);
});
