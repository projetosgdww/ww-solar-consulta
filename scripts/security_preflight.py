#!/usr/bin/env python3
"""Public-data and artifact gate for the WW Solar DEV catalog.

This guard checks structural allowlists, credentials, private data markers,
public build artifacts, staged files, and all blobs reachable from HEAD.
It deliberately does not encode any price-setting formula or rate.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT_FIELDS = {"version", "status", "count", "exclusions", "items"}
ITEM_FIELDS = {"id", "kind", "title", "price", "active", "approved", "payload"}
PAYLOAD_FIELDS = {
    "potenciaKwp", "geracaoMensalKwh", "faixaGeracaoKwh", "placas",
    "moduloWp", "moduloFabricante", "inversor", "tipoRede", "fixacao",
    "componentesIncluidos", "statusHomologacao", "statusComercial",
}
EXCLUSION_FIELDS = {"status", "price", "components", "duplicate"}

PRIVATE_KEYS = re.compile(
    r"(?i)(?:supplier[_-]?cost|purchase[_-]?cost|acquisition[_-]?cost|"
    r"custo[_-]?(?:de[_-]?)?aquisi[cç][aã]o|custo[_-]?unit[aá]rio|"
    r"pre[cç]o[_-]?de[_-]?custo|internal[_-]?(?:margin|profit)|"
    r"margem[_-]?interna|lucro[_-]?interno|unit[_-]?cost|cost[_-]?price)"
)
PRIVATE_VALUE = re.compile(
    r"(?i)(?:supplier[_-]?cost|purchase[_-]?cost|acquisition[_-]?cost|"
    r"custo(?:[_-]?de)?[_-]?aquisi[cç][aã]o|custo[_-]?unit[aá]rio|"
    r"pre[cç]o[_-]?de[_-]?custo|internal[_-]?(?:margin|profit)|"
    r"margem[_-]?interna|unit[_-]?cost|cost[_-]?price)"
    r"['\"]?\s*[:=]\s*['\"]?-?\d[\d.,]*"
)
# Detect mentions that join private acquisition data to public selling terms,
# without embedding a particular price formula, percentage, or coefficient.
PRIVATE_RELATION = re.compile(
    r"(?i)(?:supplier|purchase|acquisition)\s+cost.{0,80}(?:selling|sale)\s+price|"
    r"(?:selling|sale)\s+price.{0,80}(?:supplier|purchase|acquisition)\s+cost|"
    r"custo.{0,40}aquisi[cç][aã]o.{0,80}(?:pre[cç]o|valor)\s+de\s+venda"
)
SECRETS = (
    ("token GitHub", re.compile(r"\bgh[pousr]_[A-Za-z0-9]{30,}\b")),
    ("chave secreta Supabase", re.compile(r"\bsb_secret_[A-Za-z0-9_-]{20,}\b")),
    ("chave de acesso AWS", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("bloco de chave privada", re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")),
    ("credencial service role", re.compile(r"(?i)service_role\s*[:=]\s*['\"][^'\"]{16,}")),
)
SENSITIVE_PATH = re.compile(
    r"(?i)(?:^|/)(?:private|commercial|supplier|vendor|backup|secrets?)(?:/|$)|"
    r"fotus[-_ ](?:original|consolidado)|ww_validar\.py|build-fotus-public"
)
SCAN_SUFFIXES = {".js", ".mjs", ".cjs", ".ts", ".tsx", ".html", ".json", ".map", ".py", ".sql", ".md", ".csv", ".txt"}
PUBLIC_FOTUS_PATH = "dados/fotus-candidatos-dev.json"
# Two already-published test blobs contain generated fixture values, not source
# catalog data. Only their private-value heuristic is waived; credential and
# path scans still run. Any edited/reintroduced blob gets the strict scan.
SAFE_SYNTHETIC_FIXTURE_BLOBS = {
    "073058354636b1208584f1ea8db9bfbb686724ee",
    "9e04a37fc67c721129e01ef6d49a4a1929df0fb0",
}


def fail(message: str) -> None:
    print(f"BLOCK: {message}", file=sys.stderr)
    raise SystemExit(1)


def private_json_key(value: object) -> bool:
    if isinstance(value, dict):
        return any(PRIVATE_KEYS.search(str(key)) or private_json_key(item) for key, item in value.items())
    if isinstance(value, list):
        return any(private_json_key(item) for item in value)
    return False


def validate_catalog_data(data: object, label: str, expected_count: int = 1219) -> dict:
    if not isinstance(data, dict) or set(data) != ROOT_FIELDS:
        fail(f"schema do envelope público fora da allowlist: {label}")
    if not isinstance(data["items"], list) or len(data["items"]) != expected_count:
        fail(f"quantidade de registros públicos inválida: {label}")
    if isinstance(data["count"], bool) or data["count"] != expected_count:
        fail(f"contador do envelope não corresponde à lista: {label}")
    if not isinstance(data["version"], str) or not isinstance(data["status"], str):
        fail(f"version/status inválido: {label}")
    exclusions = data["exclusions"]
    if not isinstance(exclusions, dict) or set(exclusions) != EXCLUSION_FIELDS:
        fail(f"campos de exclusão fora da allowlist: {label}")
    if any(isinstance(value, bool) or not isinstance(value, int) for value in exclusions.values()):
        fail(f"contagens de exclusão inválidas: {label}")
    for index, item in enumerate(data["items"]):
        if not isinstance(item, dict) or set(item) != ITEM_FIELDS:
            fail(f"campos do registro fora da allowlist: {label} item={index}")
        payload = item["payload"]
        if not isinstance(payload, dict) or set(payload) != PAYLOAD_FIELDS:
            fail(f"campos técnicos fora da allowlist: {label} item={index}")
        if payload["statusComercial"] != "APROVADO_PARA_COTACAO":
            fail(f"status comercial inválido: {label} item={index}")
        components = payload["componentesIncluidos"]
        if not isinstance(components, list) or any(not isinstance(value, str) for value in components):
            fail(f"composição inválida: {label} item={index}")
        if isinstance(item["price"], bool) or not isinstance(item["price"], (int, float)):
            fail(f"preço público inválido: {label} item={index}")
    serialized = json.dumps(data, ensure_ascii=False)
    if PRIVATE_KEYS.search(serialized) or PRIVATE_VALUE.search(serialized) or PRIVATE_RELATION.search(serialized):
        fail(f"dados privados encontrados no catálogo público: {label}")
    return data


def scan_text(text: str, check_private_values: bool = True) -> list[str]:
    findings = [label for label, pattern in SECRETS if pattern.search(text)]
    if check_private_values and PRIVATE_VALUE.search(text):
        findings.append("valor comercial privado incorporado")
    if PRIVATE_RELATION.search(text):
        findings.append("relação comercial privada")
    return findings


def read_json(path: Path, expected_count: int) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError):
        fail(f"JSON ausente, ilegível ou inválido: {path}")
    return validate_catalog_data(data, str(path), expected_count)


def scan_build(build_dir: Path, source_json: Path | None, require_fotus: bool, expected_count: int) -> int:
    if not build_dir.is_dir():
        fail(f"diretório de build não existe: {build_dir}")
    public_json = build_dir / PUBLIC_FOTUS_PATH
    if require_fotus and not public_json.is_file():
        fail("snapshot Fotus ausente no build DEV")
    if public_json.is_file():
        built_data = read_json(public_json, expected_count)
        if source_json is not None:
            source_data = read_json(source_json, expected_count)
            source_bytes = source_json.read_bytes()
            built_bytes = public_json.read_bytes()
            if source_data != built_data or source_bytes != built_bytes:
                fail("snapshot Fotus do build diverge da origem validada")
            digest = hashlib.sha256(built_bytes).hexdigest()
            print(f"PASS: snapshot Fotus {len(built_data['items'])} itens; SHA-256 {digest}.")
    files = [path for path in build_dir.rglob("*") if path.is_file() and path.suffix.lower() in SCAN_SUFFIXES]
    findings: list[tuple[Path, list[str]]] = []
    for path in files:
        try:
            content = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            findings.append((path, ["arquivo ilegível"]))
            continue
        hits = scan_text(content)
        if path.suffix.lower() == ".json":
            try:
                obj = json.loads(content)
                if path.name == "fotus-candidatos-dev.json":
                    validate_catalog_data(obj, str(path), expected_count)
                elif private_json_key(obj):
                    hits.append("campo privado em JSON público")
            except json.JSONDecodeError:
                hits.append("JSON inválido")
        if hits:
            findings.append((path, hits))
    if findings:
        for path, hits in findings:
            print(f"BLOCK: {path}: {', '.join(sorted(set(hits)))}", file=sys.stderr)
        raise SystemExit(1)
    print(f"PASS: {len(files)} artefatos verificados; sem valores privados, relações comerciais sensíveis, credenciais ou JSON fora da allowlist.")
    return len(files)


def staged_paths(repo: Path) -> list[str]:
    result = subprocess.run(
        ["git", "-C", str(repo), "diff", "--cached", "--name-only", "-z"],
        check=True, capture_output=True,
    )
    return [name for name in result.stdout.decode().split("\0") if name]


def check_staged(repo: Path, expected_count: int) -> int:
    names = staged_paths(repo)
    if not names:
        print("PASS: nenhum arquivo staged.")
        return 0
    errors: list[tuple[str, list[str]]] = []
    deletions = 0
    for name in names:
        if SENSITIVE_PATH.search(name):
            errors.append((name, ["caminho privado/original proibido"]))
            continue
        result = subprocess.run(["git", "-C", str(repo), "show", f":{name}"], capture_output=True)
        if result.returncode:
            deleted = subprocess.run(
                ["git", "-C", str(repo), "diff", "--cached", "--diff-filter=D", "--name-only", "-z", "--", name],
                check=True, capture_output=True,
            ).stdout.decode().split("\0")
            if name in deleted:
                deletions += 1
                continue
            errors.append((name, ["conteúdo staged ilegível ou conflito de índice"]))
            continue
        content = result.stdout.decode("utf-8", errors="replace")
        hits = scan_text(content) if Path(name).suffix.lower() in SCAN_SUFFIXES else []
        if Path(name).suffix.lower() == ".json":
            try:
                obj = json.loads(content)
                if name == PUBLIC_FOTUS_PATH:
                    validate_catalog_data(obj, name, expected_count)
                elif private_json_key(obj):
                    hits.append("campo privado em JSON")
            except json.JSONDecodeError:
                hits.append("JSON inválido")
        if hits:
            errors.append((name, hits))
    if errors:
        for name, hits in errors:
            print(f"BLOCK: {name}: {', '.join(sorted(set(hits)))}", file=sys.stderr)
        raise SystemExit(1)
    print(f"PASS: {len(names) - deletions} arquivos staged analisados; {deletions} exclusões confirmadas; sem conteúdo ou caminhos privados detectados.")
    return len(names)


def reachable_blobs(repo: Path) -> list[tuple[str, str]]:
    listing = subprocess.run(
        ["git", "-C", str(repo), "rev-list", "--objects", "HEAD"],
        check=True, capture_output=True, text=True,
    ).stdout.splitlines()
    seen: set[str] = set()
    items: list[tuple[str, str]] = []
    for line in listing:
        parts = line.split(" ", 1)
        oid = parts[0]
        path = parts[1] if len(parts) > 1 else ""
        if oid not in seen:
            seen.add(oid)
            items.append((oid, path))
    return items


def scan_history(repo: Path) -> int:
    items = reachable_blobs(repo)
    if not items:
        fail("histórico Git vazio")
    proc = subprocess.run(
        ["git", "-C", str(repo), "cat-file", "--batch"],
        input=("\n".join(oid for oid, _ in items) + "\n").encode(),
        check=True, capture_output=True,
    )
    output = proc.stdout
    offset = 0
    findings: list[tuple[str, list[str]]] = []
    for oid, path in items:
        end = output.find(b"\n", offset)
        if end < 0:
            fail("resposta incompleta do leitor de objetos Git")
        header = output[offset:end].decode("ascii", errors="replace").split()
        offset = end + 1
        if len(header) < 3:
            fail("objeto Git inesperado no histórico")
        size = int(header[2])
        raw = output[offset:offset + size]
        offset += size + 1
        if header[1] != "blob":
            continue
        if not path or Path(path).suffix.lower() not in SCAN_SUFFIXES:
            if path and SENSITIVE_PATH.search(path):
                findings.append((path, ["caminho privado/original em histórico alcançável"]))
            continue
        if SENSITIVE_PATH.search(path):
            findings.append((path, ["caminho privado/original em histórico alcançável"]))
            continue
        text = raw.decode("utf-8", errors="replace")
        # Waive the value heuristic only for two verified, immutable synthetic
        # fixture blobs. All new or modified history receives the full scan.
        hits = scan_text(text, check_private_values=oid not in SAFE_SYNTHETIC_FIXTURE_BLOBS)
        if Path(path).suffix.lower() == ".json":
            try:
                obj = json.loads(text)
                if private_json_key(obj):
                    hits.append("campo privado em JSON histórico")
            except json.JSONDecodeError:
                hits.append("JSON inválido em histórico")
        if hits:
            findings.append((path, hits))
    if findings:
        for path, hits in findings:
            print(f"BLOCK: histórico {path}: {', '.join(sorted(set(hits)))}", file=sys.stderr)
        raise SystemExit(1)
    print(f"PASS: {len(items)} objetos alcançáveis em HEAD verificados; sem marcadores privados ou caminhos proibidos.")
    return len(items)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--public-json", type=Path)
    parser.add_argument("--build-dir", type=Path)
    parser.add_argument("--staged", type=Path, metavar="REPO")
    parser.add_argument("--history", type=Path, metavar="REPO")
    parser.add_argument("--require-fotus", action="store_true")
    parser.add_argument("--expected-count", type=int, default=1219)
    args = parser.parse_args()
    if not (args.public_json or args.build_dir or args.staged or args.history):
        parser.error("especifique uma validação")
    if args.public_json:
        data = read_json(args.public_json, args.expected_count)
        print(f"PASS: allowlist do catálogo público; {len(data['items'])} itens.")
    if args.build_dir:
        scan_build(args.build_dir, args.public_json, args.require_fotus, args.expected_count)
    if args.staged:
        check_staged(args.staged.resolve(), args.expected_count)
    if args.history:
        scan_history(args.history.resolve())


if __name__ == "__main__":
    main()
