# Resultados da Avaliação Automatizada (`npm run eval`)

- **Data:** 2026-12-04T00:29:23.160Z
- **Modo de execução:** Modo degradado offline (sem LLM_API_KEY)

| Pipeline | Acerto (Wilson 95%) | Citação (Wilson 95%) | Abstenção Correta | Abstenção Indevida | Recall@5 | MRR@5 | Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` | 16/30 (53.3%) [36.1%, 69.8%] | 23/23 (100.0%) [85.7%, 100.0%] | 2/7 (28.6%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 9ms |
| `B` | 21/30 (70.0%) [52.1%, 83.3%] | 23/23 (100.0%) [85.7%, 100.0%] | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 3ms |
| `C` | 30/30 (100.0%) [88.6%, 100.0%] | 23/23 (100.0%) [85.7%, 100.0%] | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |

## Falhas Registradas (Pipeline `C`)

Nenhuma falha registrada nesta execução.
