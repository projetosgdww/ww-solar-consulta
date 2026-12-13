# WW Tarifas API — DEV

API read-only, isolated from production. Cloudflare Worker `ww-tarifas-api-dev`; binding `TARIFF_DB` exclusively to D1 `ww-platform-tarifas-dev` (af88a697-ee9f-4af8-a7e8-fd4270a28c7f). No routes to official domains, no integration with existing applications.

Endpoints GET: /v1/health, /v1/distribuidoras, /v1/tarifas?data=2026-12-13&grupo=B1, /v1/componentes?data=2026-12-13&grupo=B1&componente=TUSD_FioB, /v1/referencia-b1?competencia=2026-12, /v1/competencia?competencia=2026-12. Optional cnpj; catalog filters modalidade, classe, subclasse, detalhe, posto, unidade, acessante, base, limite, offset. Exact CSV labels; default base Tarifa de Aplicação. No data mutation, arbitrary SQL or CORS. Numeric decimals are strings. Preserve distinct rate rows, SCEE, unit and dates; never use missing as zero. Split months report intervals, not a blended rate. ECR is informational; taxes conditional/missing. Source_row is filtered CSV position. Historical C08 only partial. This is a reference API, not a billing engine.

## Painel 1.1.0-dev

GET /painel: interface responsiva, somente leitura, mesma origem da API; não há autorização para edição ou integração com produção. GET /v1/acervo: fontes, atos, importações e bandeiras históricas (limites documentados no código). Dados regulatórios públicos; sem cadastro de clientes. Testar em navegador e validar visualmente antes de aprovar.
