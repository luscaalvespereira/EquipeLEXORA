# Transcrição dos Slides — Deck de Apresentação (3 Minutos) — Lexora Compliance

**Evento:** HackLab Glina 2026 · Desafio 07 (*Compliance que fala português*)  
**Equipe:** Time Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)  
**Objeto estruturado correspondente:** [`docs/pitch-deck.json`](./pitch-deck.json)

---

## Slide 1 — Capa (`0:00 – 0:10`)
- **Título:** Lexora Compliance
- **Subtítulo:** Assistente Neuro-Simbólico de Compliance com Fundamentação Documental
- **Metadados:** HackLab Glina 2026 · Desafio 07 (Nível Médio) · Time Lexora (`kpp2xz4uz6`)
- **Links:** `https://equipe-lexora.vercel.app/` · `https://github.com/luscaalvespereira/LEXORA-Compliance`

---

## Slide 2 — O Desafio (Desafio 07) e o Problema (`0:10 – 0:30`)
- **Título:** Desafio 07: Compliance que Fala Português
- **Pontos-chave:**
  - Traduzir normas complexas para linguagem simples sem perder precisão técnica;
  - Em compliance financeiro, uma resposta confiante e errada custa mais caro do que nenhuma resposta;
  - Chatbots comuns alucinam artigos, misturam versões **revogadas** e **vigentes**, erram cálculos e cedem a *prompt injection*.

---

## Slide 3 — Por Que a Solução é Importante (`0:30 – 1:00`)
- **Título:** Por Que Resolver Compliance com Arquitetura Neuro-Simbólica?
- **Pontos-chave:**
  - **Segurança Decisória:** impede que investidores e equipes tomem decisões baseadas em alucinações sobre prazos ou limites regulatórios (ex.: piso de US$ 1M da CBE anual);
  - **Rastreabilidade & Auditoria:** cada afirmação aponta documento, versão, item literal e o motivo no painel *"Por que respondi isso?"*;
  - **Humildade Epistêmica (Abstenção Segura):** sem evidência, o sistema não inventa — encaminha com protocolo para revisão humana simulada (`/fila`);
  - **Acessibilidade Linguística:** português simples (ISO 24495-1), glossário da Lina e suporte trilíngue (`PT-BR`, `EN`, `ES`).

---

## Slide 4 — A Solução: Arquitetura Híbrida (`1:00 – 1:45`)
- **Título:** Separar Linguagem (Neural) de Verdade Normativa (Simbólica)
- **Fluxo:**
  1. **Guarda HTTP & Anti-Injection** (`8 KB`, rate limit, bloqueio de recomendação financeira);
  2. **Recuperação BM25 Cross-Lingual** (`PT-BR` / `EN` / `ES` + filtro de vigência + remissões);
  3. **LLM Estruturada (`gpt-4.1-mini` / Zod `SaidaModelo`)** *(com fallback determinístico instantâneo)*;
  4. **Motor AST Determinístico (`R1–R7` + `R1-resgate-v1`)** *(sem `eval()`)*;
  5. **Verificador Formal (`V1–V7`)** *(auditoria numérica e de citação)*;
  6. **Abstenção / Fila Simulada (`/fila`)**.

---

## Slide 5 — Dual-Corpus, Compliance Skills e Demo (`1:45 – 2:20`)
- **Título:** Transparência Documental na Prática
- **Pontos-chave:**
  - **18 documentos / 43 itens** com segregação explícita:
    - **Corpus Fictício (`docs-fiction/`):** 5 documentos / 24 itens (badge `FICTÍCIO`);
    - **Fontes Oficiais Reais (`corpus/documents.json`):** 13 documentos (Leis 14.286/2021, 14.754/2023, 9.613/1998, Resoluções BCB 277/279, CVM 30/182, IN RFB 2.180/2024, Form W-8BEN).
  - **6 Compliance Skills modulares** carregadas sob demanda (*Progressive Disclosure*);
  - **Rotas públicas sem login:** `/` (Chat), `/gps` (Jornada EUA + CBE), `/documentos`, `/fila` e `/avaliacao`.

---

## Slide 6 — Evidências Reprodutíveis (`2:20 – 2:45`)
- **Título:** Prova Empírica (`npm run eval:ablation` & `npm test`)
- **Ablação A/B/C:**
  - Pipeline A (RAG Base): `16/30` (`53,3%`)
  - Pipeline B (RAG + `V1–V7`): `21/30` (`70,0%`)
  - Pipeline C (Completo: BM25 + `R1–R7` + `V1–V7`): **`30/30` (`100,0%`)**
- **Métricas complementares:** `23/23` citações válidas · `7/7` abstenções corretas · `0` abstenções indevidas · `110` testes aprovados (`1` skipped) · `18/18` ataques de *prompt injection* bloqueados · `0` licenças copyleft.

---

## Slide 7 — Limites, Declarações e Fechamento (`2:45 – 3:00`)
- **Título:** Governança, Limites Claros e Auditoria Aberta
- **Pontos-chave:**
  - Caráter **técnico, científico, informacional e educacional** (não substitui parecer jurídico nem consultoria de investimento);
  - Fila `/fila` simulada;
  - Documentação completa aberta no GitHub (`AI_USE.md`, `docs/DADOS_FICTICIOS.md`, `docs/RESUMO_EXECUTIVO.md`).
