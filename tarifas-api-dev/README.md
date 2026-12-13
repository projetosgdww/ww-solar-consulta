# WW Tarifas API — DEV

API read-only, isolated from production. Cloudflare Worker `ww-tarifas-api-dev`; binding `TARIFF_DB` exclusively to D1 `ww-platform-tarifas-dev` (af88a697-ee9f-4af8-a7e8-fd4270a28c7f). No routes to official domains, no integration with existing applications.

Endpoints GET: /v1/health, /v1/distribuidoras, /v1/tarifas?data=2026-12-13&grupo=B1, /v1/componentes?data=2026-12-13&grupo=B1&componente=TUSD_FioB, /v1/referencia-b1?competencia=2026-12, /v1/competencia?competencia=2026-12. Optional cnpj; catalog filters modalidade, classe, subclasse, detalhe, posto, unidade, acessante, base, limite, offset. Exact CSV labels; default base Tarifa de Aplicação. No data mutation, arbitrary SQL or CORS. Numeric decimals are strings. Preserve distinct rate rows, SCEE, unit and dates; never use missing as zero. Split months report intervals, not a blended rate. ECR is informational; taxes conditional/missing. Source_row is filtered CSV position. Historical C08 only partial. This is a reference API, not a billing engine.

## Auditoria pública — 1.3.0-dev

GET / redireciona para /auditoria-fatura. Interface pública sem login, exclusivamente de pré-análise; não envia valores da conta ao servidor. O painel anterior fica preservado apenas no código/histórico, sem importação no Worker e sem rotas públicas. /painel, /painel/, /painel.css, /painel.js e /v1/acervo retornam 404. Os endpoints tarifários somente leitura permanecem disponíveis; manutenção por programação interna, sem funções de edição. Não homologado para faturamento. Nenhuma integração com produção.
