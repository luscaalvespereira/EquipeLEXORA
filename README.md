[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Assistente de Compliance com Fundamentação Documental

> Assistente de orientação regulatória para pessoas físicas brasileiras que estudam investir no exterior. Separa fontes oficiais reais de cenários fictícios da demonstração, mostra referências verificáveis e pede dados complementares quando necessários. O encaminhamento é uma simulação, sem atendimento humano ativo.

**Hacklab Glina 2026 · Desafio 07 (*Compliance que fala português*, Nível Médio)**  
**Equipe:** Time Lexora (Lucas Alves Pereira & Allyson Aires)  
**Base unificada (`v0.3.0`):** contribuições de `EquipeLEXORA` (Next.js, motor `R1–R6`, verificador `V1–V7`, fila simulada `/fila`, avaliação `A/B/C`) e `Lexora-AI` (GPS `/gps`, biblioteca `/documentos`, métricas e ingestão Python via `pypdf`). A extensão atual adiciona fontes oficiais e a regra `R7-cbe-anual`. Ver [arquitetura](./docs/ARQUITETURA_UNIFICADA.md).
**Idiomas da aplicação:** `Português (BR)` (padrão) · `English` · `Español` (seletor no cabeçalho + cookie `LEXORA_LOCALE` + expansão cross-lingual no BM25 + mensagens em `rules/regras.yaml`)  
**Aviso:** `docs-fiction/` contém apenas normas e taxas **fictícias**. `corpus/documents.json` contém dispositivos originais curtos de fontes **oficiais reais**, com artigo, URL e data de consulta; um trecho editorial da IN RFB está identificado como resumo. Consulte o texto integral antes de aplicar uma regra. O assistente não emite parecer jurídico, autorização de operação ou recomendação de investimento.

## Evolução regulatória em desenvolvimento

- Fontes institucionais em `corpus/documents.json`, distribuídas pelos pilares documentação, câmbio, estruturas e fiscal. A interface distingue trechos originais, resumo editorial e simulações, e abre a fonte original.
- Ingestão Python de PDF/TXT gera o mesmo contrato consumido pelo gerador do índice Next.js; o teste `npm run test:integration` verifica recuperação e citação de um PDF com página e URL.
- O GPS inclui percurso inicial para investir nos Estados Unidos, com residência fiscal, modalidade e dados opcionais para avaliar a CBE anual. A regra determinística `R7-cbe-anual` só é aplicada à data-base de 31 de dezembro quando os dados são fornecidos.
- Perguntas reais usam recuperação BM25 sobre fontes oficiais e, quando `LLM_API_KEY` está configurada, geração estruturada sujeita a V1–V7 e citação restrita aos trechos recuperados. Sem chave ou em caso de reprovação, a resposta documental determinística permanece disponível.
- A rota `/api/queue` exige `LEXORA_ADMIN_TOKEN`; a página `/fila` mostra apenas o aviso de simulação. Perguntas não são armazenadas nos registros da demonstração.
- Casos oficiais de desenvolvimento em `eval/official-dev-cases.json`; conjunto independente em `eval/blind-set.json` ainda aguarda perguntas externas. Ver [validação](./docs/VALIDACAO.md) e [fontes](./docs/FONTES_OFICIAIS.md).

Execute `npm run docs:lint`, `npm run build:index`, `npm test` e `npm run build` antes da entrega. O Python é uma ferramenta offline, não uma função de produção da Vercel. Avaliações A/B/C fictícias permanecem registradas sem nova execução nesta atualização.

---

## Links Públicos (Checklist 9.2-A)

- **Demonstração Pública (Vercel, sem login):** `[inserir URL pública da Vercel após deploy]`
- **Vídeo Pitch (≤ 3 minutos):** `[inserir URL pública ou não listada do vídeo]`
- **Repositório GitHub:** `https://github.com/luscaalvespereira/EquipeLEXORA`

---

## Rastreabilidade: Requisito D-07 → Arquivo

| Requisito do Desafio 07 / Edital | Evidência no Repositório |
| :--- | :--- |
| Demo pública sem login, cadastro ou instalação | `src/app/page.tsx`, `src/app/gps/page.tsx`, `vercel.json` |
| Suporte trilíngue completo (`pt-BR`, `en`, `es`) | `src/lib/i18n.ts`, `src/components/AppShell.tsx`, `src/components/LanguageSwitcher.tsx`, `tests/i18n.test.ts` |
| Fontes oficiais fictícias com título, versão, vigência e busca | `docs-fiction/` (5 documentos, 24 itens), `scripts/docs-lint.ts`, `src/components/DocumentsExplorer.tsx` |
| Ingestão offline opcional de PDFs normativos (`pypdf` BSD-3-Clause) | `python/ingest.py`, `python/lexora_offline/ingest.py`, `pyproject.toml` |
| Priorização automática da versão vigente sobre a revogada | `docs-fiction/regulamento/1.0.md`, `2.0.md`, `src/lib/retrieval/bm25.ts`, `src/lib/verifier/verifier.ts` (`V3`) |
| Citação canônica (`documento@versao#numero`) e trecho literal | `src/lib/types.ts`, `src/components/CitationCard.tsx`, `src/app/documentos/page.tsx` |
| Motor de regras determinístico de 3 estados + GPS Regulatório | `rules/regras.yaml`, `src/lib/rules/parser.ts`, `src/lib/rules/engine.ts`, `src/components/GpsWizard.tsx` |
| Abstenção e fila simulada de encaminhamento humano | `src/lib/verifier/verifier.ts`, `src/lib/logging/auditLog.ts`, `src/app/fila/page.tsx` |
| Proteção HTTP (8 KB / `413`, `x-lexora-eval-token` / `403`, rate limit) e *prompt injection* | `src/app/api/ask/route.ts`, `src/lib/security/guard.ts`, `eval/injection-suite.json`, `tests/injection.test.ts` |
| Avaliação automatizada (`A/B/C`, `Recall@5`, `MRR@5`, Wilson 95%) | `src/lib/metrics.ts`, `eval/gabarito.json`, `eval/run-eval.ts`, `python/evaluate.py`, `src/app/avaliacao/page.tsx` |
| Log estruturado de cada resposta com fontes (sem dados pessoais em claro) | `src/lib/logging/auditLog.ts`, `src/lib/storage/store.ts` |
| Modo degradado sem quebra de tela | `src/lib/llm/client.ts`, `src/lib/pipeline.ts` |
| Apenas licenças permissivas (sem `sharp`/LGPL) e declaração de IA | `LICENSE`, `LICENSES.md`, `AI_USE.md`, `stubs/sharp/`, `scripts/check-licenses.ts` |

---

## Como Funciona (Arquitetura Neuro-Simbólica)

O sistema separa interpretação linguística (LLM) de cálculo normativo e verificação factual (código determinístico), entregando conclusões **verificáveis, rastreáveis e com fonte conferida**:

1. **Pré-filtro e Blindagem HTTP (`src/app/api/ask/route.ts`, `src/lib/security/guard.ts`):** aplica teto de 8 KB no payload (`HTTP 413`), exige `x-lexora-eval-token` para modos de ablação `A/B` (`HTTP 403`), valida pergunta ≤ 500 caracteres e aplica limite por IP e teto de gasto (`LLM_SPEND_CAP_USD`).
2. **Recuperação (`src/lib/retrieval/bm25.ts`):** busca lexical BM25 sobre `index/itens.json` com stemmer leve PT, expansão cross-lingual (`PT-BR`/`EN`/`ES`), filtro de vigência e expansão de 1 salto por remissões (`remete`).
3. **LLM em JSON (`src/lib/llm/client.ts`):** traduz a pergunta para `SaidaModelo` (Zod) e redige em até 3 frases no idioma ativo (sem streaming).
4. **Motor de Regras (`src/lib/rules/engine.ts`):** avalia regras declarativas (`rules/regras.yaml`) com parser seguro próprio (sem `eval()`) e retorna `atende`, `nao_atende` ou `faltam_dados` — também acessível no fluxo guiado `/gps`.
5. **Verificador (`src/lib/verifier/verifier.ts`):** audita `V1` a `V7` (estrutura, existência, vigência, coerência numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor`, aderência ao motor, cobertura e bloqueio de conteúdo vedado).
6. **Abstenção / Modo Degradado (`src/lib/pipeline.ts`):** sem base, encaminha para `/fila` com protocolo `ENC-XXXXXX`; se a API do LLM estiver indisponível ou atingir `LLM_SPEND_CAP_USD`, exibe o item literal mais relevante e o veredito do motor.

---

## Como Testar e Reproduzir Localmente

```bash
# 1. Instalar dependências Node.js
npm install

# 2. Configurar variáveis de ambiente (opcional para modo degradado offline)
cp .env.example .env.local

# 3. Validar documentos fictícios, gerar índice, tipagem e auditar licenças
npm run docs:lint
npm run build:index
npm run typecheck
npm run check:licenses

# 4. Executar testes TypeScript, API HTTP, métricas, i18n e injection
npm test

# 5. Executar avaliação reproduzível e ablação A/B/C
npm run eval:ablation

# 6. Pipeline Python offline (avaliação e ingestão de PDFs com uv/pypdf)
python -m unittest discover -s python/tests -p "test_evaluate.py" -v
# Opcional para testar/rodar ingestão PDF com pypdf==7.2.0:
# uv sync && uv run python -m unittest discover -s python/tests -v

# 7. Iniciar servidor local
npm run dev
```

---

## Resultados Medidos (`npm run eval:ablation`)

Execução real em **30/11/2026** (`2026-11-30T20:37:47.889Z`) na linha de base em **Modo degradado offline (sem `LLM_API_KEY`)**:

| Pipeline | Acerto (Wilson 95%) | Citação Correta (Wilson 95%) | Abstenção Correta | Abstenção Indevida | Recall@5 | MRR@5 | Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (RAG base) | 14/30 (46.7%) `[30.2%, 63.9%]` | 22/23 (95.7%) `[79.0%, 99.2%]` | 0/7 (0.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 5ms |
| `B` (`A` + Verificador) | 21/30 (70.0%) `[52.1%, 83.3%]` | 22/23 (95.7%) `[79.0%, 99.2%]` | 7/7 (100.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 1ms |
| `C` (`B` + Motor de Regras) | 30/30 (100.0%) `[88.6%, 100.0%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 87.0% | 0.578 | 18/18 (100.0%) | 1ms / 2ms |

- **Testes Node/Vitest (`npm test`):** `5/5` suítes (`21/21` testes) aprovadas (`rules-engine.test.ts`, `verifier.test.ts`, `i18n.test.ts`, `injection.test.ts`, `api-and-metrics.test.ts`).
- **Testes Python offline de estatística (`test_evaluate.py`):** `3/3` testes aprovados; suíte PDF (`test_ingest.py`) preparada para execução isolada com `uv sync` (`pypdf==7.2.0`).

---

## Segurança, Licenças e Uso de IA

- **Licença do projeto:** MIT ([LICENSE](./LICENSE)).
- **Auditoria zero-copyleft (`npm run check:licenses`):** `63` pacotes inspecionados (diretos e transitivos) com **0 licenças copyleft**. A dependência opcional `sharp`/`@img/sharp-win32-arm64` (`LGPL-3.0-or-later`) trazida pelo Next.js foi substituída via `overrides` por um stub local MIT ([stubs/sharp](./stubs/sharp)) com `images.unoptimized: true` em `next.config.ts`. Inventário completo em [LICENSES.md](./LICENSES.md).
- **Segurança de dependências (`npm audit`):** `0` vulnerabilidades em `66` pacotes auditados (`zod@^4.6.7`, `vitest@^5.1.2`, `next@^16.4.6`).
- **Declaração de IA:** detalhada em [AI_USE.md](./AI_USE.md).
- **Persistência na Vercel:** suporte nativo a Upstash Redis REST (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) com fallback em memória sinalizado na rota `/fila`.

---

## Limitações Assumidas

- O corpus oficial é pequeno e curado; as métricas A/B/C históricas medem apenas o corpus fictício e não generalizam para legislação real.
- O verificador `V1–V7` confere consistência factual com os itens citados e com o motor; não substitui interpretação jurídica humana.
- O motor oficial cobre apenas `R7-cbe-anual`; temas sem base suficiente geram abstenção e a fila `/fila` é apenas simulada.
