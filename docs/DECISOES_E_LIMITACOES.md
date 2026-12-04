# Decisões Arquiteturais, Limitações Assumidas e Roadmap

---

## 1. Diretriz de Autonomia e Neutralidade Tecnológica

O **Lexora Compliance** não é um invólucro (*wrapper*) dependente de um único fornecedor comercial de IA. Toda a inteligência de validação, recuperação lexical (BM25), aritmética de regras (AST sem `eval()`) e auditoria formal (`V1–V7`) reside no código proprietário do projeto.

- **Operação 100% autônoma:** responde em **1–2 ms** a **custo R$ 0,00** sem necessidade de chave de API, login ou carteira Web3.
- **Intercambiabilidade (BYOM):** suporta modelos abertos ultrarrápidos (ex.: Llama 3 via Groq) e modelos comerciais (Gemini, OpenAI, Anthropic) de forma desacoplada e opcional, com fallback automático em caso de falha ou timeout (`> 8 s`).
- **Sem treinamento de pesos (Zero Fine-Tuning):** o conhecimento normativo entra por estruturação documental e regras declarativas, evitando alucinações embutidas e permitindo atualização imediata de vigência via `npm run build:index`.

---

## 2. Por que Arquitetura Neuro-Simbólica em vez de RAG Puro?

No experimento de ablação sobre os 30 casos do gabarito oficial (`eval/gabarito.json`):
- **Pipeline A (RAG Base):** 16/30 (53,3%) — falha em lacunas documentais (2/7 abstenções corretas).
- **Pipeline B (RAG + Verificador):** 21/30 (70,0%) — bloqueia alucinações (7/7 abstenções), mas gera abstenções indevidas em cálculos derivados.
- **Pipeline C (Lexora Completo — RAG + Motor AST + Verificador V1–V7):** **30/30 (100,0%)**, Intervalo de Wilson 95% em `[88,6%, 100,0%]`, 0/23 abstenções indevidas e 18/18 ataques repelidos.

---

## 3. Limitações Assumidas com Transparência

1. **Cenário Fechado e Fictício:** o núcleo avaliado no Desafio 07 utiliza 5 documentos fictícios (`docs-fiction/`), não substituindo assessoria jurídica ou regulatória real.
2. **Escopo do Verificador:** as invariantes `V1–V7` garantem consistência verificável, rastreabilidade e conservação numérica frente às fontes recuperadas — não constituem prova hermenêutica universal para casos jurídicos inéditos.
3. **Amostra e Conjunto Cego:** o gabarito de desenvolvimento possui 30 casos (com Intervalo de Wilson 95% reportado). O conjunto cego (`eval/blind-set.json`) permanece reservado para preenchimento por avaliador externo, evitando viés de circularidade.
4. **Cobertura do Motor:** apenas regras formalmente modeladas (`R1–R7` + `R1-resgate-v1`) recebem veredito automático; o verificador mede presença de citação (não *entailment* jurídico completo) e o rate limit em `guard.ts` usa `incrementRateCounter` (`store.ts`, Upstash opcional com fallback em memória); temas omissos (ex.: imposto de renda no cenário fictício, herança/sucessão, cotação cambial volátil) acionam abstenção e fila humana (`/fila`).

---

## 4. Roadmap Pós-Hackathon

- Ingestão contínua de diários oficiais e circulares do BCB/CVM/RFB via pipeline Python (`pypdf` + hash SHA-256).
- Fluxo de aprovação humana para regras sugeridas antes de publicação em produção.
- Suporte multi-jurisdição e multi-regulamento com isolamento multi-tenant.
- Canais adicionais (WhatsApp / painel do assessor com relatórios exportáveis).
