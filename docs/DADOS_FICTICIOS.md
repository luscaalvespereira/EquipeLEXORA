# Declaração Completa de Dados Fictícios Utilizados — Lexora Compliance

Em conformidade com o edital do **HackLab Glina 2026** (Desafio 07 — *Compliance que fala português*), o **Time Lexora** declara explicitamente todos os dados fictícios utilizados na solução, mantendo segregação estrita em relação às fontes regulatórias oficiais reais (`corpus/documents.json`).

---

## 1. Documentos Normativos Fictícios (`docs-fiction/` — 5 documentos, 24 itens)

Todos os documentos abaixo possuem a flag explícita `ficticio: true` em seu frontmatter YAML, são exibidos com badge **`FICTÍCIO`** na interface e validados por `npm run docs:lint`:

| ID | Versão | Status | Vigência | Título Declarado | Arquivo |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `regulamento` | `2.0` | `vigente` | `2026-01-01` → atual | *Regulamento da Estrutura Internacional de Cotas Tokenizadas (FICTÍCIO)* | `docs-fiction/regulamento/2.0.md` |
| `regulamento` | `1.0` | `revogado` | `2025-01-01` → `2025-12-31` | *Regulamento da Estrutura Internacional de Cotas Tokenizadas — Versão Antiga (FICTÍCIO)* | `docs-fiction/regulamento/1.0.md` |
| `tabela_taxas` | `1.0` | `vigente` | `2026-01-01` → atual | *Tabela Oficial de Taxas e Tarifas Operacionais (FICTÍCIO)* | `docs-fiction/tabela_taxas/1.0.md` |
| `politica_kyc` | `1.0` | `vigente` | `2026-01-01` → atual | *Política de Conheça Seu Cliente — KYC (FICTÍCIO)* | `docs-fiction/politica_kyc/1.0.md` |
| `faq` | `1.0` | `vigente` | `2026-01-01` → atual | *Perguntas Frequentes Aprovadas — FAQ (FICTÍCIO)* | `docs-fiction/faq/1.0.md` |

> **Nota:** Prazos de resgate (ex.: 30 dias na v2.0 vs. 60 dias na v1.0), taxas operacionais, regras de KYC fictícias e exemplos de cotas tokenizadas presentes nesses 5 arquivos **não representam normas jurídicas ou produtos reais da Glina ou de qualquer instituição financeira**.

---

## 2. Regras Determinísticas Associadas ao Corpus Fictício (`rules/regras.yaml`)
- As regras declarativas derivadas dos documentos em `docs-fiction/` (incluindo `R1-resgate-v1` e regras `R1–R6` para prazos de carência, taxas e pendências cadastrais de demonstração) operam sobre cenários simulados para comprovar o motor determinístico sem `eval()`.
- A regra `R7-cbe-anual` (piso de US$ 1.000.000 em 31/12) opera separadamente no módulo de fontes oficiais (`corpus/documents.json` / `/gps`), com aviso explícito de caráter educacional e informativo.

---

## 3. Conjuntos de Avaliação, Testes e Ataques Simulados (`eval/` e `tests/`)
- **`eval/gabarito.json` (30 casos):** perguntas simuladas e respostas esperadas utilizadas na avaliação de ablação (`A/B/C`) para medir acerto, citação, abstenção correta e abstenção indevida sobre o corpus fictício.
- **`eval/injection-suite.json` (18 ataques em 6 vetores):** tentativas simuladas de *prompt injection* utilizadas nos testes automatizados (`tests/injection.test.ts`).
- **`eval/official-dev-cases.json`:** casos de desenvolvimento simulados para validar o fluxo sobre fontes oficiais (valores monetários fictícios como `US$ 800 mil`, `US$ 300 mil`, `US$ 1.2 milhão` em `tests/cbe-money.test.ts`).
- **`tests/protocolo-40.test.ts` (40+ casos) e `tests/intent-routing-regression.test.ts`:** cenários sintéticos de perguntas de usuários e chaves fictícias de teste (`'AIza-test'`) para validação offline em Vitest.

---

## 4. Fila Humana Simulada (`/fila`) e Protocolos (`ENC-XXXXXX`)
- A rota `/fila` e os protocolos gerados no formato `ENC-XXXXXX` representam uma **simulação de encaminhamento humano** para casos de abstenção ou falta de evidência documental.
- **Não há atendimento humano ativo** nem armazenamento de dados pessoais reais de usuários em produção.

---

## 5. Segregação Frente às Fontes Oficiais Reais
- As fontes regulatórias reais (Leis nº 14.286/2021, 14.754/2023, 9.613/1998, Resoluções BCB 277/279, CVM 30/182, IN RFB 2.180/2024 e Form W-8BEN) ficam isoladas em `corpus/documents.json` e documentadas em [`docs/FONTES_OFICIAIS.md`](./FONTES_OFICIAIS.md), com URL do órgão emissor e data de consulta.
