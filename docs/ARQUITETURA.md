# Arquitetura Neuro-Simbólica — Lexora Compliance (`v0.4.0`)

O **Lexora Compliance** desacopla a interpretação linguística (camada neural opcional) da verdade normativa, dos cálculos de regras e da auditoria de citações (camada simbólica determinística).

---

## 1. Fluxo em 6 Estágios (`src/lib/pipeline.ts`)

```mermaid
flowchart TD
  U["Entrada do Usuário<br/>(Texto ≤ 500 chars | Áudio Web Speech · Zero Upload de Arquivos)"] --> G["1. Perímetro & Privacidade (guard.ts)<br/>8 KB HTTP 413 · 500 chars HTTP 400 · 20 req/min HTTP 429 · Máscara PII"]
  G --> R["2. Roteador Heurístico (intentRouter.ts)<br/>6 classes + Blindagens Silenciosas"]
  R --> B["3. Recuperação BM25 em Memória (bm25.ts)<br/>index/itens.json · k1=1,2 b=0,75 · Vigência + 1 salto"]
  B --> L["4. Camada de Linguagem Agnóstica (client.ts)<br/>Contrato Zod SaidaModelo · Groq/Gemini/OpenAI/Anthropic ou Modo Autônomo (1-2 ms)"]
  L --> E["5. Motor Determinístico AST (engine.ts / regras.yaml)<br/>Regras R1-R7 sem eval() · Atende / Não atende / Faltam dados"]
  E --> V["6. Verificador Formal (verifier.ts)<br/>Invariantes V1 a V7 (V4 Conservação Numérica)"]
  V -->|Aprovado| OK["Resposta em Português Simples (ISO 24495-1)<br/>Lina + Glossário + Legal Design + Painel Por que"]
  V -->|Reprovado / Omisso| ABS["Abstenção Fundamentada<br/>Protocolo ENC-XXXXXX na rota /fila"]
```

---

## 2. Compliance Skills com Carregamento Progressivo (*Progressive Disclosure*)

Em vez de empilhar múltiplos agentes pesados ou um prompt monolítico propenso a alucinação, o Lexora organiza os domínios regulatórios em **6 Compliance Skills declarativas** (`src/lib/skills/registry.ts`), seguindo o padrão em 3 camadas:

1. **Camada 1 — Descoberta leve:** apenas gatilhos curtos (`id`, `nome`, `pilar`, `gatilho`) sem inflar o contexto.
2. **Camada 2 — Escopo sob demanda:** carrega apenas as fontes oficiais permitidas para o domínio acionado (`suitability-cvm-30`, `cbe-bcb-279`, `tributacao-lei-14754`, `estruturas-bdr-w8ben`, `kyc-pld-3978`, `cambio-lei-14286`).
3. **Camada 3 — Execução determinística:** delega cálculos quantitativos (ex.: soma de ativos em USD na CBE), prazos e validações ao motor simbólico (`R1–R7`) e ao verificador `V1–V7`, exibindo a skill ativada diretamente no painel **"Por que respondi isso?" (`WhyPanel`)**.

---

## 3. Estratégia Dual-Corpus (Segregação Estrita)

- **Corpus Fictício Oficial (`docs-fiction/`, 5 documentos, 24 itens):** núcleo ativo do Desafio 07 (`regulamento@2.0`, `regulamento@1.0`, `tabela_taxas@1.0`, `politica_kyc@1.0`, `faq@1.0`). Todas as métricas de ablação (`eval/gabarito.json`) operam exclusivamente neste universo.
- **Extensão Regulatória Oficial (`corpus/documents.json`, 13 documentos reais / 19 trechos em 4 pilares):** módulo segregado e educativo (`src/lib/official.ts` + regra `R7-cbe-anual`) com leis brasileiras e normativos oficiais (Leis nº 14.286/2021, 14.754/2023, 9.613/1998, Resoluções BCB 277 e 279, CVM 30 e 182, IN RFB 2.180/2024 e Form W-8BEN).

---

## 4. Soberania Tecnológica e Modo Autônomo

- **100% funcional sem IA externa:** quando não há chave de API configurada (ou diante de timeout > 8s / teto `LLM_SPEND_CAP_USD`), o motor determinístico entrega o trecho literal da norma e o veredito calculado em **1–2 ms a custo R$ 0,00**.
- **BYOM (Bring Your Own Model) opcional:** suporta `groq`, `gemini`, `openai`, `anthropic` e `openai-compatible` via servidor ou configuração opcional de sessão, sempre subordinada ao Verificador Formal `V1–V7`.

---

## 5. Entradas Blindadas (Zero Upload de Arquivos) e Navegação Segura

- **Texto (≤ 500 chars):** aceita digitação e `Ctrl+C` / `Ctrl+V` textual com sanitização de delimitadores XML no servidor.
- **Áudio Trilíngue (`VoiceInput.tsx`):** Web Speech API nativa em `pt-BR`, `en-US` e `es-ES` (latência zero, custo zero).
- **Zero Upload de Arquivos / Imagens em Produção (Hardening Financeiro):** qualquer `<input type="file">`, envio de documentos ou colagem de imagens é intencionalmente bloqueado na interface pública (`cameraAndPrintInput: false`) para eliminar vetores de malware, arquivos polyglot e *prompt injection* visual em contexto financeiro.
- **Navegação Externa Segura (`SafeExternalLink.tsx`):** allowlist em 3 níveis (Glina institucional → Portais Governamentais Brasil/Mundo → Agência Brasil sem anúncios), política *Zero-Ad*, remoção de `utm_*`/`ref` e `rel="noopener noreferrer"`.

Consulte também [docs/ARQUITETURA_UNIFICADA.md](./ARQUITETURA_UNIFICADA.md) para o detalhamento do mapeamento de módulos internos.
