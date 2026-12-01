# Arquitetura Unificada — Time Lexora (`EquipeLEXORA` + `Lexora AI`)

Esta arquitetura consolida em um único repositório as forças complementares construídas pelo Time Lexora (**Allyson Aires** e **Lucas Alves Pereira**) para o **Desafio 07 do Hacklab Glina 2026**.

## Extensão regulatória de 01/12/2026

`docs-fiction/` preserva a demonstração fictícia. `corpus/documents.json` contém dispositivos originais curtos conferidos em fontes institucionais e um resumo identificado como tal; materiais da Glina podem ser adicionados com `kind: glina` após recebimento e verificação. `scripts/build-index.ts` combina os contratos em `index/itens.json`. Cada item oficial mantém URL, data de consulta, jurisdição, seção e página quando disponível. `src/lib/official.ts` usa recuperação BM25 filtrada por natureza da fonte; sem chave LLM, produz resposta documental determinística. Com chave, verifica a saída do modelo por V1–V7 antes de usá-la. O motor ganhou `R7-cbe-anual`, aplicado somente com data-base de 31 de dezembro e dados explícitos. O fluxo fictício anterior foi preservado.

`python/ingest.py` gera o contrato curado; `python/evaluate.py` aceita também o JSON agregado A/B/C do avaliador TypeScript. A fila pública mostra somente a natureza simulada do atendimento, e `/api/queue` requer token administrativo. Nenhuma pergunta bruta é mantida nos registros da demonstração. Ver [fontes](./FONTES_OFICIAIS.md) e [validação](./VALIDACAO.md).

## 1. Divisão de Camadas

| Camada | Tecnologia | Responsabilidade |
| :--- | :--- | :--- |
| **Aplicação Web & API (Vercel)** | `Next.js 16` + `React 19` + `TypeScript` + `lucide-react` | Interface visual (`/` Assistente, `/gps` GPS Regulatório conectado ao motor, `/documentos` biblioteca com busca instantânea, `/fila` encaminhamento humano, `/avaliacao` placar), rotas `/api/*`, suporte trilíngue (`PT-BR`, `EN`, `ES`), proteção HTTP (`8 KB / 413`, `400`, `429`, `x-lexora-eval-token / 403`) |
| **Núcleo Neuro-Simbólico** | `TypeScript` + `Zod` + `js-yaml` | Recuperação BM25 com expansão cross-lingual e 1 salto de remissões, roteador de intenção + defesa contra 6 vetores de *prompt injection*, motor de regras determinístico `R1–R6` (parser seguro sem `eval()`), verificador `V1–V7` (com `V4` validando `itens ∪ entrada ∪ calculos`), modo degradado e auditoria com mascaramento PII |
| **Avaliação Quantitativa** | `tsx` + `Vitest` | Gabarito de 30 casos, ablação `A/B/C`, 18 ataques de injection, falhas plantadas, testes trilíngues, **`Recall@5`**, **`MRR@5`**, **Intervalo de Wilson 95%** e **`p95` nearest-rank** |
| **Ferramentas Python Offline** | `Python 3.12` + `pypdf 7.2.0` (`BSD-3-Clause`) | Ingestão curada de PDFs/TXTs por página e artigo/cláusula (`python/ingest.py`) e análise estatística descritiva (`python/evaluate.py`). Não roda servidor Python em produção na Vercel |

## 2. Governança de Licenças (Zero Copyleft)

- Projeto licenciado sob **MIT** ([LICENSE](../LICENSE)).
- Dependências JS auditadas recursivamente via `npm run check:licenses` em [LICENSES.md](../LICENSES.md), com `sharp` (`LGPL-3.0-or-later`) substituída por stub local MIT ([stubs/sharp](../stubs/sharp)).
- Dependência Python restrita a `pypdf==7.2.0` (**BSD-3-Clause**).
- Declaração de uso de IA em [AI_USE.md](../AI_USE.md).
