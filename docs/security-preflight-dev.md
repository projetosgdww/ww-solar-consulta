# Controles de publicação do catálogo DEV

O catálogo estático público permanece sem autenticação. Estes controles
validam que o snapshot exposto mantém uma allowlist exata de campos e que os
artefatos não incluem credenciais, valores comerciais privados, relações
comerciais confidenciais ou source maps com conteúdo sensível.

O verificador não contém a fórmula de preço, percentuais comerciais ou outros
parâmetros privados. Ele inspeciona apenas marcadores genéricos, schema,
credenciais, caminhos proibidos, histórico alcançável pela branch e arquivos
incluídos no build.

## Verificações locais

```sh
python3 tests/security-preflight.test.py
python3 scripts/security_preflight.py \
  --public-json dados/fotus-candidatos-dev.json \
  --expected-count 2424
```

Para validar todo o build e a história alcançável no checkout DEV:

```sh
CF_PAGES_BRANCH=feat/auditoria-catalogo-dev node scripts/build-cliente-dev.mjs
python3 scripts/security_preflight.py \
  --public-json dados/fotus-candidatos-dev.json \
  --build-dir dist-cliente-dev --require-fotus \
  --history . --expected-count 2424
```

Para ativar o hook local de pre-commit neste clone:

```sh
git config core.hooksPath .githooks
```

O CI executa os testes, build, allowlist, auditoria dos artefatos e verificação
dos objetos alcançáveis em commits da branch DEV e em pull requests destinadas
a ela. O CI não publica.

O scan histórico mantém a verificação de credenciais em todo o histórico. Para
evitar bloquear dois blobs antigos de testes contendo apenas fixtures geradas,
o detector de valores comerciais tem uma exceção limitada aos dois hashes de
blob documentados no próprio verificador; qualquer blob novo ou alterado recebe
a varredura completa.

## Deployment pontual

Use `scripts/deploy-ww-solar-dev-gated.sh` para publicação manual. O script
recusa branches diferentes, working trees sujos ou falhas no build, na
allowlist, no scan de credenciais/conteúdo e na varredura do histórico. Só
então chama o CLI oficial `cf` para criar um deployment pontual no projeto
`ww-solar`, branch preview `feat/auditoria-catalogo-dev`. O `cf` precisa estar
instalado e autenticado com permissão Pages Write; não altere a configuração de
builds automáticos do projeto. Se o CLI não estiver instalado ou autenticado,
o script encerra sem publicar.

O backend comercial privado permanece desativado. Nenhum Supabase, regra de
preço ou serviço de produção é utilizado por esses controles.
