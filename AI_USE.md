# Declaração de Uso de Inteligência Artificial (`AI_USE.md`)

**Última atualização:** 04/12/2026  
**Evento:** HackLab Glina 2026 · Desafio 07 (*Compliance que fala português*)  
**Equipe:** Time Lexora (`kpp2xz4uz6`) — Lucas Alves Pereira & Allyson Aires Pimentel da Silva  

Em conformidade com as exigências do edital do **HackLab Glina 2026**, o **Time Lexora** declara com transparência total quais ferramentas de Inteligência Artificial foram utilizadas, **como**, **para quê**, **por que** foram escolhidas e **o que não foi usado** na solução.

---

## 1. Ferramentas de IA Utilizadas

### A) Em Tempo de Execução da Aplicação (Runtime — Produção Vercel)
- **Ferramenta / Provedor ativo em produção:** **OpenAI (`gpt-4.1-mini`)**, configurada via variáveis de ambiente server-side (`LLM_PROVIDER=openai`, `LLM_MODEL=gpt-4.1-mini`, `LLM_API_KEY` armazenada como *Secret* na Vercel).
- **Arquitetura BYOM opcional suportada no código (`src/lib/llm/client.ts`):** OpenAI, Google Gemini, Groq, Anthropic e endpoints `openai-compatible` (sem nenhuma chave hardcoded no repositório).
- **Fallback autônomo:** em caso de ausência de chave, timeout (`> 8 s`) ou teto de gasto (`LLM_SPEND_CAP_USD`), o sistema opera em **modo determinístico offline** (`1–2 ms`, `R$ 0,00`), sem chamadas a LLMs externos.

### B) No Desenvolvimento e Engenharia do Projeto
- **Assistentes de código e modelos de linguagem (LLMs de apoio à engenharia):** utilizados pelos integrantes do Time Lexora (**ChatGPT / Codex** e **Google Antigravity / Gemini**) durante o desenvolvimento no IDE/CLI para propostas de arquitetura, revisão de TypeScript/Python, geração inicial de testes unitários, estruturação do corpus fictício de demonstração, diagnóstico de falhas e revisão da documentação técnica.
- **Revisão humana integral:** todo código, regra declarativa, métrica de avaliação e texto final publicado foi revisado, executado e validado pelos integrantes da equipe.

---

## 2. Como e Para Quê Foram Usadas

| Frente | Como foi usada | Para quê foi usada |
| :--- | :--- | :--- |
| **Runtime (`gpt-4.1-mini`)** | Chamada server-side via HTTPS com saída estritamente validada por esquema **Zod (`SaidaModelo`)**, subordinada aos trechos recuperados pelo BM25. | Classificação inicial de intenção (`consulta`, `calculo`, `navegacao`), extração estruturada de parâmetros (ex.: `dias_desde_aplicacao`) e redação da resposta em **português simples** (até 3 frases, padrão ISO 24495-1) ou no idioma selecionado (`PT-BR`, `EN`, `ES`). |
| **Desenvolvimento (Apoio de Engenharia)** | Pair programming assistido no editor e revisão automatizada de casos de borda. | Acelerar a escrita de testes (`110` testes em `vitest`), estruturar os 5 documentos fictícios em `docs-fiction/`, revisar cabeçalhos de segurança HTTP e organizar documentação técnica. |

---

## 3. Por Que Essas Ferramentas Foram Escolhidas
1. **`gpt-4.1-mini` (OpenAI) em produção:** escolhida pela alta aderência a saída estruturada em JSON (`SaidaModelo`), baixa latência conversacional, bom desempenho em português brasileiro e controle previsível de custo sob teto rígido (`LLM_SPEND_CAP_USD`).
2. **Arquitetura Neuro-Simbólica desacoplada (BYOM):** a escolha de **não depender de um único provedor** permite trocar ou desligar o LLM por variável de ambiente sem alterar nenhuma regra de negócio, mantendo soberania operacional e funcionamento imediato mesmo sem chave.

---

## 4. O Que NÃO Foi Usado (Onde Não Há IA Generativa)
Para eliminar alucinações e garantir conformidade auditável, **não utilizamos IA generativa** nas seguintes camadas críticas:
- **Não há IA decidindo vereditos normativos:** o cálculo de prazos, carências, taxas e limites (incluindo `R7-cbe-anual` e `R1-resgate-v1`) é 100% determinístico no motor AST `R1–R7` (sem `eval()`).
- **Não há IA auditando a si mesma sem regra formal:** o verificador `V1–V7` é código determinístico que checa existência de citação, vigência (`status: vigente`), coerência numérica contra `itens_citados ∪ parametros_entrada ∪ calculos_motor` e bloqueio de conteúdo vedado.
- **Não há busca por embeddings vetoriais externos em produção:** a recuperação usa **BM25 lexical local** (`index/itens.json`) com expansão cross-lingual determinística, sem banco vetorial externo nem envio de documentos privados.
- **Não há atendimento humano automatizado real nem emissão de parecer jurídico:** a fila `/fila` é uma **simulação** de encaminhamento para casos de abstenção, e a solução não emite parecer jurídico, autorização regulatória ou recomendação de investimento.
- **Não há chaves de API ou segredos de IA no repositório:** toda credencial fica exclusivamente em variáveis de ambiente do servidor (`Secret` na Vercel).

---

## 5. Termos de Uso e Cessão
Os integrantes do **Time Lexora** confirmam que a utilização das APIs e ferramentas declaradas ocorre em conformidade com seus respectivos termos de uso e com as regras de licenciamento (licença `MIT`, `0` dependências copyleft em `LICENSES.md`) e cessão previstas no edital do HackLab Glina 2026.
