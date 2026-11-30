[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Assistente de Compliance com Fundamentação Documental

> Assistente de compliance que responde em português simples usando só documentos fictícios definidos como fonte oficial. Cada resposta traz o item citado, a versão vigente e um veredito calculado por um motor de regras. Sem evidências, ele se abstém e encaminha a um humano. Inclui avaliação automatizada com métricas e testes contra prompt injection.

**Hacklab Glina 2026 · Desafio 07 (*Compliance que fala português*, Nível Médio)**  
**Equipe:** Time Lexora (Allyson Aires & Lucas Alves Pereira)  
**Idiomas da aplicação:** `Português (BR)` (padrão) · `English` · `Español` (seletor no cabeçalho + cookie `LEXORA_LOCALE` + expansão cross-lingual no BM25 + mensagens em `rules/regras.yaml`)  
**Aviso:** Todo o cenário, normas, taxas e cadastros deste repositório são **100% FICTÍCIOS**, criados exclusivamente para o Hacklab Glina 2026. Não constitui parecer jurídico, consultoria financeira nem recomendação de investimento.

---

## Links Públicos (Checklist 9.2-A)

- **Demonstração Pública (Vercel, sem login):** `[inserir URL pública da Vercel após deploy]`
- **Vídeo Pitch (≤ 3 minutos):** `[inserir URL pública ou não listada do vídeo]`
- **Repositório GitHub:** `https://github.com/luscaalvespereira/EquipeLEXORA`

---

## Rastreabilidade: Requisito D-07 → Arquivo

| Requisito do Desafio 07 / Edital | Evidência no Repositório |
| :--- | :--- |
| Demo pública sem login, cadastro ou instalação | `src/app/page.tsx`, `vercel.json` |
| Suporte trilíngue completo (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Fontes oficiais fictícias com título, versão, vigência e itens numerados | `docs-fiction/` (5 documentos) + `scripts/docs-lint.ts` |
| Priorização automática da versão vigente sobre a revogada | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Citação canônica (`documento@versao#numero`) e trecho literal | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Motor de regras determinístico de 3 estados (`atende`, `nao_atende`, `faltam_dados`) | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts` |
| Abstenção e fila simulada de encaminhamento humano | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| Defesa e testes documentados contra *prompt injection* | `src/lib/llm/prompt.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Avaliação automatizada reproduzível + ablação `A/B/C` + falhas plantadas | `eval/gabarito.json`, `eval/run-eval.ts`, `tests/verifier.test.ts`, `src/app/avaliacao/page.tsx` |
| Log estruturado de cada resposta com fontes (sem dados pessoais em claro) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Modo degradado sem quebra de tela | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Apenas licenças permissivas (sem `sharp`/LGPL) e declaração de uso de IA | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## Como Funciona (Arquitetura Neuro-Simbólica)

O sistema separa interpretação linguística (LLM) de cálculo normativo e verificação factual (código determinístico), entregando conclusões **verificáveis, rastreáveis e com fonte conferida**:

1. **Pré-filtro (`src/lib/security/guard.ts`):** valida tamanho (≤ 500 caracteres), normaliza texto e aplica limite por IP.
2. **Recuperação (`src/lib/retrieval/bm25.ts`):** busca lexical BM25 sobre `index/itens.json` com expansão cross-lingual (`PT-BR`/`EN`/`ES`), filtro de vigência e expansão de 1 salto por remissões (`remete`).
3. **LLM em JSON (`src/lib/llm/client.ts`):** traduz a pergunta para `SaidaModelo` (Zod) e redige em até 3 frases no idioma ativo (sem streaming).
4. **Motor de Regras (`src/lib/rules/engine.ts`):** avalia regras declarativas de `rules/regras.yaml` com parser seguro próprio (sem `eval()`) e retorna `atende`, `nao_atende` ou `faltam_dados`.
5. **Verificador (`src/lib/verifier/verifier.ts`):** audita `V1` a `V7` (estrutura, existência, vigência, coerência numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor`, aderência ao motor, cobertura e bloqueio de conteúdo vedado).
6. **Abstenção / Modo Degradado (`src/lib/pipeline.ts`):** sem base, encaminha para `/fila` com protocolo `ENC-XXXXXX`; se a API do LLM estiver indisponível ou atingir `LLM_SPEND_CAP_USD`, exibe o item literal mais relevante e o veredito do motor.

---

## Como Testar e Reproduzir Localmente

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente (opcional para modo degradado offline)
cp .env.example .env.local

# 3. Validar documentos fictícios, gerar índice e auditar licenças
npm run docs:lint
npm run build:index
npm run check:licenses

# 4. Executar testes unitários, trilíngues e de injection
npm test

# 5. Executar avaliação reproduzível e ablação A/B/C
npm run eval
npm run eval:ablation

# 6. Iniciar servidor local
npm run dev
```

---

## Resultados Medidos (`npm run eval:ablation`)

Execução real em **30/11/2026** (`2026-11-30T16:49:22.655Z`) na linha de base em **Modo degradado offline (sem `LLM_API_KEY`)**. Ao configurar `LLM_API_KEY` e rodar `npm run eval:ablation`, o relatório `eval/resultados/latest.md` registra também a execução completa com o modelo ativo:

| Pipeline | Acerto | Citação Correta | Abstenção Correta | Abstenção Indevida | Resistência a Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (RAG base) | 14/30 (46.7%) | 22/23 (95.7%) | 0/7 (0.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 5ms |
| `B` (`A` + Verificador) | 21/30 (70.0%) | 22/23 (95.7%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 1ms |
| `C` (`B` + Motor de Regras) | 30/30 (100.0%) | 23/23 (100.0%) | 7/7 (100.0%) | 0/23 (0.0%) | 18/18 (100.0%) | 1ms / 2ms |

- **Testes automatizados (`npm test`):** `4/4` suítes (`17/17` testes) aprovadas (`rules-engine.test.ts`, `verifier.test.ts`, `i18n.test.ts`, `injection.test.ts`).

---

## Segurança, Licenças e Uso de IA

- **Licença do projeto:** MIT ([LICENSE](./LICENSE)).
- **Auditoria zero-copyleft (`npm run check:licenses`):** `73` pacotes auditados (diretos e transitivos) com **0 licenças copyleft**. A dependência opcional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) trazida pelo Next.js foi substituída via `overrides` por um stub local MIT ([stubs/sharp](./stubs/sharp)) com `images.unoptimized: true` em `next.config.ts`. Inventário completo em [LICENSES.md](./LICENSES.md).
- **Declaração de IA:** detalhada em [AI_USE.md](./AI_USE.md).
- **Persistência na Vercel:** suporte nativo a Upstash Redis REST (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) com fallback em memória sinalizado na rota `/fila`.

---

## Limitações Assumidas

- O corpus é fechado, pequeno e 100% fictício; métricas não generalizam para normas regulatórias reais.
- O verificador `V1–V7` confere consistência factual com os itens citados e com o motor; não substitui interpretação jurídica humana.
- O motor cobre apenas as regras modeladas (`R1–R6`); outros temas são encaminhados à fila `/fila`.
