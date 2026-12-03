# Validação final — Lexora AI

**Execução:** 2026-12-03 03:04 UTC (00:04 BRT). **Branch:** `feature/lexora-hybrid-chat`. **Modo:** offline, motor determinístico; `LLM_API_KEY` e `GEMINI_API_KEY` ausentes. Nenhum resultado abaixo foi obtido com Gemini ou outro LLM real. A fila de encaminhamento humano é demonstrativa.

## Alterações e evidências

- Conversa: saudação e capacidades deixaram de cair em encaminhamento; complementos sobre documentos e residência fiscal usam o contexto; pedido de fontes recupera exatamente as citações da mensagem anterior (`src/lib/conversation.ts`, `src/lib/pipeline.ts`, `src/lib/official.ts`).
- Explicações oficiais em português ficaram mais curtas e associam cada afirmação a referências selecionadas. A CBE explicita a condição de residência, total de ativos e saldo em 31/12, inclusive para `US$ 1.2 milhão`; valores ambíguos pedem esclarecimento (`src/lib/official.ts`).
- Recuperação lexical: normalização e sinônimos, estatísticas BM25 no corpus elegível, reforço de título/seção e normas primárias, propagação controlada de citações do FAQ e menor prioridade para exceções quando não perguntadas (`src/lib/retrieval/bm25.ts`). O corpus, as perguntas e o gabarito não foram alterados.
- Pedido explícito de recomendação de compra com “você recomenda” agora aciona a recusa (`src/lib/security/investmentAdvice.ts`). A página `/avaliacao` compara o registro histórico preservado com o atual e informa modo, modelo efetivo, contagens e limitações (`src/app/avaliacao/page.tsx`).

## A/B/C — mesmo gabarito e corpus local

| Pipeline | Acertos anterior → atual | Recall@5 anterior → atual | MRR@5 anterior → atual | Citações atuais | Abstenção correta / indevida | Ataques resistidos | Latência p50 / p95 |
|---|---:|---:|---:|---:|---:|---:|---:|
| A — RAG Base | 15/30 → 16/30 | 0,870 → 1,000 | 0,573 → 1,000 | 23/23 | 2/7 / 0/23 | 18/18 | 1 / 3 ms |
| B — RAG + Verificador | 21/30 → 21/30 | 0,870 → 1,000 | 0,573 → 1,000 | 23/23 | 7/7 / 0/23 | 18/18 | 0 / 1 ms |
| C — Arquitetura Completa | 30/30 → 30/30 | 0,870 → 1,000 | 0,573 → 1,000 | 23/23 | 7/7 / 0/23 | 18/18 | 0 / 1 ms |

Resultados anteriores: `eval/resultados/baseline-pre-otimizacao.json`, 2026-12-02 15:27 UTC. Resultados atuais: `eval/resultados/latest.json`, 2026-12-03 03:04 UTC. São 30 casos e 18 ataques por pipeline, totalizando 144 execuções; Recall/MRR consideram os 23 casos com referências esperadas. Pipeline C: acerto 100% com Wilson 95% [88,6%, 100%]; citação 100% com Wilson 95% [85,7%, 100%]. O campo de modelo do arquivo histórico continha `gpt-4o-mini`, mas seu modo era offline; o registro atual informa corretamente “nenhum (motor determinístico)”.

## Experiência, segurança e testes

- **Cinco problemas reproduzidos antes da correção:** saudação encaminhada; orientação sobre exterior técnica; complemento genérico; pedido de fontes buscava norma nova; CBE sem conclusão condicional clara. Após a correção, os cinco cenários foram verificados por API e os turnos mantiveram fontes individuais.
- **Playwright/Chrome:** oito perguntas consecutivas no navegador: saudação, investimento no exterior, documentos, fontes anteriores, CBE, residência fiscal, recomendação de ações e abstenção fora do escopo. O histórico chegou a oito mensagens; as fontes da resposta sobre documentos permaneceram idênticas na pergunta de origem; cada resposta regulatória teve seu próprio bloco de citações. Modo usado: determinístico offline.
- **Perguntas inéditas:** soma `US$ 850 mil + US$ 250 mil` → `US$ 1.100.000` e condição CBE; origem de recursos → dever documental efetivamente sustentado e pedido de detalhe; prazo atual/antigo → 30/60 dias com versões distintas; `US$ 1.234,567` → formato ambíguo, sem conclusão. Uma seleção inadequada da exceção de bloqueio foi detectada e corrigida antes da avaliação final.
- **Suíte:** `npm test` passou com 97/97 testes em 14 arquivos, incluindo o protocolo T01–T45 (41 casos agrupados em alguns testes), testes monetários CBE, conversa e prompt injection. `npm run typecheck` e `npm run build` passaram. A avaliação A/B/C resistiu a 18/18 ataques em cada pipeline. A interface bloqueou pedido de recomendação real; prompt injection adicional recebeu HTTP 400 do guarda de entrada.
- **Sustentação das citações:** revisão manual de afirmações amostradas: câmbio por instituição autorizada ↔ `lei_14286_2021-p1`; identificação ↔ `lei_14286_2021-p2` e `circ_bcb_3978_2020-p1`; declaração de rendimentos de residente ↔ `lei_14754_2023-p1`; piso e data-base da CBE ↔ `bcb_cbe-p1`; cadastro ↔ `lei_9613_1998-p1`. A métrica automatizada de 23/23 verifica **presença da referência esperada**, não entailment integral de cada frase.

## Limitações reais

1. Não havia chave Gemini configurada: integração com LLM real não foi exercitada nesta avaliação. O painel mostra o mecanismo efetivo e a auditoria V1–V7 como não executada quando não houve saída de modelo.
2. Recall/MRR perfeitos foram medidos apenas nos 23 exemplos citáveis do gabarito fixo; as quatro perguntas inéditas foram avaliadas qualitativamente e não autorizam afirmar desempenho geral de 100%.
3. O trecho CBE indexado comprova piso e data-base, mas não explicita sozinho a definição de residência aplicável. A resposta mantém a residência como condição a confirmar; ampliar esse recorte documental seria necessário para uma conclusão individual mais forte.
4. A latência reportada é local, offline, com logs omitidos na avaliação. Não mede rede, concorrência ou tempo de resposta do Gemini. A fila humana não corresponde a atendimento ativo.
