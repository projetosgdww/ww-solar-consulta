// Projeção mínima de dados públicos ANEEL/Enel CE (importações verificadas de 13/12/2026).
// Sem credenciais, cálculos de fatura ou dependência de serviços DEV em runtime.
export default {
  "version": "2026-12-13.1",
  "snapshot_as_of": "2026-12-13",
  "distributor_cnpj": "07047251000170",
  "scope": "Enel Ceará · B1 residencial convencional · tarifa de aplicação",
  "sources": [
    {
      "id": "C01",
      "url": "https://dadosabertos.aneel.gov.br/dataset/613e6b74-1a4b-4c48-a231-096815e96bd5/resource/e8717aa8-2521-453f-bf16-fbb9a16eea39/download/componentes-tarifarias-2026.csv",
      "consulted_on": "2026-12-13",
      "sha256": "7eb5c5654d33bc834a6426515ae999df9aac66c9898bc4b6063c45c2281ca17d",
      "status": "Original arquivado e filtrado"
    },
    {
      "id": "C02",
      "url": "https://dadosabertos.aneel.gov.br/dataset/5a583f3e-1646-4f67-bf0f-69db4203e89e/resource/fcf2906c-7c32-4b9b-a637-054e7a5234f4/download/tarifas-homologadas-distribuidoras-energia-eletrica.csv",
      "consulted_on": "2026-12-13",
      "sha256": "a235afd25d20b29315ae45dbffd30c59a87a79e46e1aefdd38f90c8e05f24bce",
      "status": "Original arquivado e filtrado"
    },
    {
      "id": "C03",
      "url": "https://dadosabertos.aneel.gov.br/dataset/7f43a020-6dc5-44b8-80b4-d97eaa94436c/resource/0591b8f6-fe54-437b-b72b-1aa2efd46e42/download/bandeira-tarifaria-acionamento.csv",
      "consulted_on": "2026-12-13",
      "sha256": "cc460bf380110a4345dda06c277b7e842d26e19ac2bd45019ce4bcd4e9ebbe7d",
      "status": "Original nacional; dezembro ausente"
    },
    {
      "id": "C06",
      "url": "https://www.gov.br/aneel/pt-br/assuntos/noticias/2026/dezembro-tera-bandeira-tarifaria-verde",
      "consulted_on": "2026-12-13",
      "sha256": null,
      "status": "Confirmado; adicional zero"
    }
  ],
  "verified_imports": [
    {
      "source_id": "C02",
      "dataset": "enel-ce_tarifas-homologadas-distribuidoras-energia-eletrica.csv",
      "expected_rows": 3521,
      "loaded_rows": 3521,
      "status": "verified"
    },
    {
      "source_id": "C01",
      "dataset": "enel-ce_componentes-tarifarias-2026.csv",
      "expected_rows": 27552,
      "loaded_rows": 27552,
      "status": "verified"
    },
    {
      "source_id": "C03",
      "dataset": "bandeira-tarifaria-acionamento.csv",
      "expected_rows": 143,
      "loaded_rows": 143,
      "status": "verified"
    },
    {
      "source_id": "C06",
      "dataset": "bandeira-dezembro-2026-confirmada.csv",
      "expected_rows": 1,
      "loaded_rows": 1,
      "status": "verified"
    }
  ],
  "rates": [
    {
      "source_id": "C02",
      "source_row": 2941,
      "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.445, DE 15 DE ABRIL DE 2025",
      "starts_on": "2026-01-01",
      "ends_on": "2026-04-21",
      "detail": "Não se aplica",
      "tusd_raw": "464,88",
      "te_raw": "245,19",
      "unit": "MWh",
      "fio_b": null
    },
    {
      "source_id": "C02",
      "source_row": 2951,
      "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.445, DE 15 DE ABRIL DE 2025",
      "starts_on": "2026-01-01",
      "ends_on": "2026-04-21",
      "detail": "SCEE",
      "tusd_raw": "464,88",
      "te_raw": "39,11",
      "unit": "MWh",
      "fio_b": null
    },
    {
      "source_id": "C02",
      "source_row": 3163,
      "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.574, DE 22 DE ABRIL DE 2026",
      "starts_on": "2026-04-22",
      "ends_on": "2026-08-25",
      "detail": "Não se aplica",
      "tusd_raw": "488,78",
      "te_raw": "260,99",
      "unit": "MWh",
      "fio_b": {
        "source_id": "C01",
        "source_row": 12708,
        "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.574, DE 22 DE ABRIL DE 2026",
        "starts_on": "2026-04-22",
        "ends_on": "2026-08-25",
        "detail": "Não se aplica",
        "amount_raw": "283,714420722",
        "unit": "R$/MWh"
      }
    },
    {
      "source_id": "C02",
      "source_row": 3174,
      "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.574, DE 22 DE ABRIL DE 2026",
      "starts_on": "2026-04-22",
      "ends_on": "2026-08-25",
      "detail": "SCEE",
      "tusd_raw": "488,78",
      "te_raw": "19,71",
      "unit": "MWh",
      "fio_b": {
        "source_id": "C01",
        "source_row": 9954,
        "act": "RESOLUÇÃO HOMOLOGATÓRIA Nº 3.574, DE 22 DE ABRIL DE 2026",
        "starts_on": "2026-04-22",
        "ends_on": "2026-08-25",
        "detail": "SCEE",
        "amount_raw": "283,714420722",
        "unit": "R$/MWh"
      }
    },
    {
      "source_id": "C02",
      "source_row": 3388,
      "act": "DESPACHO Nº 3.324, DE 24 DE AGOSTO DE 2026",
      "starts_on": "2026-08-26",
      "ends_on": "2027-04-21",
      "detail": "Não se aplica",
      "tusd_raw": "488,49",
      "te_raw": "213,26",
      "unit": "MWh",
      "fio_b": {
        "source_id": "C01",
        "source_row": 22933,
        "act": "DESPACHO Nº 3.324, DE 24 DE AGOSTO DE 2026",
        "starts_on": "2026-08-26",
        "ends_on": "2027-04-21",
        "detail": "Não se aplica",
        "amount_raw": "283,714420722",
        "unit": "R$/MWh"
      }
    },
    {
      "source_id": "C02",
      "source_row": 3398,
      "act": "DESPACHO Nº 3.324, DE 24 DE AGOSTO DE 2026",
      "starts_on": "2026-08-26",
      "ends_on": "2027-04-21",
      "detail": "SCEE",
      "tusd_raw": "488,49",
      "te_raw": "-28,02",
      "unit": "MWh",
      "fio_b": {
        "source_id": "C01",
        "source_row": 19847,
        "act": "DESPACHO Nº 3.324, DE 24 DE AGOSTO DE 2026",
        "starts_on": "2026-08-26",
        "ends_on": "2027-04-21",
        "detail": "SCEE",
        "amount_raw": "283,714420722",
        "unit": "R$/MWh"
      }
    }
  ],
  "flags": [
    {
      "month": "2026-01",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-02",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-03",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-04",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-05",
      "flag": "Amarela",
      "amount_rs_kwh": "0.01885",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-06",
      "flag": "Amarela",
      "amount_rs_kwh": "0.01885",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-07",
      "flag": "Amarela",
      "amount_rs_kwh": "0.01885",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-08",
      "flag": "Amarela",
      "amount_rs_kwh": "0.01885",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-09",
      "flag": "Amarela",
      "amount_rs_kwh": "0.01885",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-10",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-11",
      "flag": "Verde",
      "amount_rs_kwh": "0.00",
      "source_id": "C03",
      "evidence": "CSV de acionamento, R$/MWh convertido para R$/kWh"
    },
    {
      "month": "2026-12",
      "flag": "Verde",
      "amount_rs_kwh": "0",
      "source_id": "C06",
      "evidence": "Comunicado oficial; não há linha de dezembro no original de acionamento C03. Não é preenchimento do CSV original."
    }
  ]
};
