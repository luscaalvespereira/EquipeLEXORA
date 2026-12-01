import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lexora_offline.ingest import extract_pages, ingest, structured_sections  # noqa: E402

FIXTURE = Path(__file__).parent / "fixtures" / "two_pages.pdf"


class IngestTests(unittest.TestCase):
    def test_pdf_has_real_text_on_correct_pages(self):
        pages = extract_pages(FIXTURE)
        self.assertEqual(len(pages), 2)
        self.assertIn("cadastro e exigido para pagamento", pages[0])
        self.assertIn("analise e exigida para credito", pages[1])

    def test_article_and_clause_boundaries_are_preserved(self):
        page = "Preâmbulo\nArt. 1º Cadastro obrigatório.\nArt. 2º Exceção aplicável.\nCláusula 3 Condição."
        sections = structured_sections(page)
        self.assertEqual([label for label, _ in sections], ["Art. 1º", "Art. 2º", "Cláusula 3"])
        self.assertIn("Preâmbulo", sections[0][1])
        self.assertNotIn("Exceção", sections[0][1])

    def test_json_matches_typescript_contract(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            manifest = tmp_dir / "manifest.json"
            output = tmp_dir / "documents.json"
            manifest.write_text(json.dumps([{
                "id": "pdf-fixture", "title": "PDF fictício de teste", "issuer": "Equipe Lexora",
                "version": "teste-1", "sourceUrl": "https://example.org/pdf-fixture", "file": str(FIXTURE),
                "kind": "official", "jurisdiction": "Brasil", "checkedAt": "2026-12-01", "effectiveFrom": "2026-01-01",
            }]), encoding="utf-8")
            result = ingest(manifest, output)
            document = json.loads(output.read_text(encoding="utf-8"))[0]
            self.assertEqual(result["documents"], 1)
            self.assertEqual(document["sha256"], hashlib.sha256(FIXTURE.read_bytes()).hexdigest())
            self.assertEqual([passage["page"] for passage in document["passages"]], [1, 2])
            self.assertEqual(document["passages"][0]["label"], "Art. 1")
            self.assertEqual(document["passages"][1]["label"], "Art. 2")
            self.assertTrue(all(p["documentId"] == document["id"] for p in document["passages"]))

    def test_rejects_duplicate_document_ids(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            manifest = tmp_dir / "manifest-duplicate.json"
            output = tmp_dir / "output-duplicate.json"
            item = {"id": "duplicate", "title": "Teste", "issuer": "Equipe", "version": "1",
                    "sourceUrl": "https://example.org", "file": str(FIXTURE),
                    "kind": "official", "jurisdiction": "Brasil", "checkedAt": "2026-12-01", "effectiveFrom": "2026-01-01"}
            manifest.write_text(json.dumps([item, item]), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "duplicado"):
                ingest(manifest, output)


if __name__ == "__main__":
    unittest.main()
