#!/usr/bin/env python3
import json
import sys
import unittest
from contextlib import redirect_stderr
from io import StringIO
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import security_preflight as gate


def sample_catalog():
    return {
        "version": "dev",
        "status": "homologacao",
        "count": 1,
        "exclusions": {"status": 0, "price": 0, "components": 0, "duplicate": 0},
        "items": [{
            "id": "kit-1", "kind": "fotus", "title": "Kit Solar",
            "price": 1000.0, "active": True, "approved": False,
            "payload": {
                "potenciaKwp": 6.2, "geracaoMensalKwh": 700,
                "faixaGeracaoKwh": "650-700", "placas": 10,
                "moduloWp": 620, "moduloFabricante": "Solar N Plus",
                "inversor": "modelo", "tipoRede": "string", "fixacao": "telhado",
                "componentesIncluidos": ["módulos", "inversor"],
                "statusHomologacao": "candidato",
            },
        }],
    }


class SecurityPreflightTests(unittest.TestCase):
    def test_accepts_exact_public_allowlist(self):
        self.assertEqual(gate.validate_catalog_data(sample_catalog(), "fixture", 1)["count"], 1)

    def test_rejects_extra_public_field(self):
        data = sample_catalog()
        data["items"][0]["payload"]["unexpected"] = "x"
        with redirect_stderr(StringIO()), self.assertRaises(SystemExit):
            gate.validate_catalog_data(data, "fixture", 1)

    def test_detects_private_key_without_example_value_in_source(self):
        key = "supplier" + "_cost"
        self.assertTrue(gate.private_json_key({key: 17}))

    def test_detects_credential_pattern(self):
        token = "ghp_" + ("A" * 40)
        self.assertIn("token GitHub", gate.scan_text(token))

    def test_detects_private_value_marker(self):
        text = "supplier" + "_cost=42"
        self.assertIn("valor comercial privado incorporado", gate.scan_text(text))


if __name__ == "__main__":
    unittest.main(verbosity=2)
