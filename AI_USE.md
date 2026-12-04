# Declaração de Uso de Inteligência Artificial (`AI_USE.md`)

**Atualização de 01/12/2026:** a extensão com fontes oficiais usa trechos originais curtos, recuperação BM25 e, se houver chave configurada, LLM estruturado com verificação V1–V7 e restrição de citação ao conjunto recuperado. O motor determinístico prevalece para a CBE anual. Sem chave ou após falha de verificação, há resposta documental determinística. A base exige conferência humana contínua de alterações e vigência; não há resultado de modelo real ou validação independente registrado para o corpus oficial. A fila é uma simulação sem atendimento humano ativo.

Em conformidade com o edital do **Hacklab Glina 2026** (Desafio 07 — *Compliance que fala português*), o **Time Lexora** declara o uso de ferramentas de Inteligência Artificial nas seguintes frentes:

1. **Em tempo de execução da aplicação (Runtime):**
   - Chamadas server-side via API ao modelo configurado em `LLM_MODEL` (variável de ambiente no servidor, sem chave exposta no cliente), exclusivamente para classificação inicial de intenção, extração estruturada de parâmetros e redação em linguagem simples em JSON (`SaidaModelo`), sempre subordinadas à recuperação lexical BM25, ao motor de regras determinístico (`R1–R7` e `R1-resgate-v1`) e ao verificador (`V1–V7`).
   - Em caso de indisponibilidade, falha ou ausência de chave, o sistema opera em **modo degradado determinístico** sem chamadas externas.

2. **Arquitetura unificada e apoio ao desenvolvimento:**
   - Versão `0.3.0` consolidada pelo **Time Lexora** (Lucas Alves Pereira & Allyson Aires Pimentel da Silva), integrando a plataforma web Full-Stack (`EquipeLEXORA`: motor `R1–R7` e `R1-resgate-v1`, verificador `V1–V7`, fila `/fila`, ablação `A/B/C`, auditoria zero-copyleft, i18n trilíngue `PT-BR`/`EN`/`ES`) ao módulo `Lexora-AI` (GPS Regulatório `/gps`, buscador de normas em `/documentos`, estatística Wilson 95% / `Recall@5` / `MRR@5`, limite de payload 8 KB, guarda `x-lexora-eval-token` e ingestão offline Python com `pypdf` BSD-3-Clause).
   - Ferramentas de IA generativa apoiaram a estruturação dos documentos fictícios, revisão de testes unitários, escrita inicial de componentes TypeScript/Python e revisão de documentação técnica.
   - Todo código, regra, métrica e texto final foi revisado, validado e testado pelo Time Lexora.

3. **Termos de uso e cessão:**
   - Os integrantes confirmam que a utilização das APIs/ferramentas escolhidas ocorre sob termos compatíveis com o licenciamento e eventual cessão previstos no edital do evento.

4. **Ferramentas, provedores e versões utilizadas:**
   - **Modo de execução ativo na demonstração pública e avaliação (`eval/resultados/latest.md`):** **modo determinístico offline (sem `LLM_API_KEY` configurada)**, com latência de `1–2 ms` e custo `R$ 0,00`.
   - **Suporte BYOM opcional no servidor:** via `LLM_PROVIDER` / `LLM_MODEL` (OpenAI, Gemini, Groq ou Anthropic) subordinado a `R1–R7`, `V1–V7` e `LLM_SPEND_CAP_USD`.
   - Apoio de engenharia no desenvolvimento: assistentes de código sob revisão humana integral da equipe.
