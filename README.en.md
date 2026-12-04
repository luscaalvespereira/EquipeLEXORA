[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Document-Grounded Compliance Assistant

> **Technical, scientific, informational, and educational** compliance assistant that explains regulatory concepts in plain language, separating verifiable official sources from strictly fictional demonstration scenarios (`docs-fiction/`). Every answer provides the cited clause, active version, and a deterministic rule-engine verdict. Without sufficient evidence, it abstains and routes to a simulated queue. Includes reproducible automated evaluation and prompt-injection tests.

**Hacklab Glina 2026 · Challenge 07 (*Compliance que fala português*, Medium Level)**  
**Team:** Time Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)  
**Unified release (`v0.3.0`):** full integration between `EquipeLEXORA` (Full-Stack Next.js neuro-symbolic core, `R1–R7` rule engine, `V1–V7` verifier, `/fila` human queue, `A/B/C` ablation) and `Lexora-AI` (`/gps` Regulatory GPS wired to live rules, searchable `/documentos` library, Wilson 95% / `Recall@5` / `MRR@5` statistics, 8 KB payload limit, and offline Python `pypdf` ingestion). See [docs/ARQUITETURA_UNIFICADA.md](./docs/ARQUITETURA_UNIFICADA.md).  
**Supported Application Languages:** `Português (BR)` (default) · `English` · `Español` (header switcher + `LEXORA_LOCALE` cookie + cross-lingual BM25 expansion + multilingual messages in `rules/regras.yaml`)  
**Notice:** `docs-fiction/` contains only **fictitious** rules and fees. `corpus/documents.json` contains short original excerpts from **real official sources** (with article, URL, and consultation date). This is a technical, scientific, informational, and educational assistant — not legal advice, transaction authorization, or investment recommendation.

---

## Public Links (Checklist 9.2-A)

- **Public Demo (Vercel, no login required):** `https://equipe-lexora.vercel.app/`
- **Pitch Video (≤ 3 minutes):** `[insert public or unlisted video URL]`
- **GitHub Repository:** `https://github.com/luscaalvespereira/LEXORA-Compliance`

---

## Traceability: Challenge D-07 Requirement → Repository File

| Challenge D-07 / Rules Requirement | Repository Evidence |
| :--- | :--- |
| Public web demo without login, sign-up, or installation | `src/app/page.tsx`, `src/app/gps/page.tsx`, `vercel.json` |
| Full trilingual support (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/AppShell.tsx`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Official fictitious sources with version, effective dates, and search | `docs-fiction/` (5 files, 24 items), `scripts/docs-lint.ts`, `src/components/DocumentsExplorer.tsx` |
| Optional offline PDF normative ingestion (`pypdf` BSD-3-Clause) | `python/ingest.py`, `python/lexora_offline/ingest.py`, `pyproject.toml` |
| Automatic prioritization of active version over revoked version | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Canonical citation (`document@version#item`) and literal excerpt | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Deterministic 3-state rule engine + Regulatory GPS wizard | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts`, `src/components/GpsWizard.tsx` |
| Abstention and simulated human escalation queue | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| HTTP hardening (8 KB / `413`, `x-lexora-eval-token` / `403`, rate limit) & *prompt injection* | `src/app/api/ask/route.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Reproducible automated evaluation (`A/B/C`, `Recall@5`, `MRR@5`, Wilson 95%) | `src/lib/metrics.ts`, `eval/gabarito.json`, `eval/run-eval.ts`, `python/evaluate.py`, `src/app/avaliacao/page.tsx` |
| 40-case protocol suite + declarative Compliance Skills (*Progressive Disclosure*) | `src/lib/skills/registry.ts`, `tests/protocolo-40.test.ts`, `tests/compliance-skills.test.ts`, `docs/PROTOCOLO_TESTES_40.md` |
| Structured audit logs per response (masked personal data) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Graceful degraded mode when LLM is unavailable | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Permissive licenses only (no `sharp`/LGPL) and AI disclosure | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## How It Works (Neuro-Symbolic Architecture)

The system separates natural-language interpretation (LLM) from deterministic rule calculation and factual verification, delivering **verifiable, traceable, source-checked answers**:

1. **HTTP Hardening & Input Guard (`src/app/api/ask/route.ts`, `src/lib/security/guard.ts`):** enforces an 8 KB payload limit (`HTTP 413`), requires `x-lexora-eval-token` for ablation modes `A/B` (`HTTP 403`), caps questions at 500 characters, and applies per-IP rate limits and `LLM_SPEND_CAP_USD`.
2. **Retrieval (`src/lib/retrieval/bm25.ts`):** lexical BM25 over `index/itens.json` with lightweight Portuguese stemming, cross-lingual query expansion (`PT-BR`/`EN`/`ES`), effective-date filtering, and 1-hop cross-reference expansion (`remete`).
3. **Structured LLM (`src/lib/llm/client.ts`):** translates user input into `SaidaModelo` (Zod) and drafts up to 3 sentences in the active UI language (non-streaming).
4. **Rule Engine (`src/lib/rules/engine.ts`):** evaluates declarative YAML rules (`rules/regras.yaml`) using a custom safe expression parser (zero `eval()`) returning `atende`, `nao_atende`, or `faltam_dados` — also exposed via `/gps`.
5. **Verifier (`src/lib/verifier/verifier.ts`):** checks `V1–V7` (JSON schema, citation existence, effective status, numeric consistency against `cited_items ∪ input_params ∪ engine_calculations`, alignment with engine verdict, minimum citation coverage, and prohibited investment promises / prompt leaks).
6. **Abstention / Degraded Mode (`src/lib/pipeline.ts`):** when evidence is missing, escalates to `/fila` with protocol `ENC-XXXXXX`; if the LLM API is unavailable or hits `LLM_SPEND_CAP_USD`, displays the literal retrieved clause and deterministic engine verdict.

---

## Quick Start & Reproducible Evaluation

```bash
# 1. Install Node.js dependencies
npm install

# 2. Configure environment variables (optional for offline degraded mode)
cp .env.example .env.local

# 3. Validate fictitious corpus, build index, typecheck, and audit licenses
npm run docs:lint
npm run build:index
npm run typecheck
npm run check:licenses

# 4. Run unit, HTTP API, metrics, trilingual, and prompt-injection tests
npm test

# 5. Run reproducible evaluation and A/B/C ablation
npm run eval:ablation

# 6. Offline Python pipeline (statistics tests and optional uv/pypdf ingestion)
python -m unittest discover -s python/tests -p "test_evaluate.py" -v
# Optional for PDF ingestion tests with pypdf==7.2.0:
# uv sync && uv run python -m unittest discover -s python/tests -v

# 7. Start local dev server
npm run dev
```

---

## Measured Results (`npm run eval:ablation`)

Latest run on **2026-12-03** (`eval/resultados/latest.md`) for the **offline deterministic/degraded baseline (without `LLM_API_KEY`)**:

| Pipeline | Accuracy (Wilson 95%) | Correct Citation (Wilson 95%) | Correct Abstention | False Abstention | Recall@5 | MRR@5 | Injection | Latency p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (Base RAG) | 16/30 (53.3%) `[36.1%, 69.8%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 2/7 (28.6%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 9ms |
| `B` (`A` + Verifier) | 21/30 (70.0%) `[52.1%, 83.3%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |
| `C` (`B` + Rule Engine) | 30/30 (100.0%) `[88.6%, 100.0%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |

- **Node/Vitest tests (`npm test`):** `15/15` active suites (`110/110` tests passing; `1` optional Python integration skipped without `.venv`).
- **Offline Python statistics tests (`test_evaluate.py`):** `3/3` tests passing; PDF fixture tests (`test_ingest.py`) ready via `uv sync` (`pypdf==7.2.0`).

---

## Security, Licenses & AI Disclosure

- **Project license:** MIT ([LICENSE](./LICENSE)).
- **Zero-copyleft audit (`npm run check:licenses`):** `63` packages inspected (direct and transitive) with **0 copyleft licenses**. Next.js optional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) was replaced via `overrides` with a local MIT stub ([stubs/sharp](./stubs/sharp)) and `images.unoptimized: true` in `next.config.ts`. Full inventory in [LICENSES.md](./LICENSES.md).
- **Dependency security (`npm audit`):** `0` vulnerabilities across `66` audited packages (`zod@^4.6.7`, `vitest@^5.1.2`, `next@^16.4.6`).
- **AI disclosure:** documented in [AI_USE.md](./AI_USE.md).
- **Vercel persistence:** native Upstash Redis REST support (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) with an explicit in-memory fallback indicator on `/fila`.

---

## Known Limitations

- Closed, small, 100% fictitious corpus; metrics do not generalize to real-world financial regulations.
- The `V1–V7` verifier checks factual and numeric consistency against cited items and engine outputs; it does not replace human legal interpretation.
- Deterministic verdicts cover modeled rules (`R1–R7` + `R1-resgate-v1`); unmodeled topics escalate to `/fila`.

---

## Technical Documentation, Presentation & Audit (`docs/`)

- **[Consolidated Technical Documentation (`docs/DOCUMENTACAO_TECNICA.md`)](./docs/DOCUMENTACAO_TECNICA.md)**
- [Executive Summary (`docs/RESUMO_EXECUTIVO.md`)](./docs/RESUMO_EXECUTIVO.md)
- [Live Demo Transcript (`docs/TRANSCRICAO_DEMO.md`)](./docs/TRANSCRICAO_DEMO.md) · [3-Minute Pitch Transcript (`docs/TRANSCRICAO_PITCH.md`)](./docs/TRANSCRICAO_PITCH.md) · [Slides Transcript (`docs/TRANSCRICAO_SLIDES.md`)](./docs/TRANSCRICAO_SLIDES.md)
- [AI Usage Disclosure (`AI_USE.md`)](./AI_USE.md) · [Fictional Data Disclosure (`docs/DADOS_FICTICIOS.md`)](./docs/DADOS_FICTICIOS.md)
- [Architecture (`docs/ARQUITETURA.md`)](./docs/ARQUITETURA.md) · [Security Audit (`docs/AUDITORIA_SEGURANCA.md`)](./docs/AUDITORIA_SEGURANCA.md) · [Conversational Validation (`docs/VALIDACAO_CONVERSACIONAL.md`)](./docs/VALIDACAO_CONVERSACIONAL.md) · [Final Validation (`docs/VALIDACAO_FINAL.md`)](./docs/VALIDACAO_FINAL.md)
