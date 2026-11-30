"""CLI wrapper for statistical reports of executed RAG evaluations."""

import argparse
import json
from pathlib import Path

from lexora_offline.evaluate import report

parser = argparse.ArgumentParser(description="Gerar relatório de avaliação executada")
parser.add_argument("results", type=Path, help="evaluation-results.json gerado pelo script TypeScript")
parser.add_argument("--output-dir", type=Path, default=Path("reports"))
args = parser.parse_args()
result = report(args.results, args.output_dir)
print(json.dumps({"modes": list(result["summary"]), "output": str(args.output_dir)}, ensure_ascii=False))
