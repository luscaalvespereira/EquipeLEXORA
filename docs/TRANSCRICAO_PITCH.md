# Transcrição Completa do Pitch (≤ 3 min · 2 min 45 s) — Lexora Compliance

**Evento:** HackLab Glina 2026 · **Desafio 07 (*Compliance que fala português*)**  
**Apresentador:** **Lucas Alves Pereira**  
**Equipe:** **Equipe Lexora** — formada por **Lucas Alves Pereira** e **Allyson Aires Pimentel da Silva**  
**Duração:** **2 min 45 s (`0:00 – 2:45`)** *(margem de 15 s dentro do limite de 3 minutos)*  
**Formato visual sugerido:** Gravação contínua da interface (`https://equipe-lexora.vercel.app/`) com título do bloco no canto superior direito, legendas em português e cartela final limpa.  
**Objeto estruturado:** [`docs/pitch-deck.json`](./pitch-deck.json)

---

## 1. `0:00 – 0:15` | Gancho e Critério Central
- **Título na tela:** `Uma resposta clara precisa da regra certa`
- **Tela:** Home do `Lexora Compliance` (`https://equipe-lexora.vercel.app/`).
- **Fala (Lucas Alves Pereira):**
  > "Imagine perguntar se já pode pedir um resgate ou se precisa declarar seus investimentos no exterior, e receber uma resposta bonita — mas baseada em uma norma revogada ou em um número inventado. Em compliance, uma resposta clara só tem valor quando vem da regra certa e pode ser conferida."

---

## 2. `0:15 – 0:31` | Apresentação do Apresentador, da Equipe e Tagline
- **Título na tela:** `Lucas Alves Pereira • Equipe Lexora`
- **Tela:** Destaque da interface principal com o nome do projeto.
- **Fala (Lucas Alves Pereira):**
  > "Olá, jurados. Eu sou **Lucas Alves Pereira**, e apresento a solução da **Equipe Lexora**, formada por mim, **Lucas Alves Pereira**, e por **Allyson Aires Pimentel da Silva**, para o **Desafio 07: Compliance que fala português**. Este é o **Lexora Compliance**: *compliance que conversa, respostas que você pode verificar*."

---

## 3. `0:31 – 0:46` | Contexto do Problema e Por Que Isso Importa
- **Título na tela:** `Fontes • normas, versões e barreiras`
- **Tela:** Transição rápida mostrando a barra de navegação (`/`, `/gps`, `/documentos`, `/faq`, `/fila`, `/avaliacao`).
- **Fala (Lucas Alves Pereira):**
  > "Normas de câmbio, tributação e regulamentos internos costumam misturar linguagem técnica densa com versões antigas e atualizadas. Para quem investe, isso gera insegurança; para equipes de compliance, gera dúvidas repetitivas. E usar IA sem controle documental cria o risco maior: respostas plausíveis, mas sem lastro."

---

## 4. `0:46 – 1:49` | Demonstração na Interface (Fluxo, Verificação, Cálculos e Limites)
- **4.1 (`0:46 – 1:03`) | Resposta em Português Simples**
  - **Título na tela:** `Resposta em português simples`
  - **Tela:** Enviar `"Posso solicitar resgate com 20 dias?"` no chat (`/`).
  - **Fala (Lucas Alves Pereira):**
    > "Na prática, o usuário faz a pergunta em linguagem natural. A nossa arquitetura combina recuperação lexical BM25, seis *Compliance Skills* modulares, motor determinístico próprio e o modelo `gpt-4.1-mini` apenas para estruturar a intenção e redigir em até três frases simples."
- **4.2 (`1:03 – 1:26`) | Verificação, Rastreabilidade e Cálculos**
  - **Título na tela:** `Verificação • motor R1–R7 e auditoria V1–V7`
  - **Tela:** Mostrar o chip vermelho **Não atende**, a citação `regulamento@2.0#7.2`, o painel *"Por que respondi isso?"* e passar rápido em `/gps`.
  - **Fala (Lucas Alves Pereira):**
    > "Quem decide o veredito é código determinístico sem `eval()`: ele compara 20 contra o mínimo de 30 dias da versão vigente 2.0, anexa o trecho literal e passa pelo verificador `V1–V7`, que confere vigência e números. No GPS regulatório em `/gps`, também somamos valores em dólar automaticamente contra o piso de 1 milhão da CBE anual."
- **4.3 (`1:26 – 1:49`) | Versão Revogada, *Prompt Injection* e Abstenção Segura**
  - **Título na tela:** `Limites • versão vigente, bloqueios e /fila`
  - **Tela:** Mostrar consulta sobre a versão antiga (`v1.0` 60 dias vs `v2.0` 30 dias), bloqueio de recomendação/injeção e abertura de `/fila` (`ENC-XXXXXX`).
  - **Fala (Lucas Alves Pereira):**
    > "Se alguém cita a regra revogada de 60 dias, o sistema prioriza a versão vigente. Se tenta pedir recomendação de ação ou aplicar *prompt injection*, a guarda bloqueia. E quando falta base documental, o sistema não chuta: ele se abstém e gera um protocolo na fila simulada `/fila`."

---

## 5. `1:49 – 2:13` | Cenários de Avaliação e Métricas Reais
- **Título na tela:** `Avaliação • ablação A/B/C e 111 testes`
- **Tela:** Abrir `/avaliacao` mostrando a tabela de ablação `A/B/C`.
- **Fala (Lucas Alves Pereira):**
  > "Na aba `/avaliacao`, comprovamos por ablação (`npm run eval:ablation`) o ganho da arquitetura híbrida: um RAG base acerta 53,3% (`16/30`); com o verificador `V1–V7` sobe para 70% (`21/30`); e com o motor completo chega a **30 de 30 (100%)**, com `18/18` ataques de *prompt injection* neutralizados, **111 testes automatizados aprovados**, zero licenças copyleft em 63 pacotes e operação ao vivo com `gpt-4.1-mini` e fallback determinístico em 1 a 2 milissegundos."

---

## 6. `2:13 – 2:21` | Escopo, Dados Fictícios e Uso Responsável
- **Título na tela:** `Transparência • fictício vs. oficial`
- **Tela:** Mostrar o banner de aviso no topo e `/documentos`.
- **Fala (Lucas Alves Pereira):**
  > "O Lexora tem caráter técnico, informacional e educacional: separa os 5 documentos fictícios de teste das 13 fontes oficiais reais, usa fila demonstrativa e não substitui parecer jurídico."

---

## 7. `2:21 – 2:37` | Próximos Passos
- **Título na tela:** `Próximo passo • validação com usuários`
- **Tela:** Manter a interface limpa ou `/documentos`.
- **Fala (Lucas Alves Pereira):**
  > "Como próximo passo após o hackathon, queremos validar o fluxo com usuários reais e especialistas jurídicos, ampliar o conjunto cego de testes externos e integrar a triagem de `/fila` a um atendimento humano real."

---

## 8. `2:37 – 2:45` | Cartela Final e Fechamento
- **Título na tela:** `Lexora Compliance`
- **Tela:** Cartela escura minimalista com: **Lexora Compliance** · *Compliance que conversa. Respostas que você pode verificar.* · **Equipe Lexora (Lucas Alves Pereira & Allyson Aires Pimentel da Silva)** · `https://equipe-lexora.vercel.app/`
- **Fala (Lucas Alves Pereira):**
  > "Acesse `equipe-lexora.vercel.app` sem login e teste na hora. **Lexora Compliance**: linguagem simples, regras verificáveis e transparência do início ao fim. Obrigado!"
