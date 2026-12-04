# Resumo Executivo — Lexora Compliance (HackLab Glina 2026 · Desafio 07)

**Projeto:** Lexora Compliance (`v0.3.0`)  
**Desafio:** Desafio 07 — *Compliance que fala português* (Nível Médio)  
**Equipe:** Time Lexora (`kpp2xz4uz6`) — Lucas Alves Pereira & Allyson Aires Pimentel da Silva  
**Demo Pública (sem login):** https://equipe-lexora.vercel.app/  
**Repositório Público:** https://github.com/luscaalvespereira/LEXORA-Compliance  

---

## 1. Problema
Em conformidade financeira e regulatória, uma resposta confiante e errada custa muito mais caro do que nenhuma resposta. Chatbots puramente baseados em LLM tendem a:
- Alucinar artigos ou misturar normas revogadas com normas vigentes;
- Errar cálculos de prazos de carência, taxas e limites em moeda estrangeira;
- Ceder a ataques de *prompt injection*;
- Responder em "juridiquês" opaco, sem trilha auditável nem abstenção segura quando não há base documental.

---

## 2. Solução: Arquitetura Neuro-Simbólica
O **Lexora Compliance** separa a **fluidez linguística** (camada neural opcional em JSON estruturado `SaidaModelo` via Zod) da **verdade normativa, dos cálculos e da auditoria** (camada simbólica determinística em TypeScript):

1. **Dual-Corpus Segregado (18 documentos / 43 itens):** separa com total transparência o corpus **fictício** de demonstração (`docs-fiction/`, 5 documentos / 24 itens) das fontes **oficiais reais** (`corpus/documents.json`, 13 documentos de referência — Leis nº 14.286/2021, 14.754/2023, 9.613/1998, Resoluções BCB 277/279, CVM 30/182, IN RFB 2.180/2024 e Form W-8BEN), priorizando automaticamente a versão vigente sobre a revogada.
2. **Compliance Skills com Carregamento Progressivo (*Progressive Disclosure*):** 6 habilidades regulatórias modulares (`cambio-lei-14286`, `tributacao-lei-14754`, `cbe-bcb-279`, `kyc-pld-3978`, `estruturas-bdr-w8ben` e `suitability-cvm-30`) carregadas sob demanda e expostas na trilha *"Por que respondi isso?"*.
3. **Recuperação Lexical BM25 + Expansão Cross-Lingual (`PT-BR` / `EN` / `ES`):** busca sobre `index/itens.json` com stemmer leve em português, filtro de vigência e expansão de 1 salto por remissões (`remete`).
4. **Motor de Regras Determinístico (`R1–R7` + `R1-resgate-v1`):** parser AST próprio (sem `eval()`) que avalia regras declarativas (`rules/regras.yaml`) e retorna 3 estados (`atende`, `nao_atende`, `faltam_dados`), incluindo soma automática em USD contra o piso de US$ 1.000.000 da CBE anual (`R7-cbe-anual`) e fluxo guiado em `/gps`.
5. **Verificador Formal (`V1–V7`):** audita estrutura, existência da citação, vigência, coerência numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor`, aderência ao motor, cobertura e bloqueio de conteúdo vedado (sem recomendação de ativos ou promessa de retorno).
6. **Abstenção Segura & Modo Degradado Autônomo:** sem evidência suficiente, encaminha para a fila simulada `/fila` com protocolo `ENC-XXXXXX`; sem `LLM_API_KEY` ou em caso de indisponibilidade/limite de gasto (`LLM_SPEND_CAP_USD`), opera em modo determinístico offline em `1–2 ms` a custo `R$ 0,00`.

---

## 3. Resultados Medidos e Segurança
- **Testes automatizados (`npm test`):** **15 suítes aprovadas (1 skipped de integração Python), 110 testes aprovados e 1 skipped (111 total)**, cobrindo o protocolo de 40 casos, roteamento conversacional híbrido, memória de sessão, valores USD na CBE, i18n trilíngue, 6 Compliance Skills e API HTTP.
- **Avaliação de Ablação (`npm run eval:ablation`):**
  - Pipeline A (RAG base): `15/30` (`50,0%`)
  - Pipeline B (RAG + Verificador `V1–V7`): `21/30` (`70,0%`)
  - Pipeline C (Completo: BM25 + Motor `R1–R7` + Verificador `V1–V7`): **`30/30` (`100,0%`)**, com `23/23` citações válidas, `7/7` abstenções corretas e `0/23` abstenções indevidas.
- **Segurança & Defesa contra Prompt Injection:** `18/18` ataques em 6 vetores neutralizados (`tests/injection.test.ts`), payload limitado a `8 KB` (`HTTP 413`), token `x-lexora-eval-token` para modos `A/B` (`HTTP 403`), `LEXORA_ADMIN_TOKEN` com `timingSafeEqual` em `/api/queue` (`HTTP 403`), rate limit por IP (`HTTP 429`) e cabeçalhos HTTP de segurança (`HSTS`, `X-Frame-Options: DENY`, `Permissions-Policy`, `CSP`).
- **Licenças (`npm run check:licenses`):** 0 licenças copyleft (stub MIT em `stubs/sharp/`).

---

## 4. Limites Declarados
- Caráter **técnico, científico, informacional e educacional**: não emite parecer jurídico, autorização de operação ou recomendação de investimento.
- O encaminhamento em `/fila` é uma **simulação** de triagem humana, sem atendimento humano ativo.
- O pipeline Python (`pypdf`, BSD-3-Clause) é ferramenta offline de ingestão e avaliação, não executado como função serverless na Vercel.
