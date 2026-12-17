#!/bin/sh
set -eu

repo=$(git rev-parse --show-toplevel)
branch=$(git -C "$repo" branch --show-current)
expected=feat/auditoria-catalogo-dev
if [ "$branch" != "$expected" ]; then
  echo "BLOCK: publicação só permitida na branch $expected (branch atual: ${branch:-detached})." >&2
  exit 1
fi
if ! git -C "$repo" diff --quiet || ! git -C "$repo" diff --cached --quiet; then
  echo "BLOCK: publique somente um commit limpo e revisado." >&2
  exit 1
fi

export CF_PAGES_BRANCH="$expected"
node "$repo/scripts/build-cliente-dev.mjs"
python3 "$repo/scripts/security_preflight.py" \
  --public-json "$repo/dados/fotus-candidatos-dev.json" \
  --build-dir "$repo/dist-cliente-dev" \
  --require-fotus --history "$repo" --expected-count 2672

if ! command -v wrangler >/dev/null 2>&1; then
  echo "BLOCK: Wrangler não está instalado/autenticado; nenhum deployment foi iniciado." >&2
  exit 1
fi
wrangler pages deploy "$repo/dist-cliente-dev" \
  --project-name ww-solar \
  --branch "$expected" \
  --commit-hash "$(git -C "$repo" rev-parse HEAD)"
