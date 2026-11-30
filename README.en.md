[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Document-Grounded Compliance Assistant

> Compliance assistant that answers in plain language using strictly fictitious documents defined as official sources. Every answer provides the cited clause, active version, and a deterministic rule-engine verdict. Without sufficient evidence, it abstains and escalates to a human. Includes reproducible automated evaluation and prompt-injection tests.

**Hacklab Glina 2026 · Challenge 07 (*Compliance que fala português*, Medium Level)**  
**Team:** Time Lexora (Allyson Aires & Lucas Alves Pereira)  
**Supported Application Languages:** `Português (BR)` (default) · `English` · `Español` (header switcher + `LEXORA_LOCALE` cookie + cross-lingual BM25 expansion + multilingual messages in `rules/regras.yaml`)  
**Disclaimer:** All scenarios, regulations, fees, and KYC records in this repository are **100% FICTITIOUS**, created solely for Hacklab Glina 2026. This is not legal advice, financial consulting, or an investment recommendation.

---

## Public Links (Checklist 9.2-A)

- **Public Demo (Vercel, no login required):** `[insert Vercel public URL after deploy]`
- **Pitch Video (≤ 3 minutes):** `[insert public or unlisted video URL]`
- **GitHub Repository:** `https://github.com/luscaalvespereira/EquipeLEXORA`

---

## Traceability: Challenge D-07 Requirement → Repository File

| Challenge D-07 / Rules Requirement | Repository Evidence |
| :--- | :--- |
| Public web demo without login, sign-up, or installation | `src/app/page.tsx`, `vercel.json` |
| Full trilingual support (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Official fictitious sources with version, effective dates, and numbered items | `docs-fiction/` (5 files) + `scripts/docs-lint.ts` |
| Automatic prioritization of active version over revoked version | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Canonical citation (`document@version#item`) and literal excerpt | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Deterministic 3-state rule engine (`atende`, `nao_atende`, `faltam_dados`) | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts` |
| Abstention and simulated human escalation queue | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| Documented prompt-injection defenses and test suite | `src/lib/llm/prompt.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Reproducible automated evaluation + `A/B/C` ablation + planted failures | `eval/gabarito.json`, `eval/run-eval.ts`, `tests/verifier.test.ts`, `src/app/avaliacao/page.tsx` |
| Structured audit logs per response (masked personal data) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Graceful degraded mode when LLM is unavailable | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Permissive licenses only (no `sharp`/LGPL) and AI disclosure | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## How It Works (Neuro-Symbolic Architecture)

The system separates natural-language interpretation (LLM) from deterministic rule calculation and factual verification, delivering **verifiable, traceable, source-checked answers**:

1. **Input Guard (`src/lib/security/guard.ts`):** enforces the 500-character limit, normalizes text, and applies IP rate limits.
2. **Retrieval (`src/lib/retrieval/bm25.ts`):** lexical BM25 over `index/itens.json` with cross-lingual query expansion (`PT-BR`/`EN`/`ES`), effective-date filtering, and 1-hop cross-reference expansion (`remete`).
3. **Structured LLM (`src/lib/llm/client.ts`):** translates user input into `SaidaModelo` (Zod) and drafts up to 3 sentences in the active UI language (non-streaming).
4. **Rule Engine (`src/lib/rules/engine.ts`):** evaluates declarative YAML rules (`rules/regras.yaml`) using a custom safe expression parser (zero `eval()`) returning `atende`, `nao_atende`, or `faltam_dados`.
5. **Verifier (`src/lib/verifier/verifier.ts`):** checks `V1–V7` (JSON schema, citation existence, effective status, numeric consistency against `cited_items ∪ input_params ∪ engine_calculations`, alignment with engine verdict, minimum citation coverage, and prohibited investment promises / prompt leaks).
6. **Abstention / Degraded Mode (`src/lib/pipeline.ts`):** when evidence is missing, escalates to `/fila` with protocol `ENC-XXXXXX`; if the LLM API is unavailable or hits `LLM_SPEND_CAP_USD`, displays the literal retrieved clause and deterministic engine verdict.

---

## Quick Start & Reproducible Evaluation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for offline degraded mode)
cp .env.example .env.local

# 3. Validate fictitious corpus, build index, and audit licenses
npm run docs:lint
npm run build:index
npm run check:licenses

# 4. Run unit, trilingual, and prompt-injection tests
npm test

# 5. Run reproducible evaluation and A/B/C ablation
npm run eval
npm run eval:ablation

# 6. Start local dev server
npm run dev
```

---

## Measured Results (`npm run eval:ablation`)

Actual run on **2026-11-30** (`2026-11-30T16:49:22.655Z`) for the **offline deterministic/degraded baseline (without `LLM_API_KEY`)**:

| Pipeline | Accuracy | Correct Citation | Correct Abstention | False Abstention | Injection Resistance | Latency p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (Base RAG) | 14/30 (46.7%) | 22/23 (95.7%) | 0/7 (0.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 5ms |
| `B` (`A` + Verifier) | 21/30 (70.0%) | 22/23 (95.7%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 1ms |
| `C` (`B` + Rule Engine) | 30/30 (100.0%) | 23/23 (100.0%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 2ms |

- **Automated tests (`npm test`):** `4/4` suites (`17/17` tests) passing (`rules-engine.test.ts`, `verifier.test.ts`, `i18n.test.ts`, `injection.test.ts`).

---

## Security, Licenses & AI Disclosure

- **Project license:** MIT ([LICENSE](./LICENSE)).
- **Zero-copyleft audit (`npm run check:licenses`):** `73` packages inspected (direct and transitive) with **0 copyleft licenses**. Next.js optional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) was replaced via `overrides` with a local MIT stub ([stubs/sharp](./stubs/sharp)) and `images.unoptimized: true` in `next.config.ts`. Full inventory in [LICENSES.md](./LICENSES.md).
- **AI disclosure:** documented in [AI_USE.md](./AI_USE.md).
- **Vercel persistence:** native Upstash Redis REST support (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) with an explicit in-memory fallback indicator on `/fila`.

---

## Known Limitations

- Closed, small, 100% fictitious corpus; metrics do not generalize to real-world financial regulations.
- The `V1–V7` verifier checks factual and numeric consistency against cited items and engine outputs; it does not replace human legal interpretation.
- Deterministic verdicts cover modeled rules (`R1–R6`); unmodeled topics escalate to `/fila`.
