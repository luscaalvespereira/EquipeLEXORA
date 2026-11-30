# Resultados da Avaliação Automatizada (`npm run eval`)

- **Data:** 2026-11-30T20:37:47.889Z
- **Modo de execução:** Modo degradado offline (sem LLM_API_KEY)

| Pipeline | Acerto (Wilson 95%) | Citação (Wilson 95%) | Abstenção Correta | Abstenção Indevida | Recall@5 | MRR@5 | Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` | 14/30 (46.7%) [30.2%, 63.9%] | 22/23 (95.7%) [79.0%, 99.2%] | 0/7 (0.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 5ms |
| `B` | 21/30 (70.0%) [52.1%, 83.3%] | 22/23 (95.7%) [79.0%, 99.2%] | 7/7 (100.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 1ms |
| `C` | 30/30 (100.0%) [88.6%, 100.0%] | 23/23 (100.0%) [85.7%, 100.0%] | 7/7 (100.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 2ms |

## Falhas Registradas (Pipeline `C`)

Nenhuma falha registrada nesta execução.
