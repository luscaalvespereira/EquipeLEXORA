[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Asistente de Cumplimiento con Fundamentación Documental

> Asistente de cumplimiento de carácter **técnico, científico, informativo y educativo** que explica conceptos regulatorios en lenguaje claro, separando fuentes oficiales verificables de escenarios ficticios de demostración (`docs-fiction/`). Cada respuesta incluye el ítem citado, la versión vigente y un veredicto calculado por un motor de reglas determinístico. Sin evidencia suficiente, se abstiene y deriva a una cola simulada. Incluye evaluación automatizada y pruebas contra prompt injection.

**Hacklab Glina 2026 · Desafío 07 (*Compliance que fala português*, Nivel Medio)**  
**Equipo:** Time Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)  
**Versión unificada (`v0.3.0`):** fusión integral entre `EquipeLEXORA` (arquitectura neuro-simbólica Full-Stack Next.js, motor `R1–R7`, verificador `V1–V7`, cola humana `/fila`, ablación `A/B/C`) y `Lexora-AI` (GPS Regulatorio `/gps` conectado al motor real, buscador en `/documentos`, estadística Wilson 95% / `Recall@5` / `MRR@5`, límite de payload de 8 KB e ingesta offline en Python con `pypdf`). Ver [docs/ARQUITETURA_UNIFICADA.md](./docs/ARQUITETURA_UNIFICADA.md).  
**Idiomas soportados en la aplicación:** `Português (BR)` (predeterminado) · `English` · `Español` (selector en el encabezado + cookie `LEXORA_LOCALE` + expansión cross-lingüe en BM25 + mensajes en `rules/regras.yaml`)  
**Aviso:** `docs-fiction/` contiene solo normas y tarifas **ficticias**. `corpus/documents.json` contiene extractos originales cortos de fuentes **oficiales reales** (con artículo, URL y fecha de consulta). Asistente de carácter técnico, científico, informativo y educativo — no constituye asesoramiento jurídico ni recomendación de inversión.

---

## Enlaces Públicos (Checklist 9.2-A)

- **Demostración Pública (Vercel, sin inicio de sesión):** `https://equipe-lexora.vercel.app/`
- **Video Pitch (≤ 3 minutos):** `[insertar URL pública o no listada del video]`
- **Repositorio GitHub:** `https://github.com/luscaalvespereira/LEXORA-Compliance`

---

## Trazabilidad: Requisito D-07 → Archivo en el Repositorio

| Requisito del Desafío 07 / Bases | Evidencia en el Repositorio |
| :--- | :--- |
| Demo pública sin login, registro ni instalación | `src/app/page.tsx`, `src/app/gps/page.tsx`, `vercel.json` |
| Soporte trilingüe completo (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/AppShell.tsx`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Fuentes oficiales ficticias con versión, vigencia y buscador | `docs-fiction/` (5 documentos, 24 ítems), `scripts/docs-lint.ts`, `src/components/DocumentsExplorer.tsx` |
| Ingesta offline opcional de PDFs normativos (`pypdf` BSD-3-Clause) | `python/ingest.py`, `python/lexora_offline/ingest.py`, `pyproject.toml` |
| Priorización automática de la versión vigente sobre la revocada | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Citación canónica (`documento@versao#numero`) y extracto literal | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Motor de reglas determinístico de 3 estados + GPS Regulatorio | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts`, `src/components/GpsWizard.tsx` |
| Abstención y cola simulada de derivación humana | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| Protección HTTP (8 KB / `413`, `x-lexora-eval-token` / `403`, rate limit) y *prompt injection* | `src/app/api/ask/route.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Evaluación automatizada (`A/B/C`, `Recall@5`, `MRR@5`, Wilson 95%) | `src/lib/metrics.ts`, `eval/gabarito.json`, `eval/run-eval.ts`, `python/evaluate.py`, `src/app/avaliacao/page.tsx` |
| Protocolo de 40 casos + Compliance Skills declarativas (*Progressive Disclosure*) | `src/lib/skills/registry.ts`, `tests/protocolo-40.test.ts`, `tests/compliance-skills.test.ts`, `docs/PROTOCOLO_TESTES_40.md` |
| Registro estructurado de cada respuesta (datos personales enmascarados) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Modo degradado funcional sin caída de interfaz | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Solo licencias permisivas (sin `sharp`/LGPL) y declaración de IA | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## Cómo Funciona (Arquitectura Neuro-Simbólica)

El sistema separa la interpretación lingüística (LLM) del cálculo normativo y la verificación factual (código determinístico), entregando respuestas **verificables, trazables y con fuente comprobada**:

1. **Prefiltro y Protección HTTP (`src/app/api/ask/route.ts`, `src/lib/security/guard.ts`):** aplica límite de 8 KB en el cuerpo (`HTTP 413`), exige `x-lexora-eval-token` para modos de ablación `A/B` (`HTTP 403`), valida pregunta ≤ 500 caracteres y aplica límite por IP y tope de gasto (`LLM_SPEND_CAP_USD`).
2. **Recuperación (`src/lib/retrieval/bm25.ts`):** búsqueda léxica BM25 sobre `index/itens.json` con lematización ligera PT, expansión cross-lingüe (`PT-BR`/`EN`/`ES`), filtro de vigencia y expansión de 1 salto por remisiones (`remete`).
3. **LLM en JSON (`src/lib/llm/client.ts`):** traduce la pregunta a `SaidaModelo` (Zod) y redacta hasta 3 frases en el idioma seleccionado (sin streaming).
4. **Motor de Reglas (`src/lib/rules/engine.ts`):** evalúa reglas declarativas (`rules/regras.yaml`) con analizador seguro propio (sin `eval()`) devolviendo `atende`, `nao_atende` o `faltam_dados` — también disponible en el asistente `/gps`.
5. **Verificador (`src/lib/verifier/verifier.ts`):** verifica `V1–V7` (esquema, existencia, vigencia, coherencia numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor`, alineación con el motor, cobertura y bloqueo de promesas de rentabilidad o fugas del prompt).
6. **Abstención / Modo Degradado (`src/lib/pipeline.ts`):** sin base suficiente, deriva a `/fila` con protocolo `ENC-XXXXXX`; si el LLM no está disponible o alcanza `LLM_SPEND_CAP_USD`, muestra la cláusula literal recuperada y el veredicto del motor.

---

## Cómo Probar y Reproducir Localmente

```bash
# 1. Instalar dependencias Node.js
npm install

# 2. Configurar variables de entorno (opcional para modo degradado offline)
cp .env.example .env.local

# 3. Validar documentos ficticios, generar índice, tipado y auditar licencias
npm run docs:lint
npm run build:index
npm run typecheck
npm run check:licenses

# 4. Ejecutar pruebas unitarias, API HTTP, métricas, trilingües e inyección
npm test

# 5. Ejecutar evaluación reproducible y ablación A/B/C
npm run eval:ablation

# 6. Pipeline Python offline (pruebas estadísticas e ingesta de PDFs con uv/pypdf)
python -m unittest discover -s python/tests -p "test_evaluate.py" -v
# Opcional para pruebas de ingesta PDF con pypdf==7.2.0:
# uv sync && uv run python -m unittest discover -s python/tests -v

# 7. Iniciar servidor local
npm run dev
```

---

## Resultados Medidos (`npm run eval:ablation`)

Última ejecución del **03/12/2026** (`eval/resultados/latest.md`) para la **línea base en modo degradado offline (sin `LLM_API_KEY`)**:

| Pipeline | Acierto (Wilson 95%) | Citación Correcta (Wilson 95%) | Abstención Correcta | Abstención Indevida | Recall@5 | MRR@5 | Inyección | Latencia p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (RAG base) | 16/30 (53.3%) `[36.1%, 69.8%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 2/7 (28.6%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 9ms |
| `B` (`A` + Verificador) | 21/30 (70.0%) `[52.1%, 83.3%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |
| `C` (`B` + Motor de Reglas) | 30/30 (100.0%) `[88.6%, 100.0%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |

- **Pruebas Node/Vitest (`npm test`):** `15/15` suites activas (`110/110` pruebas aprobadas; `1` integración Python opcional omitida sin `.venv`).
- **Pruebas Python offline de estadística (`test_evaluate.py`):** `3/3` pruebas aprobadas; suite PDF (`test_ingest.py`) lista con `uv sync` (`pypdf==7.2.0`).

---

## Seguridad, Licencias y Uso de IA

- **Licencia del proyecto:** MIT ([LICENSE](./LICENSE)).
- **Auditoría cero-copyleft (`npm run check:licenses`):** `63` paquetes inspeccionados (directos y transitivos) con **0 licencias copyleft**. La dependencia opcional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) de Next.js fue reemplazada mediante `overrides` por un stub local MIT ([stubs/sharp](./stubs/sharp)) con `images.unoptimized: true` en `next.config.ts`. Inventario completo en [LICENSES.md](./LICENSES.md).
- **Seguridad de dependencias (`npm audit`):** `0` vulnerabilidades en `66` paquetes auditados (`zod@^4.6.7`, `vitest@^5.1.2`, `next@^16.4.6`).
- **Declaración de IA:** detallada en [AI_USE.md](./AI_USE.md).
- **Persistencia en Vercel:** soporte nativo para Upstash Redis REST (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) con respaldo en memoria informado en `/fila`.

---

## Limitaciones Asumidas

- Corpus cerrado, pequeño y 100% ficticio; las métricas no generalizan a normativas reales.
- El verificador `V1–V7` comprueba consistencia factual con los ítems citados y con el motor; no sustituye la interpretación jurídica humana.
- El motor cubre solo las reglas modeladas (`R1–R7` + `R1-resgate-v1`); otros temas se derivan a `/fila`.

---

## Documentación Técnica, Presentación y Auditoría (`docs/`)

- **[Documentación Técnica Consolidada (`docs/DOCUMENTACAO_TECNICA.md`)](./docs/DOCUMENTACAO_TECNICA.md)**
- [Resumen Ejecutivo (`docs/RESUMO_EXECUTIVO.md`)](./docs/RESUMO_EXECUTIVO.md)
- [Transcripción de la Demo (`docs/TRANSCRICAO_DEMO.md`)](./docs/TRANSCRICAO_DEMO.md) · [Transcripción del Pitch (`docs/TRANSCRICAO_PITCH.md`)](./docs/TRANSCRICAO_PITCH.md) · [Transcripción de Slides (`docs/TRANSCRICAO_SLIDES.md`)](./docs/TRANSCRICAO_SLIDES.md)
- [Declaración de Uso de IA (`AI_USE.md`)](./AI_USE.md) · [Declaración de Datos Ficticios (`docs/DADOS_FICTICIOS.md`)](./docs/DADOS_FICTICIOS.md)
- [Arquitectura (`docs/ARQUITETURA.md`)](./docs/ARQUITETURA.md) · [Auditoría de Seguridad (`docs/AUDITORIA_SEGURANCA.md`)](./docs/AUDITORIA_SEGURANCA.md) · [Validación Conversacional (`docs/VALIDACAO_CONVERSACIONAL.md`)](./docs/VALIDACAO_CONVERSACIONAL.md) · [Validación Final (`docs/VALIDACAO_FINAL.md`)](./docs/VALIDACAO_FINAL.md)
