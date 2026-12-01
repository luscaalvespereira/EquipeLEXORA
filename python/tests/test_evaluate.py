import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lexora_offline.evaluate import report, summarize, wilson  # noqa: E402


class EvaluationTests(unittest.TestCase):
    def test_abc_results_contract(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            source = base / "latest.json"
            source.write_text(json.dumps({"modoExecucao": "Modo degradado offline (sem LLM_API_KEY)",
                "resultados": [{"pipeline": "C", "totalCasos": 2, "acertos": 1,
                    "citacoesCorretas": 1, "citaveisTotal": 1, "meanRecallAt5": 0.5,
                    "mrrAt5": 0.5}]}), encoding="utf-8")
            summary = report(source, base / "out")["summary"]["C"]
            self.assertEqual(summary["accuracy"]["rate"], 0.5)
            self.assertIsNone(summary["documentFidelity"])

    def test_wilson_interval_is_bounded(self):
        low, high = wilson(2, 3)
        self.assertGreaterEqual(low, 0)
        self.assertLessEqual(high, 1)
        self.assertLess(low, 2 / 3)
        self.assertGreater(high, 2 / 3)

    def test_summary_uses_only_observed_cases(self):
        rows = [
            {"caseId": "ficticio-1", "mode": "rag", "status": "answered", "latencyMs": 100,
             "correctAnswer": True, "correctCitation": True, "correctAbstention": True,
             "expectedPassageIds": ["p2"], "retrievedPassageIds": ["p1", "p2"], "unsupportedClaims": 0},
            {"caseId": "ficticio-2", "mode": "rag", "status": "insufficient", "latencyMs": 200,
             "correctAnswer": None, "correctCitation": None, "correctAbstention": True,
             "expectedPassageIds": None, "retrievedPassageIds": [], "unsupportedClaims": 0},
        ]
        result = summarize(rows)["rag"]
        self.assertEqual(result["metrics"]["expectedPhraseMatch"]["tested"], 1)
        self.assertEqual(result["metrics"]["abstentionMatch"]["tested"], 2)
        self.assertEqual(result["retrieval"]["meanRecallAt5"], 1)
        self.assertEqual(result["retrieval"]["mrrAt5"], 0.5)
        self.assertEqual(result["latencyMs"]["mean"], 150)

    def test_report_requires_executions_and_writes_artifacts(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            input_path = tmp_dir / "results.json"
            output = tmp_dir / "out"
            summary_json = output / "summary.json"
            summary_md = output / "summary.md"

            input_path.write_text(json.dumps({"rows": []}), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Nenhuma execução"):
                report(input_path, output)
            input_path.write_text(json.dumps({"rows": [{"caseId": "ficticio-1", "mode": "audited",
                "latencyMs": 120, "status": "insufficient", "correctAnswer": None,
                "correctCitation": None, "correctAbstention": True}]}), encoding="utf-8")
            report(input_path, output)
            self.assertTrue(summary_json.exists())
            self.assertIn("Métricas descritivas", summary_md.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
