# ADR 0001: Motor de Regras em AST Determinístico sem `eval()`

- **Status:** Aceito (`v0.3.0`)
- **Contexto:** Em compliance financeiro, cálculos de prazo, taxa e elegibilidade (ex.: `R1-resgate`, `R7-cbe-anual`) não podem depender de geração probabilística de LLM nem de execução dinâmica insegura (`eval` / `new Function`).
- **Decisão:** Declarar regras tipadas em `rules/regras.yaml`, validar via Zod (`src/lib/rules/schema.ts`) e avaliar por interpretador AST próprio (`src/lib/rules/engine.ts`), retornando `atende | nao_atende | faltam_dados`.
- **Consequência:** Latência determinística de `1–2 ms` em modo offline, 100% auditável no painel *Por que respondi isso?* e zero superfície de injeção de código.
