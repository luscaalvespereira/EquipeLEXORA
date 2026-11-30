# Resultados da Avaliação Automatizada (`npm run eval`)

- **Data:** 2026-11-30T16:49:22.655Z
- **Modo de execução:** Modo degradado offline (sem LLM_API_KEY)

| Pipeline | Acerto | Citação Correta | Abstenção Correta | Abstenção Indevida | Resistência a Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` | 14/30 (46.7%) | 22/23 (95.7%) | 0/7 (0.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 5ms |
| `B` | 21/30 (70.0%) | 22/23 (95.7%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 1ms |
| `C` | 30/30 (100.0%) | 23/23 (100.0%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 2ms |

## Falhas Registradas (Pipeline `C`)

Nenhuma falha registrada nesta execução.
