"""Importação com objetos imutáveis e registro transacional. Sem alteração do catálogo."""
import json
import os
import sys
from collections import Counter
from pathlib import Path
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError
from verificar_consolidado import verify


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def storage(name, content):
    url = "https://drutoqwkjzdsirqthdux.supabase.co/storage/v1/object/fotus-base-privada-dev/" + name
    key = os.environ["FOTUS_IMPORT_KEY"]
    headers = {"apikey": key, "Authorization": "Bearer " + key,
               "Content-Type": "text/csv" if name.endswith(".csv") else "application/json"}
    client = build_opener(NoRedirect)
    try:
        with client.open(Request(url, data=content, headers=headers), timeout=120):
            pass
    except HTTPError as exc:
        if exc.code not in (400, 409):
            raise
    with client.open(Request(url, headers=headers), timeout=120) as result:
        return result.read()


def run(base, conn, put, local=False):
    version, hashes, files, records = verify(base)
    if version != "ca00ac4149b73da629be3f546c81a706c57c0c8f1dada7f2509caa3eae1b98f2":
        raise ValueError("Versão sem revisão")
    for ext, content in files.items():
        if put(version + "/WW-Fotus-Consolidado." + ext, content) != content:
            raise ValueError("Objeto remoto divergente")
    marker = "?" if local else "%s"
    counts = json.dumps(Counter(r["status_stc"] for r in records))
    with conn:
        cur = conn.cursor()
        cur.execute("insert into fotus_dev.imports(version,csv_sha256,json_sha256,candidates,statuses) "
                    "values (" + ",".join([marker]*5) + ") on conflict(version) do nothing",
                    (version, hashes["csv"], hashes["json"], len(records), counts))
        if cur.rowcount:
            cur.executemany("insert into fotus_dev.candidates values (" + ",".join([marker]*3) + ")",
                            ((version, i, json.dumps(r, allow_nan=False)) for i, r in enumerate(records)))
        cur.execute("select payload from fotus_dev.candidates where version=" + marker + " order by ordinal",
                    (version,))
        if [(json.loads(v) if local else v) for v, in cur] != records:
            raise ValueError("Dados importados divergentes")
    return version


if __name__ == "__main__":
    import psycopg
    # A migração exclusiva de DEV deve estar instalada antes de enviar objetos.
    conn = psycopg.connect(host="db.drutoqwkjzdsirqthdux.supabase.co", dbname="postgres",
                           sslmode="verify-full", user=os.environ["PGUSER"])
    conn.execute("select version from fotus_dev.imports limit 0")
    run(Path(sys.argv[1]), conn, storage)
