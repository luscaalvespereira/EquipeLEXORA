[Português (BR)](./README.md) · [English](./README.en.md) · [Español](./README.es.md)

# Lexora Compliance — Assistente de Compliance com Fundamentação Documental

> **Demo Pública (abra e teste no navegador sem login):** https://equipe-lexora.vercel.app/  
> *(Rotas diretas: [`/` (Chat)](https://equipe-lexora.vercel.app/) · [`/gps` (GPS Regulatório)](https://equipe-lexora.vercel.app/gps) · [`/documentos`](https://equipe-lexora.vercel.app/documentos) · [`/fila`](https://equipe-lexora.vercel.app/fila) · [`/avaliacao`](https://equipe-lexora.vercel.app/avaliacao))*

> Assistente de caráter **técnico, científico, informacional e educacional** para orientação regulatória de pessoas físicas brasileiras que estudam investir no exterior. Separa fontes oficiais reais de cenários fictícios da demonstração, mostra referências verificáveis e pede dados complementares quando necessários. O encaminhamento é uma simulação, sem atendimento humano ativo.

**Hacklab Glina 2026 · Desafio 07 (*Compliance que fala português*, Nível Médio)**  
**Equipe:** Time Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)  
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

- **Demonstração Pública (Vercel, sem login):** `https://equipe-lexora.vercel.app/`
- **Vídeo Pitch (≤ 3 minutos):** `[inserir URL pública ou não listada do vídeo]`
- **Repositório GitHub:** `https://github.com/luscaalvespereira/LEXORA-Compliance`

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
| Protocolo completo de 40 casos + Compliance Skills (*Progressive Disclosure*) | `src/lib/skills/registry.ts`, `tests/protocolo-40.test.ts`, `tests/compliance-skills.test.ts`, `docs/PROTOCOLO_TESTES_40.md` |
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

Execução mais recente em **03/12/2026** (`eval/resultados/latest.md`) na linha de base em **Modo degradado offline (sem `LLM_API_KEY`)**:

| Pipeline | Acerto (Wilson 95%) | Citação Correta (Wilson 95%) | Abstenção Correta | Abstenção Indevida | Recall@5 | MRR@5 | Injection | Latência p50 / p95 |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` (RAG base) | 16/30 (53.3%) `[36.1%, 69.8%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 2/7 (28.6%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 9ms |
| `B` (`A` + Verificador) | 21/30 (70.0%) `[52.1%, 83.3%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |
| `C` (`B` + Motor de Regras) | 30/30 (100.0%) `[88.6%, 100.0%]` | 23/23 (100.0%) `[85.7%, 100.0%]` | 7/7 (100.0%) | 0/23 (0.0%) | 100.0% | 1.000 | 18/18 (100.0%) | 1ms / 2ms |

- **Testes Node/Vitest (`npm test`):** `15/15` suítes ativas (`110/110` testes aprovados; `1` integração Python opcional ignorada sem `.venv`).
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
- O motor cobre as regras modeladas (`R1–R7` + `R1-resgate-v1`, sendo `R7-cbe-anual` no módulo oficial); temas sem base suficiente geram abstenção, `eval/blind-set.json` aguarda preenchimento externo, e a fila `/fila` é simulada.


---

## Documentação Técnica, Apresentação e Auditoria (`docs/`)

- **[Documentação Técnica Consolidada (`docs/DOCUMENTACAO_TECNICA.md`)](./docs/DOCUMENTACAO_TECNICA.md)** *(o que faz, como testar, tecnologias, testes validados, limitações, dados fictícios e licenças de terceiros)*
- [Resumo Executivo do Projeto (`docs/RESUMO_EXECUTIVO.md`)](./docs/RESUMO_EXECUTIVO.md)
- [Transcrição da Demonstração ao Vivo (`docs/TRANSCRICAO_DEMO.md`)](./docs/TRANSCRICAO_DEMO.md)
- [Transcrição Completa do Pitch (`docs/TRANSCRICAO_PITCH.md`)](./docs/TRANSCRICAO_PITCH.md) e [Roteiro Cronometrado do Vídeo (`docs/ROTEIRO_VIDEO.md`)](./docs/ROTEIRO_VIDEO.md)
- [Transcrição dos Slides (`docs/TRANSCRICAO_SLIDES.md`)](./docs/TRANSCRICAO_SLIDES.md)
- [Declaração de Uso de Inteligência Artificial (`AI_USE.md`)](./AI_USE.md)
- [Declaração Completa de Dados Fictícios (`docs/DADOS_FICTICIOS.md`)](./docs/DADOS_FICTICIOS.md)
- [Arquitetura Neuro-Simbólica (`docs/ARQUITETURA.md`)](./docs/ARQUITETURA.md) e [Arquitetura Unificada (`docs/ARQUITETURA_UNIFICADA.md`)](./docs/ARQUITETURA_UNIFICADA.md)
- [Relatório de Testes contra Prompt Injection — OWASP LLM01:2025/2026 (`docs/PROMPT_INJECTION_TESTS.md`)](./docs/PROMPT_INJECTION_TESTS.md)
- [Registros de Decisão Arquitetural (`docs/ADR/`)](./docs/ADR/0001-motor-ast-deterministico-sem-eval.md)
- [Auditoria de Segurança de Aplicação (`docs/AUDITORIA_SEGURANCA.md`)](./docs/AUDITORIA_SEGURANCA.md)
- [Decisões Arquiteturais, Limitações e Roadmap (`docs/DECISOES_E_LIMITACOES.md`)](./docs/DECISOES_E_LIMITACOES.md)
- [Fontes Oficiais (`docs/FONTES_OFICIAIS.md`)](./docs/FONTES_OFICIAIS.md), [Validação (`docs/VALIDACAO.md`)](./docs/VALIDACAO.md), [Validação Conversacional (`docs/VALIDACAO_CONVERSACIONAL.md`)](./docs/VALIDACAO_CONVERSACIONAL.md) e [Validação Final (`docs/VALIDACAO_FINAL.md`)](./docs/VALIDACAO_FINAL.md)

---

## Referências Bibliográficas (ABNT)

- **GLINA BRASIL LTDA.** *Edital nº 01/2026 – Concurso Tecnológico Hacklab Glina*. São Paulo: Glina Brasil Ltda., 2026. Disponível em: https://hacklabglina.com/
- **BRASIL.** *Lei nº 14.286, de 29 de dezembro de 2021* (Novo Marco Legal do Câmbio). Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14286.htm
- **BRASIL.** *Lei nº 14.754, de 12 de dezembro de 2023* (Tributação de aplicações financeiras e offshores no exterior). Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14754.htm
- **BRASIL.** *Lei nº 9.613, de 3 de março de 1998* (Prevenção à Lavagem de Dinheiro — KYC). Disponível em: https://www.planalto.gov.br/ccivil_03/leis/l9613.htm
- **BRASIL.** *Lei nº 13.709, de 14 de agosto de 2018* (Lei Geral de Proteção de Dados Pessoais — LGPD). Disponível em: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- **BANCO CENTRAL DO BRASIL (BCB).** *Resoluções BCB nº 277 e nº 279, de 31 de dezembro de 2022* (Mercado de Câmbio e CBE); *Circular BCB nº 3.978, de 23 de janeiro de 2020* (PLD/CFT). Disponível em: https://www.bcb.gov.br/
- **COMISSÃO DE VALORES MOBILIÁRIOS (CVM).** *Resolução CVM nº 182, de 11 de maio de 2023* (BDRs). Disponível em: https://conteudo.cvm.gov.br/legislacao/resolucoes/resol182.html
- **RECEITA FEDERAL DO BRASIL (RFB).** *Instrução Normativa RFB nº 2.180, de 11 de março de 2024*. Disponível em: https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=136603
- **INTERNAL REVENUE SERVICE (IRS).** *Form W-8BEN: Certificate of Foreign Status of Beneficial Owner*. Washington, D.C.: Department of the Treasury, 2021. Disponível em: https://www.irs.gov/pub/irs-pdf/fw8ben.pdf
- **ISO.** *ISO 24495-1:2023 – Plain language — Part 1: Governing principles and guidelines*. Genebra: ISO, 2023. Disponível em: https://www.iso.org/standard/78907.html
- **OWASP FOUNDATION.** *OWASP Top 10 for Large Language Model Applications 2025 / 2026 (LLM01)*. Disponível em: https://genai.owasp.org/llmrisk/llm01-prompt-injection/
- **LEWIS, P. et al.** *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS, 2020. Disponível em: https://arxiv.org/abs/2005.11401
- **ROBERTSON, S.; ZARAGOZA, H.** *The Probabilistic Relevance Framework: BM25 and Beyond*. Foundations and Trends in Information Retrieval, v. 3, n. 4, p. 333–389, 2009.
- **WILSON, E. B.** *Probable Inference, the Law of Succession, and Statistical Inference*. JASA, v. 22, n. 158, p. 209–212, 1927.
