"""Curated PDF/TXT ingestion into the JSON contract consumed by Next.js."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse

from pypdf import PdfReader

MAX_BYTES = 20_000_000
MAX_CHARS = 850
OVERLAP = 100
SECTION_START = re.compile(
    r"(?im)(?:^|(?<=[.!?])\s)(Art(?:igo)?\.?\s*\d+[º°]?(?:-[A-Z])?|Cl[áa]usula\s+[\wº°-]+)\b"
)
VALID_ID = re.compile(r"^[A-Za-z0-9_-]+$")


def extract_pages(path: Path, data: bytes | None = None) -> list[str]:
    if data is None:
        data = path.read_bytes()
    if len(data) > MAX_BYTES:
        raise ValueError(f"Documento excede 20 MB: {path}")
    if path.suffix.lower() == ".pdf":
        if not data.startswith(b"%PDF-"):
            raise ValueError(f"Arquivo PDF inválido: {path}")
        reader = PdfReader(BytesIO(data), strict=False)
        if reader.is_encrypted:
            raise ValueError(f"PDF protegido por senha: {path}")
        pages = [page.extract_text() or "" for page in reader.pages]
    elif path.suffix.lower() == ".txt":
        pages = data.decode("utf-8").split("\f")
    else:
        raise ValueError("Use PDF ou TXT com páginas separadas por form feed.")
    if not pages or all(not page.strip() for page in pages):
        raise ValueError(f"Nenhum texto extraído: {path}. PDFs digitalizados exigem OCR prévio.")
    return pages


def structured_sections(page: str) -> list[tuple[str | None, str]]:
    """Split at article/clause starts while retaining each section's exact page."""
    matches = list(SECTION_START.finditer(page))
    if not matches:
        return [(None, page)] if page.strip() else []
    sections: list[tuple[str | None, str]] = []
    prefix = page[: matches[0].start()]
    if len(prefix.strip()) >= 200:
        sections.append((None, prefix))
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(page)
        text = page[match.start() : end]
        if index == 0 and prefix.strip() and len(prefix.strip()) < 200:
            text = prefix + text
        sections.append((match.group(1).strip(), text))
    return sections


def chunks(text: str, size: int = MAX_CHARS, overlap: int = OVERLAP) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []
    result: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(start + size, len(cleaned))
        if end < len(cleaned):
            boundary = cleaned.rfind(". ", start + size // 2, end)
            if boundary > start:
                end = boundary + 1
        result.append(cleaned[start:end].strip())
        if end == len(cleaned):
            break
        start = max(start + 1, end - overlap)
    return result


def ingest(manifest_path: Path, output_path: Path) -> dict[str, int]:
    entries = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(entries, list):
        raise ValueError("Manifesto deve ser uma lista.")
    documents: list[dict] = []
    seen_ids: set[str] = set()
    for entry in entries:
        if not isinstance(entry, dict) or any(
            not isinstance(entry.get(key), str) or not entry[key].strip()
            for key in ("id", "title", "issuer", "version", "sourceUrl", "file", "checkedAt", "jurisdiction", "effectiveFrom")
        ):
            raise ValueError("Metadados obrigatórios ausentes ou inválidos.")
        doc_id = entry["id"]
        if not VALID_ID.fullmatch(doc_id) or doc_id in seen_ids:
            raise ValueError(f"ID inválido ou duplicado: {doc_id}")
        seen_ids.add(doc_id)
        url = urlparse(entry["sourceUrl"])
        if url.scheme != "https" or not url.netloc:
            raise ValueError(f"Fonte deve usar HTTPS: {doc_id}")
        if entry.get("kind") not in ("official", "glina"):
            raise ValueError(f"Natureza documental inválida: {doc_id}")
        for field in ("checkedAt", "effectiveFrom"):
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", entry[field]):
                raise ValueError(f"Data inválida em {field}: {doc_id}")
        path = Path(entry["file"]).expanduser().resolve()
        data = path.read_bytes()
        pages = extract_pages(path, data)
        passages: list[dict] = []
        for page_number, page_text in enumerate(pages, start=1):
            page_index = 0
            for label, section in structured_sections(page_text):
                for text in chunks(section):
                    page_index += 1
                    passage = {
                        "id": f"{doc_id}-p{page_number}-t{page_index}",
                        "documentId": doc_id,
                        "page": page_number,
                        "text": text,
                        "section": label or "Geral",
                    }
                    if label:
                        passage["label"] = label
                    passages.append(passage)
        if not passages:
            raise ValueError(f"Nenhum trecho indexável: {doc_id}")
        documents.append(
            {
                "id": doc_id,
                "title": entry["title"],
                "issuer": entry["issuer"],
                "version": entry["version"],
                "sourceUrl": entry["sourceUrl"],
                "kind": entry["kind"],
                "pillar": entry.get("pillar", "documentacao"),
                "jurisdiction": entry["jurisdiction"],
                "checkedAt": entry["checkedAt"],
                "effectiveFrom": entry["effectiveFrom"],
                "effectiveTo": entry.get("effectiveTo"),
                "sha256": hashlib.sha256(data).hexdigest(),
                "importedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                "passages": passages,
            }
        )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(documents, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return {"documents": len(documents), "passages": sum(len(d["passages"]) for d in documents)}
