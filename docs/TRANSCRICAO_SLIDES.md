# Transcrição dos Slides — Deck de Apresentação Lexora Compliance

**Evento:** HackLab Glina 2026 · Desafio 07 (*Compliance que fala português*)  
**Equipe:** Time Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)

---

## Slide 1 — Capa
- **Título:** Lexora Compliance
- **Subtítulo:** Assistente Neuro-Simbólico de Compliance com Fundamentação Documental
- **Metadados:** HackLab Glina 2026 · Desafio 07 (Nível Médio) · Time Lexora (`kpp2xz4uz6`)
- **Links:** `https://equipe-lexora.vercel.app/` · `https://github.com/luscaalvespereira/LEXORA-Compliance`
- **Notas do apresentador:** Apresentação da equipe e posicionamento claro: compliance em português simples, auditável e sem alucinação.

---

## Slide 2 — O Problema
- **Título:** Por que chatbots comuns falham em Compliance?
- **Pontos-chave:**
  - Resposta confiante e errada gera risco regulatório maior do que a abstenção;
  - Alucinação de artigos e números inexistentes;
  - Confusão entre normas **revogadas** e normas **vigentes**;
  - Vulnerabilidade a *prompt injection* e ausência de trilha auditável.
- **Notas do apresentador:** Em finanças e regulação, não basta soar bem — é obrigatório provar de onde veio cada regra e cada cálculo.

---

## Slide 3 — A Solução: Arquitetura Neuro-Simbólica
- **Título:** Separar Linguagem (Neural) de Verdade Normativa (Simbólica)
- **Fluxo visual:**
  1. **Guarda HTTP & Anti-Injection** (`8 KB`, rate limit, tokens, bloqueio de conteúdo vedado)
  2. **Recuperação BM25 Cross-Lingual** (`PT-BR` / `EN` / `ES` + filtro de vigência + remissões)
  3. **LLM Estruturada em JSON (`SaidaModelo` / Zod)** *(opcional no servidor)*
  4. **Motor AST Determinístico (`R1–R7` + `R1-resgate-v1`)** *(sem `eval()`)*
  5. **Verificador Formal (`V1–V7`)** *(auditoria numérica e de citação)*
  6. **Abstenção / Modo Degradado** (`/fila` simulada ou fallback offline em `1–2 ms`)
- **Notas do apresentador:** Se a IA falhar, errar um número ou não houver chave configurada, o motor determinístico assume sem quebrar a tela.

---

## Slide 4 — Dual-Corpus e Compliance Skills
- **Título:** Transparência Documental e Carregamento Progressivo
- **Pontos-chave:**
  - **18 documentos / 43 itens** com separação explícita:
    - **Corpus Fictício (`docs-fiction/`):** 5 documentos / 24 itens para demonstração segura;
    - **Fontes Oficiais Reais (`corpus/documents.json`):** 13 documentos (Leis 14.286/2021, 14.754/2023, 9.613/1998, Resoluções BCB 277/279, CVM 30/182, IN RFB 2.180/2024, Form W-8BEN).
  - **6 Compliance Skills modulares:** `cambio-lei-14286`, `tributacao-lei-14754`, `cbe-bcb-279`, `kyc-pld-3978`, `estruturas-bdr-w8ben`, `suitability-cvm-30`.
- **Notas do apresentador:** O painel *"Por que respondi isso?"* mostra ao usuário exatamente qual skill e qual trecho fundamentaram a resposta.

---

## Slide 5 — Demonstração das Funcionalidades
- **Título:** Experiência Prática Sem Login
- **Pontos-chave:**
  - **Chat (`/`)**: veredito em 3 estados (`atende`, `nao_atende`, `faltam_dados`), citação canônica (`documento@versao#numero`) e glossário da Lina;
  - **GPS Regulatório (`/gps`)**: jornada guiada EUA + soma automática em USD para CBE anual (`R7-cbe-anual`, piso US$ 1M em 31/12);
  - **Biblioteca (`/documentos`)**: explorador com links externos seguros (`SafeExternalLink`);
  - **Fila Simulada (`/fila`)** & **Avaliação (`/avaliacao`)**: transparência total de abstenções e métricas.

---

## Slide 6 — Evidências Reprodutíveis
- **Título:** Prova Empírica (`npm run eval:ablation` & `npm test`)
- **Tabela de Ablação:**
  - Pipeline A (RAG Base): `15/30` (`50,0%`)
  - Pipeline B (RAG + Verificador `V1–V7`): `21/30` (`70,0%`)
  - Pipeline C (Completo: BM25 + Motor `R1–R7` + `V1–V7`): **`30/30` (`100,0%`)**
- **Métricas complementares:**
  - `23/23` citações válidas · `7/7` abstenções corretas · `0` abstenções indevidas
  - `110` testes aprovados (`1` skipped de integração Python) em `16` arquivos
  - `18/18` ataques de *prompt injection* neutralizados
  - `0` licenças copyleft (`npm run check:licenses`)

---

## Slide 7 — Limites, Uso de IA e Encerramento
- **Título:** Governança, Limites Claros e Próximos Passos
- **Pontos-chave:**
  - Caráter **técnico, científico, informacional e educacional** (não é parecer jurídico nem recomendação de investimento);
  - Fila `/fila` é uma **simulação** para triagem;
  - Declaração completa de uso de IA em `AI_USE.md` e documentação técnica em `docs/`.
- **Fechamento:** Obrigado! Repositório e demo disponíveis para teste imediato em aba anônima.
