"""CLI wrapper for the offline ingestion pipeline."""

import argparse
import json
from pathlib import Path

from lexora_offline.ingest import ingest

parser = argparse.ArgumentParser(description="Indexar documentos para o corpus Lexora")
parser.add_argument("manifest", type=Path, help="Manifesto JSON revisado")
parser.add_argument("--output", type=Path, default=Path("corpus/documents.json"))
args = parser.parse_args()
print(json.dumps(ingest(args.manifest, args.output), ensure_ascii=False))
