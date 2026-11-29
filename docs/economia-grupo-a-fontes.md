# Economia Solar — Grupo A (A4, Enel Ceará)
Estado em 29/11/2026: experimental; não publicar em produção. Escopo inicial: consumidor cativo A4 ordinário, modalidades Verde e Azul; não abrange consumidores livres, rural sazonal, benefícios específicos, usina exclusivamente injetora, créditos anteriores, rateio ou tributação.

## Fontes a conferir
- Lei 14.300/2022, arts. 12, 18, 26 e 27: https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2022/lei/l14300.htm
- REN 1.000/2021, arts. 148, 149, 294, 301, 655-G e 655-J, com alterações posteriores: https://www.gov.br/aneel/pt-br/assuntos/geracao/geracao-distribuida
- Modalidades: https://www.gov.br/aneel/pt-br/assuntos/tarifas/entenda-a-tarifa/modalidades-tarifarias
- Enel Ceará, estrutura da fatura: https://www.enel.com.br/pt-ceara/Corporativo_e_Governo/geracao-distribuida/estrutura-da-fatura-de-energia.html
- Base de tarifas de aplicação: https://dadosabertos.aneel.gov.br/pt_BR/dataset/tarifas-distribuidoras-energia-eletrica/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4
- CSV: https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv
- Componentes tarifárias: https://dadosabertos.aneel.gov.br/dataset/componentes-tarifarias

## Dados pendentes
Extrair as linhas da Enel CE, A4, base de aplicação, vigentes na competência escolhida; verificar Despacho 3.324/2026 (vigência iniciada em 26/08/2026) e REH 3.574/2026. Conferir Tabela 1 e Tabela 4 do ato efetivamente vigente. Distinguir tarifa de consumo, SCEE, descontos de compensação, TUSDg e componentes tarifários. R$/MWh dividido por 1000 resulta em R$/kWh; R$/kW não sofre essa conversão. Não misturar base econômica com aplicação. Não assumir que custo de energia compensada é idêntico em cada posto ou regime. Validar método e alíquotas com faturas anonimizadas. As tentativas de consulta filtrada do CSV não forneceram registros nesta etapa: nenhum valor oficial foi importado.

## Implementação experimental
economia-grupo-a-core.js: dimensionamento e balanço por posto, sem saldos anteriores.
economia-grupo-a-financeiro.js: valores de entrada explicitamente manuais, sem tributos; demanda de consumo antes/depois, parcela regular e ultrapassagem de injeção, energia residual e custo líquido da energia compensada por posto. Não deduz automaticamente o regime GD, contratação ou custo de compensação. O usuário deverá informar a demanda medida estimada depois da instalação independentemente dos valores antes; geração não implica redução de demanda. As regras de faturamento devem ser conferidas no texto consolidado aplicável e com faturas, inclusive casos de demanda de injeção, tolerâncias e exceções. Nenhum ECR foi reaproveitado do Grupo B.

Executar: node --test tests/economia-grupo-a-core.test.cjs tests/economia-grupo-a-financeiro.test.cjs
Os testes sintéticos não substituem a validação regulatória e comercial. Não incorporar na publicação pública até homologação.
