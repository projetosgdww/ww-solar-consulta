# Análise técnica WW Solar (DEV)
Módulo isolado; nenhum arquivo existente do catálogo deve ser alterado nesta fase. Não importar custos reais, dados pessoais, PDFs privados ou base de irradiação com uso comercial não autorizado para este repositório público.

## Contratos
- core.mjs: funções puras; HSP mensais explícitas (kWh/m²/dia), fonte obrigatória, calendário UTC, PR em fração; geração sem ganho bifacial implícito.
- sellingPriceCents: custo em centavos, margem em pontos-base; 2500 = 25% sobre venda. Regra independente, não modifica preços do catálogo.
- performanceProjection: curva de retenção explicitamente fornecida, não inventa garantias.
- evaluateElectrical: coeficientes em fração/°C, limites por MPPT e por entrada, fatores explícitos de corrente e tensão. Ausência de parâmetros => incomplete; nunca emitir aprovação definitiva. Proteções externas por circuito independente. Não substitui projeto elétrico ou estrutural.
- Valores reais devem ser cadastrados em área privada, associados a documento e revisão.
- Produção e DEV: nenhum banco será migrado até confirmar isolamento. A role existente admin não é suficiente como autorização futura: exigir allowlist específica validada no servidor.
- Relatório externo: snapshot imutável com lista explícita de campos públicos, preço de venda apenas, token aleatório de 256 bits armazenado apenas por hash, expiração server-side em 24 h, revogação, no-store, no-referrer, noindex. Não expor custos, margens, documentos privados ou token em logs.
- Testes: node --test tests/technical-analysis-core.test.mjs. Fixtures exclusivamente sintéticas.
