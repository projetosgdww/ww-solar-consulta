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
  --require-fotus --history "$repo" --expected-count 2606

if ! command -v cf >/dev/null 2>&1; then
  echo "BLOCK: CLI oficial cf não está instalado/autenticado; nenhum deployment foi iniciado." >&2
  exit 1
fi
cf pages deployments create ww-solar \
  --branch "$expected" \
  --commit-hash "$(git -C "$repo" rev-parse HEAD)" \
  --commit-message "$(git -C "$repo" log -1 --pretty=%s)" \
  --commit-dirty false \
  --pages-build-output-dir "$repo/dist-cliente-dev"
