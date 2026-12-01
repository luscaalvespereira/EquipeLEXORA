# Validação e limites dos resultados

Data: 01/12/2026. Há dois conjuntos separados:

1. **Demonstração fictícia:** `eval/gabarito.json` (30 casos) e `eval/injection-suite.json` (18 entradas). `npm run eval:ablation` compara A/B/C apenas nesse corpus. O modo sem `LLM_API_KEY` é determinístico. O arquivo `eval/resultados/latest.json` registra a execução real, incluindo data e modo. Essas perguntas foram preparadas pela equipe.
2. **Fontes oficiais, desenvolvimento:** `eval/official-dev-cases.json` (12 perguntas, respostas de referência, fontes, critérios e exceções). `npm run eval:official` mede apenas recuperação, cobertura de referências e latência no modo determinístico, gravando um relatório local ignorado pelo Git em `eval/resultados/official-latest.json`. Correção jurídica, fidelidade documental e afirmações sem fonte não foram pontuadas automaticamente; seus campos permanecem `null`.

O conjunto `eval/blind-set.json` está reservado para perguntas de pessoas externas e **não foi executado**. Portanto, não há validação independente. Os resultados do corpus fictício e do corpus oficial não devem ser combinados. A extensão oficial ainda não possui uma ablação A/B/C comparável à demonstração fictícia. Quando configurado, o LLM é verificado por V1–V7 e suas citações são restritas aos trechos oficiais recuperados. Sem chave, o modo é documental determinístico. Os resultados oficiais de desenvolvimento anteriores à incorporação dos dispositivos originais são históricos e não foram repetidos nesta atualização.

## Comandos de reprodução

```bash
npm ci
uv sync
npm run docs:lint
npm run build:index
npm test
npm run test:integration
uv run python -B -m unittest discover -s python/tests -v
npm run eval:ablation
npm run eval:official
uv run python python/evaluate.py eval/resultados/latest.json --output-dir reports
npm run typecheck
npm run build
```

O teste de integração executa a ingestão Python de um PDF de fixture em diretório temporário, gera um índice Next.js e verifica recuperação e citação com URL e página. Ele é ignorado por Vitest quando não há `.venv` Python local; `npm run test:integration` deve ser executado após `uv sync`. `reports/` contém artefatos locais e não deve ser confundido com resultados independentes.
