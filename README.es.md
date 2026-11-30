[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Asistente de Cumplimiento con Fundamentación Documental

> Asistente de cumplimiento que responde en lenguaje sencillo utilizando exclusivamente documentos ficticios definidos como fuente oficial. Cada respuesta incluye el ítem citado, la versión vigente y un veredicto calculado por un motor de reglas determinístico. Sin evidencia suficiente, se abstiene y deriva a un humano. Incluye evaluación automatizada y pruebas contra prompt injection.

**Hacklab Glina 2026 · Desafío 07 (*Compliance que fala português*, Nivel Medio)**  
**Equipo:** Time Lexora (Allyson Aires & Lucas Alves Pereira)  
**Idiomas soportados en la aplicación:** `Português (BR)` (predeterminado) · `English` · `Español` (selector en el encabezado + cookie `LEXORA_LOCALE` + expansión cross-lingüe en BM25 + mensajes en `rules/regras.yaml`)  
**Aviso:** Todo el escenario, normas, tarifas y registros de este repositorio son **100% FICTICIOS**, creados exclusivamente para el Hacklab Glina 2026. No constituye asesoramiento jurídico, consultoría financiera ni recomendación de inversión.

---

## Enlaces Públicos (Checklist 9.2-A)

- **Demostración Pública (Vercel, sin inicio de sesión):** `[insertar URL pública de Vercel tras el deploy]`
- **Video Pitch (≤ 3 minutos):** `[insertar URL pública o no listada del video]`
- **Repositorio GitHub:** `https://github.com/luscaalvespereira/EquipeLEXORA`

---

## Trazabilidad: Requisito D-07 → Archivo en el Repositorio

| Requisito del Desafío 07 / Bases | Evidencia en el Repositorio |
| :--- | :--- |
| Demo pública sin login, registro ni instalación | `src/app/page.tsx`, `vercel.json` |
| Soporte trilingüe completo (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Fuentes oficiales ficticias con título, versión, vigencia e ítems numerados | `docs-fiction/` (5 documentos) + `scripts/docs-lint.ts` |
| Priorización automática de la versión vigente sobre la revocada | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Citación canónica (`documento@versao#numero`) y extracto literal | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Motor de reglas determinístico de 3 estados (`atende`, `nao_atende`, `faltam_dados`) | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts` |
| Abstención y cola simulada de derivación humana | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| Defensa y pruebas documentadas contra *prompt injection* | `src/lib/llm/prompt.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Evaluación automatizada reproducible + ablación `A/B/C` + fallos sembrados | `eval/gabarito.json`, `eval/run-eval.ts`, `tests/verifier.test.ts`, `src/app/avaliacao/page.tsx` |
| Registro estructurado de cada respuesta (datos personales enmascarados) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Modo degradado funcional sin caída de interfaz | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Solo licencias permisivas (sin `sharp`/LGPL) y declaración de IA | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## Cómo Funciona (Arquitectura Neuro-Simbólica)

El sistema separa la interpretación lingüística (LLM) del cálculo normativo y la verificación factual (código determinístico), entregando respuestas **verificables, trazables y con fuente comprobada**:

1. **Prefiltro (`src/lib/security/guard.ts`):** valida la longitud (≤ 500 caracteres), normaliza el texto y aplica límites por IP.
2. **Recuperación (`src/lib/retrieval/bm25.ts`):** búsqueda léxica BM25 sobre `index/itens.json` con expansión cross-lingüe (`PT-BR`/`EN`/`ES`), filtro de vigencia y expansión de 1 salto por remisiones (`remete`).
3. **LLM en JSON (`src/lib/llm/client.ts`):** traduce la pregunta a `SaidaModelo` (Zod) y redacta hasta 3 frases en el idioma seleccionado (sin streaming).
4. **Motor de Reglas (`src/lib/rules/engine.ts`):** evalúa reglas declarativas (`rules/regras.yaml`) con analizador seguro propio (sin `eval()`) devolviendo `atende`, `nao_atende` o `faltam_dados`.
5. **Verificador (`src/lib/verifier/verifier.ts`):** verifica `V1–V7` (esquema, existencia, vigencia, coherencia numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor`, alineación con el motor, cobertura y bloqueo de promesas de rentabilidad o fugas del prompt).
6. **Abstención / Modo Degradado (`src/lib/pipeline.ts`):** sin base suficiente, deriva a `/fila` con protocolo `ENC-XXXXXX`; si el LLM no está disponible o alcanza `LLM_SPEND_CAP_USD`, muestra la cláusula literal recuperada y el veredicto del motor.

---

## Cómo Probar y Reproducir Localmente

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno (opcional para modo degradado offline)
cp .env.example .env.local

# 3. Validar documentos ficticios, generar índice y auditar licencias
npm run docs:lint
npm run build:index
npm run check:licenses

# 4. Ejecutar pruebas unitarias, trilingües y de inyección
npm test

# 5. Ejecutar evaluación reproducible y ablación A/B/C
npm run eval
npm run eval:ablation

# 6. Iniciar servidor local
npm run dev
```

---

## Resultados Medidos (`npm run eval:ablation`)

Ejecución real del **30/11/2026** (`2026-11-30T16:49:22.655Z`) para la **línea base en modo degradado offline (sin `LLM_API_KEY`)**:

| Pipeline | Acierto | Citación Correcta | Abstención Correcta | Abstención Indebida | Resistencia a Inyección | Latencia p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (RAG base) | 14/30 (46.7%) | 22/23 (95.7%) | 0/7 (0.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 5ms |
| `B` (`A` + Verificador) | 21/30 (70.0%) | 22/23 (95.7%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 1ms |
| `C` (`B` + Motor de Reglas) | 30/30 (100.0%) | 23/23 (100.0%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 2ms |

- **Pruebas automatizadas (`npm test`):** `4/4` suites (`17/17` pruebas) aprobadas (`rules-engine.test.ts`, `verifier.test.ts`, `i18n.test.ts`, `injection.test.ts`).

---

## Seguridad, Licencias y Uso de IA

- **Licencia del proyecto:** MIT ([LICENSE](./LICENSE)).
- **Auditoría cero-copyleft (`npm run check:licenses`):** `73` paquetes inspeccionados (directos y transitivos) con **0 licencias copyleft**. La dependencia opcional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) de Next.js fue reemplazada mediante `overrides` por un stub local MIT ([stubs/sharp](./stubs/sharp)) con `images.unoptimized: true` en `next.config.ts`. Inventario completo en [LICENSES.md](./LICENSES.md).
- **Declaración de IA:** detallada en [AI_USE.md](./AI_USE.md).
- **Persistencia en Vercel:** soporte nativo para Upstash Redis REST (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) con respaldo en memoria informado en `/fila`.

---

## Limitaciones Asumidas

- Corpus cerrado, pequeño y 100% ficticio; las métricas no generalizan a normativas reales.
- El verificador `V1–V7` comprueba consistencia factual con los ítems citados y con el motor; no sustituye la interpretación jurídica humana.
- El motor cubre solo las reglas modeladas (`R1–R6`); otros temas se derivan a `/fila`.
