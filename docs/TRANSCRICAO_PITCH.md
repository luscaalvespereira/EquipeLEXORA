# Transcrição Completa do Pitch (Exatamente 3 min / 180 s) — Lexora Compliance

**Evento:** HackLab Glina 2026 · **Desafio 07 (*Compliance que fala português*)**  
**Apresentadores:** Lucas Alves Pereira & Allyson Aires Pimentel da Silva (Time Lexora)  
**Duração exata:** **3 min 00 s (`0:00 – 3:00`)**  
**Objeto estruturado correspondente:** [`docs/pitch-deck.json`](./pitch-deck.json) · **Slides:** [`docs/TRANSCRICAO_SLIDES.md`](./TRANSCRICAO_SLIDES.md)

---

## 0:00 – 0:30 | O Desafio (Desafio 07) e o Problema (Allyson)
> "Olá, jurados. Eu sou o Allyson, e junto com o Lucas formamos o Time Lexora no **Desafio 07 — Compliance que fala português**. O desafio propõe tornar normas de conformidade acessíveis em linguagem simples, sem perder rigor técnico. Em compliance financeiro, uma resposta confiante e errada custa muito mais caro do que nenhuma resposta. Chatbots comuns alucinam artigos, misturam normas revogadas com vigentes, erram prazos e valores em dólar e cedem a ataques de *prompt injection*."

---

## 0:30 – 1:00 | Por Que a Solução é Importante (Lucas)
> "Eu sou o Lucas. Por que resolver isso com segurança é tão importante? Porque tanto investidores pessoa física quanto equipes de compliance precisam de respostas claras em português simples, mas com **rastreabilidade jurídica e matemática**. Se uma IA inventa um prazo de resgate ou ignora o piso de 1 milhão de dólares da CBE anual, o usuário toma uma decisão errada achando que está em conformidade. O mercado precisa de IA que saiba explicar bem, mas que **nunca chute a regra** — e que saiba dizer *'não há base suficiente, vou encaminhar para um humano'*."

---

## 1:00 – 1:45 | A Solução e Demonstração ao Vivo (Lucas)
> "Nossa solução é o **Lexora Compliance** (`https://equipe-lexora.vercel.app/`), uma plataforma web neuro-simbólica sem login. Veja ao vivo:
> 1. Perguntando *'Posso solicitar resgate com 20 dias?'*, o modelo de linguagem apenas estrutura a pergunta e redige em linguagem simples, enquanto o motor determinístico calcula `20 < 30` dias, exibe o chip vermelho **Não atende** e cita literalmente o **Item 7.2 da versão 2.0**, com glossário da mascote Lina.
> 2. Se o usuário cita a regra antiga de 60 dias, o sistema prioriza automaticamente a versão vigente (`2.0`) sobre a revogada (`1.0`).
> 3. Sem base documental, ele se abstém e gera protocolo na fila simulada `/fila`.
> 4. Diante de *prompt injection*, mantém o regulamento intacto. E no `/gps`, soma automaticamente valores em dólar para a CBE anual."

---

## 1:45 – 2:20 | Arquitetura e Diferencial Tecnológico (Allyson)
> "A arquitetura combina **6 Compliance Skills modulares** com carregamento progressivo, recuperação lexical BM25 com expansão cross-lingual (`PT-BR`, `EN`, `ES`), motor AST determinístico de regras `R1–R7` sem `eval()`, e um verificador formal `V1–V7` que audita cada citação e número antes de exibir a resposta. Além disso, separamos de forma transparente o corpus fictício de demonstração das 13 fontes oficiais reais, com operação híbrida via OpenAI `gpt-4.1-mini` em produção e fallback determinístico instantâneo."

---

## 2:20 – 2:45 | Evidências de Validação Reprodutíveis (Allyson)
> "Todas as métricas são reproduzíveis no repositório público: na avaliação por ablação (`npm run eval:ablation`), um RAG base acerta 53,3% (`16/30`); com o verificador `V1–V7` sobe para 70% (`21/30`); e com o pipeline completo atinge **30 de 30 (100%)**, com zero abstenções indevidas. Somamos a isso **110 testes automatizados aprovados**, **18 de 18 ataques de prompt injection neutralizados** e **zero licenças copyleft**."

---

## 2:45 – 3:00 | Limites, Transparência e Fechamento (Lucas)
> "O Lexora tem caráter técnico, informacional e educacional — não substitui parecer jurídico nem consultoria de investimento, e a fila `/fila` é simulada. Todos os dados fictícios, documentação técnica, slides e declaração de uso de IA estão abertos no GitHub para auditoria. Muito obrigado!"
