"""Exercita o importador com os originais, sem rede nem persistência comercial."""
import json
import sqlite3
import sys
from pathlib import Path
from importar import run

base = Path(sys.argv[1])
conn = sqlite3.connect(":memory:")
conn.executescript("""
pragma foreign_keys=on;
attach ':memory:' as fotus_dev;
create table fotus_dev.imports(version text primary key,csv_sha256,json_sha256,candidates,statuses);
create table fotus_dev.candidates(version references imports(version) on delete cascade,
 ordinal integer, payload text, primary key(version,ordinal));
""")
objects = {}
for _ in range(2):
    version = run(base, conn, objects.setdefault, local=True)
assert len(objects) == 2
assert conn.execute("select count(*) from fotus_dev.imports").fetchone() == (1,)
assert conn.execute("select count(*) from fotus_dev.candidates").fetchone() == (4466,)
conn.execute("delete from fotus_dev.imports where version=?", (version,))
assert conn.execute("select count(*) from fotus_dev.candidates").fetchone() == (0,)
conn.commit()
conn.execute("create trigger fotus_dev.fail before insert on candidates when new.ordinal=100 begin select raise(abort,'falha simulada'); end")
try:
    run(base, conn, objects.setdefault, local=True)
except sqlite3.IntegrityError as exc:
    assert str(exc) == "falha simulada"
else:
    raise AssertionError("Falha não detectada")
assert conn.execute("select count(*) from fotus_dev.imports").fetchone() == (0,)
assert conn.execute("select count(*) from fotus_dev.candidates").fetchone() == (0,)
print("OK local: integridade, reimportação, exclusão em cascata e rollback")
