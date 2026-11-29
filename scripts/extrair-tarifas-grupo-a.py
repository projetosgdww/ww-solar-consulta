#!/usr/bin/env python3
"""Extrai linhas da ANEEL para revisão humana. Não aprova perfis de faturamento."""
import argparse
import csv
import hashlib
import json
import re
import unicodedata
from datetime import date
from pathlib import Path

CNPJ = "07047251000170"
SUBGRUPOS = {"A1", "A2", "A3", "A3A", "A4", "AS"}
FIELDS = ("DatGeracaoConjuntoDados", "DscREH", "SigAgente",
          "NumCNPJDistribuidora", "DatInicioVigencia", "DatFimVigencia",
          "DscBaseTarifaria", "DscSubGrupo", "DscModalidadeTarifaria",
          "DscClasse", "DscSubClasse", "DscDetalhe", "NomPostoTarifario",
          "DscUnidadeTerciaria", "SigAgenteAcessante", "VlrTUSD", "VlrTE")
SOURCE = "https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4"

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFKD", s or "")
                   if not unicodedata.combining(c)).strip().upper()

def parse_date(s):
    return date.fromisoformat(s.strip())

def extract(path, reference, encoding="utf-8-sig"):
    result = []
    with path.open("r", encoding=encoding, newline="") as stream:
        sample = stream.read(65536)
        stream.seek(0)
        dialect = csv.Sniffer().sniff(sample, delimiters=";,")
        reader = csv.DictReader(stream, dialect=dialect)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise ValueError("Esquema ANEEL não reconhecido; verificar cabeçalho")
        for row in reader:
            if re.sub(r"\D", "", row["NumCNPJDistribuidora"] or "") != CNPJ:
                continue
            if norm(row["DscSubGrupo"]) not in SUBGRUPOS:
                continue
            if norm(row["DscBaseTarifaria"]) not in {"APLICACAO", "TARIFA DE APLICACAO"}:
                continue
            start, end = map(parse_date, (row["DatInicioVigencia"], row["DatFimVigencia"]))
            if not start <= reference <= end:
                continue
            if None in row or any(row[k] is None for k in FIELDS):
                raise ValueError(f"Linha malformada: {reader.line_num}")
            # Preserva os valores e unidades originais. Não calcula desconto SCEE,
            # não infere classe/consumo/geração, não resolve duplicidades.
            result.append({k: row[k] for k in FIELDS})
    if not result:
        raise ValueError("Nenhuma linha vigente encontrada; conferir dados, data e codificação")
    return result

def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--data", type=parse_date, required=True)
    parser.add_argument("--saida", type=Path, required=True)
    parser.add_argument("--encoding", default="utf-8-sig", choices=["utf-8-sig", "latin-1", "cp1252"])
    args = parser.parse_args()
    rows = extract(args.csv, args.data, args.encoding)
    report = {"schemaVersion": 1, "status": "rascunho-nao-validado",
              "source": SOURCE, "sha256": sha256(args.csv),
              "referencia": args.data.isoformat(), "distribuidoraCNPJ": CNPJ,
              "quantidade": len(rows), "linhas": rows}
    # Exclusivo: evita sobrescrever a base aprovada ou um relatório anterior.
    if args.saida.resolve() == args.csv.resolve():
        raise ValueError("Saída não pode substituir o CSV")
    with args.saida.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(f"{len(rows)} linhas extraídas para revisão, sem aprovação tarifária.")

if __name__ == "__main__":
    main()
