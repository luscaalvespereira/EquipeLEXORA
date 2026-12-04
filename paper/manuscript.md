# Lexora Compliance: Arquitetura Neuro-Simbólica Auditável para Orientação Regulatória em Língua Portuguesa

**Autores:** Lucas Alves Pereira, Allyson Aires Pimentel da Silva (Time Lexora)  
**Contexto:** Hacklab Glina 2026 — Desafio 07 (*Compliance que fala português*)  
**Versão da Base:** `v0.3.0` (`2026-12-03`)

## Resumo
Em conformidade financeira e regulatória, uma resposta fluente e incorreta gera passivo superior ao da abstenção fundamentada. Este trabalho — de natureza **técnica, científica, informacional e educacional** — apresenta o **Lexora Compliance**, uma arquitetura neuro-simbólica em seis estágios que separa a interpretação e redação opcional por modelos de linguagem (LLMs) da decisão normativa determinística (motor AST sobre YAML sem `eval()`) e da verificação formal por sete invariantes (`V1–V7`). Em avaliação por ablação sobre 30 casos do gabarito interno (`docs-fiction/`), o sistema evolui de `16/30 (53,3%)` no RAG base para `21/30 (70,0%)` com verificador e `30/30 (100,0%)` (IC Wilson 95%: `[88,6%, 100,0%]`) na arquitetura completa, mantendo `0/23` abstenções indevidas e `18/18` ataques de *prompt injection* neutralizados em modo determinístico offline (`1–2 ms`).

**Palavras-chave:** Arquitetura Neuro-Simbólica; Compliance; Verificação Formal; BM25; Prompt Injection; Legal Design.

## 1. Introdução e Problema
Investidores residentes no Brasil que estudam alocar recursos no exterior enfrentam obrigações distintas frequentemente confundidas: Declaração de Capitais Brasileiros no Exterior (CBE — Resolução BCB nº 279/2022), tributação anual de rendimentos e *offshores* (Lei nº 14.754/2023) e adequação ao perfil (*suitability* — Resolução CVM nº 30/2021). Modelos generativos puros e sistemas RAG comerciais ainda apresentam taxas relevantes de alucinação e falsa sustentação de fontes (Magesh et al., 2025).

## 2. Trabalhos Relacionados
- **RAG e Recuperação Lexical:** Lewis et al. (2020) e Robertson & Zaragoza (2009) para BM25.
- **Confiabilidade em IA Jurídica:** Magesh et al. (2025) distinguem citação existente de sustentação semântica (*entailment*), reportando `17%–34%` de erro em ferramentas jurídicas comerciais.
- **Segurança em LLMs:** OWASP LLM01 (`2025/2026`) destaca que *prompt injection* exige defesa em camadas e validação de saída.

## 3. Método: Pipeline Neuro-Simbólico e Dual-Corpus
1. **Perímetro e Privacidade (`guard.ts`):** teto de `8 KB` (HTTP 413), `500` caracteres (HTTP 400), *rate limit* (`20 req/min`, HTTP 429) e mascaramento de PII.
2. **Roteador de Intenção (`intentRouter.ts`):** 6 classes e blindagens trilíngues (`pt-BR`, `en`, `es`).
3. **Recuperação BM25 (`bm25.ts`, `retriever.ts`):** `k1=1,2`, `b=0,75`, filtro de vigência temporal e expansão de 1 salto por remissões.
4. **Camada de Linguagem Opcional (`llm/client.ts`):** BYOM com contrato Zod `SaidaModelo` e fallback determinístico offline.
5. **Motor Simbólico AST (`rules/engine.ts`):** regras `R1–R7 + R1-resgate-v1` sem `eval()`, retornando `atende | nao_atende | faltam_dados`.
6. **Verificador Formal (`verifier.ts`):** invariantes `V1–V7` (incluindo `V4` conservação numérica) e abstenção em `/fila` (`ENC-XXXXXX`).

A estratégia **Dual-Corpus** isola `docs-fiction/` (24 itens, cenário controlado do Desafio 07) de `corpus/documents.json` (13 fontes oficiais reais, 19 trechos em 4 pilares).

## 4. Avaliação e Resultados
Ver tabela completa em [tables/ablation-results.md](./tables/ablation-results.md) e relatório automatizado em `eval/resultados/latest.md`.

## 5. Limitações e Ameaças à Validade
- Gabarito interno (`30` casos) sobre corpus fictício; `eval/blind-set.json` aguarda preenchimento externo para quebrar circularidade.
- Execução principal realizada em modo determinístico offline (sem `LLM_API_KEY` ativa).
- A métrica automática de citação verifica presença do identificador esperado, não *entailment* completo de cada sentença.
- A fila humana `/fila` é simulada no escopo do hackathon.

## 6. Ética, Privacidade e Uso de IA
Detalhados em `AI_USE.md`, `LICENSES.md` (0 pacotes copyleft em 63 auditados) e `docs/AUDITORIA_SEGURANCA.md`.

## 7. Conclusão e Disponibilidade
Código-fonte, dados fictícios, suíte de testes (`101/101` em `15` suítes ativas) e scripts de ablação estão disponíveis sob licença MIT em `https://github.com/luscaalvespereira/LEXORA-Compliance`.
