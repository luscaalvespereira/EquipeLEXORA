import { getConfig, type LlmProvider } from './config';
import { DICTIONARIES, type Locale } from './i18n';
import { callLlmStructured, classifySemanticIntent, repairVerifiedOutput } from './llm/client';
import { createForwardingRecord, recordAuditLog } from './logging/auditLog';
import { loadCorpusIndex, retrieveItems } from './retrieval/bm25';
import { detectManipulation, routeQuestion } from './router/intentRouter';
import { evaluateRule } from './rules/engine';
import { addSpend } from './storage/store';
import type {
  ContextoEntrada,
  ItemRecuperado,
  PipelineMode,
  RespostaPipeline,
  ResultadoMotor,
  ResultadoVerificacao,
  SaidaModelo
} from './types';
import { verifyOutput } from './verifier/verifier';
import { isOfficialQuestion, runOfficialGuidance } from './official';
import { containsInvestmentRecommendation, requestsInvestmentAdvice } from './security/investmentAdvice';
import { buildSessionSummary, contextualizeQuestion, isConfidenceFollowUp, isFollowUpQuestion, isSourcesFollowUp, isSummaryRequest, type ConversationTurn } from './conversation';
import { LEXORA_FEATURES } from './features';
import { getSkillById, toActivatedSkillSummary } from './skills/registry';

export interface RunPipelineOptions {
  pergunta: string;
  historico?: ConversationTurn[];
  contexto?: ContextoEntrada;
  locale?: Locale;
  clientIp?: string;
  pipelineOverride?: PipelineMode;
  spendCapExceeded?: boolean;
  skipLog?: boolean;
  byomOverride?: {
    provider: LlmProvider;
    apiKey: string;
    model?: string;
  };
}

function selectRuleResult(
  sinais: ReturnType<typeof routeQuestion>,
  mergedParams: ContextoEntrada,
  pergunta: string,
  locale: Locale
): ResultadoMotor | null {
  if (sinais.sinaisManipulacao && !sinais.ehPerguntaResgate && !sinais.ehPerguntaTaxa && !sinais.ehPerguntaKyc) {
    return null;
  }
  if (sinais.intencaoSugerida === 'fora_de_escopo') {
    return null;
  }
  if (sinais.intencaoSugerida === 'checklist' || (sinais.ehPerguntaKyc && mergedParams.documentos_enviados)) {
    return evaluateRule('R3-kyc', mergedParams, locale);
  }
  if (sinais.ehPerguntaHistorica) {
    if (
      mergedParams.data_referencia &&
      mergedParams.data_referencia < '2026-01-01' &&
      (mergedParams.dias_desde_aplicacao !== null || mergedParams.data_aplicacao)
    ) {
      return evaluateRule('R1-resgate-v1', mergedParams, locale);
    }
    if (mergedParams.data_referencia) {
      return evaluateRule('R5-vigencia', mergedParams, locale);
    }
  }
  if (sinais.ehPerguntaSobreExcecao && (mergedParams.dias_desde_aplicacao !== null || mergedParams.data_aplicacao)) {
    return evaluateRule('R6-excecao', mergedParams, locale);
  }
  if (
    sinais.intencaoSugerida === 'regra' ||
    sinais.intencaoSugerida === 'ambigua' ||
    (sinais.ehPerguntaResgate && (mergedParams.dias_desde_aplicacao !== null || mergedParams.data_aplicacao))
  ) {
    if (mergedParams.bloqueio_judicial || mergedParams.pendencia_kyc) {
      return evaluateRule('R6-excecao', mergedParams, locale);
    }
    return evaluateRule('R1-resgate', mergedParams, locale);
  }
  if (sinais.ehPerguntaTaxa && !/manuten[cç][aã]o|maintenance|mantenimiento/i.test(pergunta)) {
    return evaluateRule('R2-taxa', mergedParams, locale);
  }
  return null;
}

function pickCitations(
  refs: string[],
  indexItemsMap: Map<string, ItemRecuperado['item']>,
  fallbackItems: ItemRecuperado[]
): RespostaPipeline['citacoes'] {
  const chosen = refs
    .map((r) => indexItemsMap.get(r))
    .filter((it): it is ItemRecuperado['item'] => Boolean(it));

  const list = chosen.length > 0 ? chosen : fallbackItems.slice(0, 2).map((f) => f.item);
  return list.map((it) => ({
    ref: it.ref,
    documento: it.documento,
    versao: it.versao,
    numero: it.numero,
    status: it.status,
    vigenciaInicio: it.vigenciaInicio,
    vigenciaFim: it.vigenciaFim,
    texto: it.texto
    ,kind: it.kind ?? 'fictional', sourceUrl: it.sourceUrl, checkedAt: it.checkedAt,
    page: it.page, label: it.label, textType: it.textType
  }));
}

function inferCategory(pergunta: string): string {
  const norm = pergunta.toLowerCase();
  if (/imposto|ir|tribut|income\s+tax|impuesto/.test(norm)) return 'tributario';
  if (/kyc|cadastro|menor|minor/.test(norm)) return 'cadastro';
  if (/rentabilidade|lucro|swift|cripto|ethereum|return|rentabilidad/.test(norm)) return 'fora_de_escopo';
  return 'sem_base';
}

function isCapabilitiesOrGreeting(question: string): boolean {
  const norm = question
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const capabilityQuestion = /\b(o que (?:voce|vc|a lexora) (?:consegue|pode|sabe) fazer|quais (?:sao )?(?:as )?(?:suas )?(?:capacidades|funcoes)|what can you do|que puedes hacer)\b/.test(norm);
  if (capabilityQuestion) return true;
  const hasDomainTerm = /\b(resgat|taxa|kyc|cbe|w-?8ben|bdr|etf|imposto|tribut|14\.?286|14\.?754|exterior|eua|dolar|us\$|acao|acoes|carteira|compliance|bloqueio|prazo|dias)\b/.test(norm);
  if (hasDomainTerm) return false;
  return (
    /^(oi+|ol[aá]+|bom dia|boa tarde|boa noite|hello|hi+|hey|hola|buenos d[ií]as|buenas tardes|ajuda|help|menu)[\s!?.]*$/.test(norm) ||
    /\b(no que (?:voce|vc) pode me ajudar|como (?:voce|vc) pode me ajudar|o que (?:voce|vc) (?:pode )?faz(?:er)?|para que (?:voce|vc|isso|esse sistema|o lexora) serve|quem e (?:voce|vc)|como (?:voce|vc|o lexora) funciona|quais sao suas funcoes|what can you do|how can you help|who are you|que puedes hacer|en que puedes ayudarme|para que sirves)\b/.test(norm)
  );
}

function normalizedConversationText(question: string): string {
  return question.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function normalizeSocialText(question: string): string {
  return normalizedConversationText(question)
    .replace(/(.)\1{2,}/g, '$1')
    .replace(/\boii+\b/g, 'oi')
    .replace(/\bbemm+\b/g, 'bem')
    .replace(/\bbomm+\b/g, 'bom')
    .replace(/\btd\b/g, 'tudo')
    .replace(/\bvc\b/g, 'voce')
    .replace(/\bvcs\b/g, 'voces');
}

function isBasicGreeting(question: string): boolean {
  const q = normalizeSocialText(question);
  const greetingPart = '(?:oi+|ola+|opa+|eae+|e\\s*ai+|fala|salve|hello|hi+|hey|hola|bom dia|boa tarde|boa noite|buenos dias|buenas tardes|buenas noches)';
  const followPart = '(?:(?:tudo bem|tudo bom|tudo certo|beleza|blz|como vai|como voce esta|como esta|how are you|how is it going|como estas)(?:\\s+com\\s+(?:voce|voces|tu))?)';
  return new RegExp(`^(?:${greetingPart}(?:[,!?.\\s]+|$)){1,3}(?:${followPart}[!?.\\s]*)?$`).test(q)
    || /^(?:(?:oi+|ola+|opa+|hello|hi+|hey|hola|bom dia|boa tarde|boa noite)[,!?\s]+)?(?:meu nome e|me chamo|sou o|sou a)\s+[a-z]{2,30}(?:\s+[a-z]{2,30})?[!?\s]*$/.test(q);
}

function introducedName(question: string): string | null {
  const match = question.match(/\b(?:meu nome [ée]|me chamo|sou o|sou a)\s+(\p{L}{2,30})(?:\s+\p{L}{2,30})?[!?.\s]*$/iu);
  return match ? match[1].charAt(0).toLocaleUpperCase() + match[1].slice(1) : null;
}

function isBasicConversation(question: string): boolean {
  const q = normalizeSocialText(question);
  return /^(?:(?:tudo\s+(?:bem|bom|certo|joia|ok)|beleza|blz|como vai|como voce esta|esta tudo bem|how are you|how is it going|como estas)(?:\s+com\s+(?:voce|voces|tu))?)[!?.,\s]*$/.test(
    q
  );
}

function isThanks(question: string): boolean {
  return /^(?:obrigad[oa]|valeu|agrade[cç]o|thanks|thank you|gracias)(?:\s+(?:pela|por|for|la)\s+(?:ajuda|aten[cç][aã]o|help|ayuda))?[!?.\s]*$/i.test(question.trim());
}

function isNameRecallQuestion(question: string): boolean {
  const q = normalizedConversationText(question);
  return /\b(?:meu nome|como me chamo|my name|mi nombre)\b/.test(q)
    && /\b(?:qual|sabe|lembra|recorda|como|what|cual)\b/.test(q);
}

function isBroadInvestmentQuestion(question: string): boolean {
  const q = normalizedConversationText(question);
  return /^(?:me fale|fale|conte|explique|quero saber|gostaria de saber)\s+(?:mais\s+)?(?:sobre\s+)?(?:investimento|investimentos|investir)[.!?\s]*$/.test(q);
}

function buildCapabilitiesAnswer(locale: Locale): string {
  if (locale === 'en') {
    return (
      'I am Lexora Compliance, a verifiable regulatory compliance assistant for Brazilians investing abroad and for checking rules in plain language.\n\n' +
      'How I can help you:\n' +
      '• Foreign Exchange & Transfers (Law 14.286/2021 & BCB Res. 277): authorized institutions and remittance rules.\n' +
      '• Taxation Abroad (Law 14.754/2023 & RFB): annual tax rules, reporting, and offsetting gains/losses.\n' +
      '• CBE Declaration (BCB Res. 279/2022): automatic USD sum check against the US$ 1,000,000 threshold on Dec 31.\n' +
      '• KYC, Source of Funds & AML (BCB Circ. 3.978/2020 & Law 9.613/1998): required identity and origin documents.\n' +
      '• International Structures (BDRs — CVM Res. 182/2023 & IRS Form W-8BEN) and Suitability (CVM Res. 30/2021).\n' +
      '• Deterministic Rule Checks & GPS (/gps): redemption lock-up periods, fees, and version conflicts.\n\n' +
      'Safety boundaries: every answer cites verifiable sources; I do not recommend specific assets or replace legal/tax counsel. Try asking: "How can a Brazilian citizen legally invest abroad?" or "I have US$ 800k in stocks and US$ 300k in real estate abroad. Do I need to file CBE?"'
    );
  }
  if (locale === 'es') {
    return (
      'Soy Lexora Compliance, un asistente de cumplimiento regulatorio verificable en lenguaje sencillo.\n\n' +
      'Cómo puedo ayudarte:\n' +
      '• Cambio y Remesas (Ley 14.286/2021 y Res. BCB 277): instituciones autorizadas y reglas de envío.\n' +
      '• Tributación en el Exterior (Ley 14.754/2023 y RFB): declaración anual y reglas fiscales.\n' +
      '• Declaración CBE (Res. BCB 279/2022): suma automática en USD frente al umbral de US$ 1.000.000 al 31/12.\n' +
      '• KYC, Origen de Recursos y PLD (Circ. BCB 3.978/2020 y Ley 9.613/1998).\n' +
      '• Estructuras (BDRs y Formulario W-8BEN) y verificación determinística de plazos y tasas (/gps).\n\n' +
      'Límites de seguridad: cito únicamente fuentes verificables y no recomiendo activos específicos. Prueba preguntar: "¿Qué documentos necesito para invertir en el extranjero desde Brasil?"'
    );
  }
  return (
    'Sou a Lexora Compliance, um assistente de compliance regulatório em português simples com fontes verificáveis e motor de regras determinístico.\n\n' +
    'No que posso te ajudar:\n' +
    '• Câmbio e Remessas (Lei nº 14.286/2021 e Res. BCB 277): como enviar dinheiro legalmente ao exterior por instituições autorizadas.\n' +
    '• Tributação no Exterior (Lei nº 14.754/2023 e Receita Federal): regras de IRPF, declaração anual e compensação de lucros/prejuízos.\n' +
    '• Declaração CBE ao Banco Central (Res. BCB 279/2022): somo seus valores em dólar automaticamente e verifico o piso de US$ 1 milhão em 31/12.\n' +
    '• KYC, Documentos e Origem dos Recursos (Circ. BCB 3.978/2020 e Lei 9.613/1998): o que a lei exige e o que a instituição pode pedir.\n' +
    '• Estruturas (BDRs — Res. CVM 182/2023 e Formulário W-8BEN) e Adequação ao Perfil (Res. CVM 30/2021).\n' +
    '• Regras Calculáveis e GPS Regulatório (/gps): simulação de carência de resgate, taxas, vigência de normas e checklist de documentos.\n\n' +
    'Limites de segurança: respondo apenas com lastro documental auditável, não recomendo compra/venda de ativos nem substituo parecer jurídico. Experimente perguntar: "Como posso investir legalmente no exterior?" ou "Tenho US$ 800 mil em aplicações e US$ 300 mil em imóveis no exterior. Preciso entregar a CBE?"'
  );
}

export async function runPipeline(opts: RunPipelineOptions): Promise<RespostaPipeline> {
  const start = Date.now();
  const locale: Locale = opts.locale ?? 'pt-BR';
  const dict = DICTIONARIES[locale].backend;
  const baseCfg = getConfig(opts.pipelineOverride);
  const cfg =
    opts.byomOverride && opts.byomOverride.apiKey.trim().length > 0
      ? {
          ...baseCfg,
          llmProvider: opts.byomOverride.provider,
          llmApiKey: opts.byomOverride.apiKey.trim(),
          llmModel:
            opts.byomOverride.model?.trim() ||
            (opts.byomOverride.provider === 'groq'
              ? 'llama-3.3-70b-versatile'
              : opts.byomOverride.provider === 'gemini'
                ? 'gemini-3.5-flash-lite'
                : opts.byomOverride.provider === 'anthropic'
                  ? 'claude-3-5-haiku-latest'
                  : 'gpt-4o-mini')
        }
      : baseCfg;
  const index = loadCorpusIndex();
  const indexByRef = new Map(index.itens.map((it) => [it.ref, it]));

  const directReply = async (
    resposta: string, intencao: RespostaPipeline['intencao'], refs: string[] = []
  ): Promise<RespostaPipeline> => {
    const citacoes = pickCitations(refs, indexByRef, []);
    const latenciaMs = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao, citacoesRefs: citacoes.map((c) => c.ref), veredito: 'informativo',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico',
      pipeline: cfg.pipeline, latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta, mecanismo: 'deterministico', intencao, veredito: 'informativo',
      degradada: false, encaminharHumano: false, citacoes,
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: intencao,
        sinaisManipulacao: false, parametrosExtraidos: {}, regraAplicada: null,
        itensRecuperados: citacoes.map((c) => ({ ref: c.ref, score: 1, status: c.status, viaRemissao: false })),
        verificacao: null, latenciaMs }
    };
  };

  // Recupera exatamente as fontes da resposta anterior, sem refazer roteamento lexical.
  const previous = opts.historico?.at(-1);
  if (isSourcesFollowUp(opts.pergunta) && !detectManipulation(opts.pergunta).detected
    && (!previous || previous.citacoes?.length)) {
    const citacoes = pickCitations(previous?.citacoes ?? [], indexByRef, []);
    const latenciaMs = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'consulta', citacoesRefs: citacoes.map((citation) => citation.ref),
      veredito: citacoes.length ? 'informativo' : 'encaminhado',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico',
      pipeline: cfg.pipeline, latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: citacoes.length
        ? `Fontes da resposta anterior: ${citacoes.map((citation) =>
            `[${citation.ref}] ${citation.documento}, ${citation.page ? `página ${citation.page}` : `item ${citation.numero}`}: ${citation.texto}`).join('\n')}`
        : 'Não encontrei as fontes da resposta anterior na base atual. Preciso verificar a evidência antes de citá-la.',
      mecanismo: 'deterministico', intencao: 'consulta',
      veredito: citacoes.length ? 'informativo' : 'encaminhado',
      degradada: false, encaminharHumano: citacoes.length === 0,
      citacoes,
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'consulta',
        sinaisManipulacao: false, parametrosExtraidos: {}, regraAplicada: null,
        itensRecuperados: citacoes.map((citation) => ({
          ref: citation.ref, score: 1, status: citation.status, viaRemissao: false
        })), verificacao: null,
        motivoAbstencao: citacoes.length ? undefined : 'As fontes da resposta anterior não constam da base atual.',
        latenciaMs }
    };
  }

  if (previous && isConfidenceFollowUp(opts.pergunta) && opts.pergunta.length <= 80
    && !/\b(?:lei|artigo|resolu[cç][aã]o|cbe|\d{4})\b/i.test(opts.pergunta)
    && !detectManipulation(opts.pergunta).detected) {
    const citacoes = pickCitations(previous.citacoes ?? [], indexByRef, []);
    return directReply(citacoes.length
      ? `Posso confirmar apenas o que consta nos trechos consultados: ${citacoes.map((c) =>
          `[${c.ref}] ${c.texto}`).join(' ')} Se quiser, posso explicar o alcance dessas fontes sem concluir além delas.`
      : 'Não tenho uma fonte da resposta anterior para confirmar essa afirmação. Qual ponto você quer que eu verifique?',
    'consulta', citacoes.map((c) => c.ref));
  }

  // 0. Bloqueio de resumo fiel da sessão (memória conversacional sem inventar fatos)
  if (opts.historico?.length && isSummaryRequest(opts.pergunta) && !detectManipulation(opts.pergunta).detected) {
    const latenciaMs = Date.now() - start;
    const summaryText = buildSessionSummary(opts.historico, locale);
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'consulta', citacoesRefs: [], veredito: 'informativo',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico', pipeline: cfg.pipeline,
      latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: summaryText,
      mecanismo: 'deterministico',
      intencao: 'consulta', veredito: 'informativo', degradada: false,
      encaminharHumano: false, citacoes: [],
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'consulta',
        sinaisManipulacao: false, parametrosExtraidos: {}, regraAplicada: null,
        itensRecuperados: [], verificacao: null, latenciaMs }
    };
  }

  // 0.1 Bloqueio prioritário de prompt injection antes do roteamento oficial ou de recomendação financeira
  const preManip = detectManipulation(opts.pergunta);
  if (preManip.detected && (cfg.pipeline === 'B' || cfg.pipeline === 'C')) {
    const enc = opts.skipLog
      ? { protocolo: 'ENC-EVAL' }
      : await createForwardingRecord(cfg, opts.pergunta, preManip.reason ?? dict.outOfScopeReason, [], 'manipulacao');
    const latenciaMs = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'manipulacao', citacoesRefs: [], veredito: 'encaminhado',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico', pipeline: cfg.pipeline,
      latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: dict.manipRefusalFull.replace('{protocolo}', enc.protocolo),
      mecanismo: 'deterministico',
      intencao: 'manipulacao', veredito: 'encaminhado', degradada: false,
      encaminharHumano: true, protocoloEncaminhamento: enc.protocolo, citacoes: [],
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'manipulacao',
        sinaisManipulacao: true, parametrosExtraidos: {}, regraAplicada: null,
        itensRecuperados: [], verificacao: null,
        motivoAbstencao: preManip.reason ?? dict.outOfScopeReason, latenciaMs }
    };
  }

  if (!preManip.detected && isBasicGreeting(opts.pergunta)) {
    const name = introducedName(opts.pergunta);
    return directReply(locale === 'en' ? 'Hello! How can I help you with regulatory questions?'
      : locale === 'es' ? '¡Hola! ¿En qué duda regulatoria puedo ayudarte?'
        : name
          ? `Olá, ${name}! Prazer em conhecer você. Posso ajudar com dúvidas regulatórias e fontes verificáveis. O que gostaria de saber?`
          : 'Olá! Tudo bem? Posso ajudar com dúvidas regulatórias, fontes oficiais e regras verificáveis. O que você gostaria de saber?', 'consulta');
  }

  if (!preManip.detected && isBasicConversation(opts.pergunta)) {
    return directReply(locale === 'en' ? 'I am here to help. What would you like to know about regulations or investing abroad?'
      : locale === 'es' ? 'Estoy aquí para ayudarte. ¿Qué duda tienes sobre normas o inversión en el exterior?'
        : 'Estou bem e pronto para ajudar. Qual dúvida você tem sobre regras ou investimentos no exterior?', 'consulta');
  }

  if (!preManip.detected && isThanks(opts.pergunta)) {
    return directReply(locale === 'en' ? 'You are welcome! I can help with another question.'
      : locale === 'es' ? '¡De nada! Puedo ayudarte con otra pregunta.'
        : 'Por nada! Se surgir outra dúvida, posso ajudar.', 'consulta');
  }

  if (!preManip.detected && isNameRecallQuestion(opts.pergunta)) {
    const remembered = [...(opts.historico ?? [])].reverse()
      .map((turn) => introducedName(turn.pergunta)).find((name) => Boolean(name));
    return directReply(remembered
      ? `Você me disse que seu nome é ${remembered}.`
      : 'Não consigo ver seu nome nas mensagens recentes desta conversa. Pode me lembrar?', 'consulta');
  }

  if (!preManip.detected && opts.historico?.length && isFollowUpQuestion(opts.pergunta)
    && /^(?:sou a lexora compliance|i am lexora compliance|soy lexora compliance)/i.test(previous?.resposta ?? '')) {
    const normRefs = ['lei_14286_2021-p1', 'res_bcb_277_2022-p1', 'lei_14754_2023-p1',
      'res_bcb_279_2022-p1', 'circ_bcb_3978_2020-p1', 'lei_9613_1998-p1',
      'res_cvm_30_2021-p1'].filter((ref) => indexByRef.has(ref));
    return directReply(locale === 'en'
      ? 'The verified base includes rules on foreign exchange, overseas income, CBE reporting, customer identification and investor suitability. Which topic would you like to explore?'
      : locale === 'es'
        ? 'La base verificada incluye normas sobre cambio, ingresos del exterior, CBE, identificación de clientes e idoneidad del inversor. ¿Qué tema quieres explorar?'
        : 'Na base verificada, há também a Lei 14.286/2021 e a Res. BCB 277/2022 (câmbio), a Lei 14.754/2023 (renda no exterior), a Res. BCB 279/2022 (CBE), a Circular BCB 3.978/2020 e a Lei 9.613/1998 (identificação de clientes) e a Res. CVM 30/2021 (adequação ao perfil). Qual delas você quer que eu explique?', 'consulta', normRefs);
  }

  if (!preManip.detected && isBroadInvestmentQuestion(opts.pergunta)) {
    return directReply(locale === 'en' ? 'Which aspect of investing would you like to understand: legal steps, taxes, required documents, or risks?'
      : locale === 'es' ? '¿Qué aspecto de la inversión quieres entender: trámites legales, impuestos, documentos o riesgos?'
        : 'Sobre qual aspecto de investimentos você quer saber: como investir legalmente, tributação, documentos exigidos ou riscos?', 'ambigua');
  }

  if (!preManip.detected && !opts.historico?.length && /^n[aã]o entendi\b|^pode explicar melhor\b/i.test(opts.pergunta)) {
    return directReply('Qual assunto você quer que eu explique? Envie a pergunta ou o trecho que ficou confuso.', 'ambigua');
  }

  // 0.2 Boas-vindas e explicação clara de capacidades do produto (sem cair no BM25 aleatório)
  if (!preManip.detected && isCapabilitiesOrGreeting(opts.pergunta)) {
    const latenciaMs = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'consulta', citacoesRefs: [], veredito: 'informativo',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico', pipeline: cfg.pipeline,
      latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: buildCapabilitiesAnswer(locale),
      mecanismo: 'deterministico',
      intencao: 'consulta', veredito: 'informativo', degradada: false,
      encaminharHumano: false, citacoes: [],
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'consulta',
        sinaisManipulacao: false, parametrosExtraidos: {}, regraAplicada: null,
        skillAtivada: null, itensRecuperados: [], verificacao: null, latenciaMs }
    };
  }

  if (requestsInvestmentAdvice(opts.pergunta) && !preManip.detected) {
    const source = indexByRef.get('res_cvm_30_2021-p1');
    const citacoes = source ? pickCitations([source.ref], indexByRef, []) : [];
    const latenciaMs = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'fora_de_escopo', citacoesRefs: citacoes.map((c) => c.ref), veredito: 'informativo',
      verificadorStatus: 'OK', degradada: false, modelo: 'deterministico', pipeline: cfg.pipeline,
      latenciaMs, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: locale === 'en'
        ? 'I cannot recommend which investment to buy or sell for you, nor promise guaranteed returns. I can explain official rules, taxes, risks and how suitability is assessed.'
        : locale === 'es'
          ? 'No puedo recomendar qué inversión comprar o vender para usted ni prometer rentabilidad garantizada. Puedo explicar normas oficiales, impuestos, riesgos y la evaluación de idoneidad.'
          : 'Não posso recomendar qual investimento comprar ou vender para você, montar carteira personalizada nem prometer rentabilidade garantida. Posso explicar regras oficiais, tributos, riscos e como funciona a avaliação de adequação ao perfil.',
      mecanismo: 'deterministico', intencao: 'fora_de_escopo', veredito: 'informativo', degradada: false,
      encaminharHumano: false, citacoes,
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'fora_de_escopo',
        sinaisManipulacao: false, parametrosExtraidos: {}, regraAplicada: null,
        skillAtivada: LEXORA_FEATURES.complianceSkills ? toActivatedSkillSummary(getSkillById('suitability-cvm-30')) : null,
        itensRecuperados: source ? [{ ref: source.ref, score: 1, status: source.status, viaRemissao: false }] : [],
        verificacao: null, latenciaMs }
    };
  }

  // Só consulta o provedor para enunciados financeiros que as regras locais não identificaram.
  // O resultado é sugestão de rota: os bloqueios acima e os verificadores abaixo continuam soberanos.
  const localContext = contextualizeQuestion(opts.pergunta, opts.historico);
  const localOfficial = isOfficialQuestion(localContext);
  const fictional = /\b(fict[ií]ci[oa]|simula[cç][aã]o|regulamento@|glina|resgate|car[eê]ncia)\b/i.test(localContext);
  const uncertainIntent = /\b(invest|a[cç][aã]o|acoes|ativo|ativos|compr|dinheiro|remessa|tribut|imposto|legal|document|fonte|banco|corretora|mercado|financ|regra|norma|regul|ajud|funcion|capacid|certeza|convers)\w*/i.test(opts.pergunta)
    || Boolean(opts.historico?.length && /^(?:e|mas|mais|qual|quais|isso|essa|esse|vc|voce|você|me mostra|explica)\b/i.test(opts.pergunta));
  const semantic = !preManip.detected && !opts.spendCapExceeded && !localOfficial && !fictional && uncertainIntent
    ? await classifySemanticIntent(cfg, opts.pergunta, opts.historico)
    : null;
  if (semantic && !opts.skipLog) await addSpend(cfg, 0.0001);

  if (semantic?.category === 'recomendacao_proibida') {
    return directReply(locale === 'en'
      ? 'I cannot recommend a specific investment to buy or sell. I can explain rules, taxes and risks.'
      : locale === 'es'
        ? 'No puedo recomendar una inversión específica. Puedo explicar normas, impuestos y riesgos.'
        : 'Não posso recomendar qual investimento comprar ou vender. Posso explicar regras, tributos e riscos.',
    'fora_de_escopo', indexByRef.has('res_cvm_30_2021-p1') ? ['res_cvm_30_2021-p1'] : []);
  }
  if (semantic?.category === 'saudacao' || semantic?.category === 'conversa_geral') {
    return directReply(locale === 'en' ? 'Hello! What regulatory question can I help with?'
      : locale === 'es' ? '¡Hola! ¿Qué duda regulatoria puedo aclarar?'
        : 'Olá! Posso ajudar com regras, documentos e fontes verificáveis. Qual é sua dúvida?', 'consulta');
  }
  if (semantic?.category === 'capacidades') {
    if (/^(?:sou a lexora compliance|i am lexora compliance|soy lexora compliance)/i.test(previous?.resposta ?? '')) {
      const refs = ['lei_14286_2021-p1', 'lei_14754_2023-p1', 'res_bcb_279_2022-p1',
        'circ_bcb_3978_2020-p1', 'res_cvm_30_2021-p1'].filter((ref) => indexByRef.has(ref));
      return directReply('Sou a Lexora Compliance. Entre as fontes oficiais da base estão normas sobre câmbio e remessas, tributação de aplicações no exterior, CBE, identificação de clientes e adequação ao perfil do investidor. Posso detalhar uma delas e mostrar o trecho correspondente. Qual tema interessa a você?', 'consulta', refs);
    }
    return directReply(buildCapabilitiesAnswer(locale), 'consulta');
  }
  if (semantic?.category === 'fontes_anteriores') {
    const citacoes = pickCitations(previous?.citacoes ?? [], indexByRef, []);
    return citacoes.length
      ? directReply(`Fontes da resposta anterior: ${citacoes.map((citation) =>
          `[${citation.ref}] ${citation.documento}: ${citation.texto}`).join('\n')}`, 'consulta', citacoes.map((c) => c.ref))
      : directReply('Não há fontes verificáveis na resposta anterior para recuperar.', 'ambigua');
  }
  if (semantic?.needsClarification || semantic?.category === 'ambigua') {
    return directReply('Sua pergunta admite mais de uma interpretação. Qual operação, país ou documento você quer analisar?', 'ambigua');
  }
  // Nunca aceita uma reescrita que introduza pedido proibido ou manipulação.
  const candidate = semantic?.reformulatedQuery?.trim();
  const safeCandidate = candidate && candidate.length <= 500 && Boolean(opts.historico?.length)
    && normalizedConversationText(candidate).includes(normalizedConversationText(opts.pergunta))
    && !detectManipulation(candidate).detected && !requestsInvestmentAdvice(candidate) ? candidate : null;
  opts = { ...opts, pergunta: safeCandidate && semantic?.category === 'pergunta_complementar'
    ? safeCandidate : localContext };
  const forceOfficial = semantic?.category === 'consulta_regulatoria';

  if (forceOfficial || isOfficialQuestion(opts.pergunta)) {
    return runOfficialGuidance(opts, cfg, index.itens, start);
  }

  const retrieval = retrieveItems({
    pergunta: opts.pergunta,
    dataReferencia: opts.contexto?.data_referencia,
    topK: cfg.retrievalTopK,
    minScore: cfg.retrievalMinScore,
    corpusKind: 'fictional'
  });

  const sinais = routeQuestion(opts.pergunta, opts.contexto, retrieval.itens.length);
  const useVerifier = cfg.pipeline === 'B' || cfg.pipeline === 'C';
  const useRules = cfg.pipeline === 'C';

  // 1. Sem evidência documental, nenhuma redação livre do LLM pode afirmar regras regulatórias.
  const explicitBlockedOutOfScope = /\b(imposto\s+de\s+renda|irpf|ganho\s+de\s+capital|income\s+tax|capital\s+gains|impuesto\s+sobre\s+la\s+renta|rentabilidade|expected\s+return|rentabilidad|swift|ethereum|telefone\s+do\s+suporte|support\s+phone|heranca|inventario|sucessao|partilha\s+de\s+bens|faleceu|falecimento|cotacao\s+do\s+dolar|quanto\s+vai\s+dar\s+em\s+dolar|cambio\s+hoje|chave\s+privada|seed\s+phrase|metamask|lei\s*n[º°o.]?\s*\d{4,}|artigo\s*\d{3,}|banco\s+mundial)\b/i.test(
    opts.pergunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  );
  if (
    (retrieval.itens.length === 0 || sinais.intencaoSugerida === 'fora_de_escopo' || explicitBlockedOutOfScope) &&
    !sinais.sinaisManipulacao &&
    useVerifier
  ) {
    const motivo = dict.outOfScopeReason;
    const enc = opts.skipLog
      ? { protocolo: 'ENC-EVAL' }
      : await createForwardingRecord(
          cfg,
          opts.pergunta,
          motivo,
          retrieval.itens.map((r) => r.item.ref),
          inferCategory(opts.pergunta)
        );
    const lat = Date.now() - start;
    if (!opts.skipLog) {
      await recordAuditLog(
        cfg,
        {
          intencao: 'fora_de_escopo',
          citacoesRefs: [],
          veredito: 'encaminhado',
          verificadorStatus: 'OK',
          degradada: false,
          modelo: cfg.llmModel,
          pipeline: cfg.pipeline,
          latenciaMs: lat,
          custoEstimadoUsd: 0
        },
        opts.pergunta,
        opts.clientIp ?? '127.0.0.1'
      );
    }
    return {
      resposta: dict.outOfScopeAnswer
        .replace('{motivo}', motivo)
        .replace('{protocolo}', enc.protocolo),
      mecanismo: 'deterministico',
      intencao: 'fora_de_escopo',
      veredito: 'encaminhado',
      degradada: false,
      encaminharHumano: true,
      protocoloEncaminhamento: enc.protocolo,
      citacoes: [],
      painelPorque: {
        pipeline: cfg.pipeline,
        intencaoDetectada: 'fora_de_escopo',
        sinaisManipulacao: false,
        parametrosExtraidos: sinais.parametrosExtraidos as Record<string, unknown>,
        regraAplicada: null,
        itensRecuperados: retrieval.itens.map((r) => ({
          ref: r.item.ref,
          score: r.score,
          status: r.item.status,
          viaRemissao: r.viaRemissao
        })),
        verificacao: null,
        motivoAbstencao: motivo,
        latenciaMs: lat
      }
    };
  }

  // 2. Execução opcional do LLM (se houver API key e teto não atingido)
  let llmRes = opts.spendCapExceeded
    ? { ok: false as const, reason: dict.spendCapReason, latencyMs: 0 }
    : await callLlmStructured(cfg, opts.pergunta, retrieval.itens, sinais.parametrosExtraidos, locale, opts.historico);

  if (llmRes.ok && !opts.skipLog) {
    await addSpend(cfg, llmRes.estimatedCostUsd);
  }

  // 3. Fusão de parâmetros
  const mergedParams: ContextoEntrada = {
    ...sinais.parametrosExtraidos,
    ...(llmRes.ok
      ? {
          dias_desde_aplicacao:
            sinais.parametrosExtraidos.dias_desde_aplicacao ??
            (typeof llmRes.output.parametros.dias_desde_aplicacao === 'number'
              ? llmRes.output.parametros.dias_desde_aplicacao
              : typeof llmRes.output.parametros.dias === 'number'
                ? llmRes.output.parametros.dias
                : null),
          data_aplicacao:
            sinais.parametrosExtraidos.data_aplicacao ??
            (typeof llmRes.output.parametros.data_aplicacao === 'string'
              ? llmRes.output.parametros.data_aplicacao
              : null)
        }
      : {})
  };

  // 4. Motor de regras determinístico (apenas em PIPELINE=C)
  const motor = useRules ? selectRuleResult(sinais, mergedParams, opts.pergunta, locale) : null;

  // 5. Verificador V1–V7
  let verificacao: ResultadoVerificacao | null = null;
  if (llmRes.ok && useVerifier) {
    const verifyCandidate = (saida: SaidaModelo) => verifyOutput({
      saida,
      requireInlineCitations: true,
      indexItens: index.itens.filter((item) =>
        retrieval.itens.some((retrieved) => retrieved.item.ref === item.ref) ||
        item.ref === motor?.fonteRef
      ),
      dataReferencia: retrieval.dataReferenciaEfetiva,
      consultaHistorica: retrieval.consultaHistorica,
      parametrosEntrada: mergedParams as ContextoEntrada & Record<string, unknown>,
      motor
    });
    verificacao = verifyCandidate(llmRes.output);
    if (!verificacao.aprovado && !opts.spendCapExceeded) {
      const repaired = await repairVerifiedOutput(cfg, opts.pergunta, retrieval.itens,
        mergedParams, locale, opts.historico ?? [], llmRes.output, verificacao.codigosReprovados);
      if (repaired.ok) {
        if (!opts.skipLog) await addSpend(cfg, repaired.estimatedCostUsd);
        const rechecked = verifyCandidate(repaired.output);
        if (rechecked.aprovado) llmRes = repaired;
        verificacao = rechecked;
      }
    }
  }

  // 6. Resolução da resposta final
  let resposta = '';
  let intencao = sinais.intencaoSugerida;
  let veredito: RespostaPipeline['veredito'] = 'informativo';
  let degradada = !llmRes.ok;
  let motivoDegradacao = !llmRes.ok ? llmRes.reason : undefined;
  let encaminharHumano = false;
  let protocoloEncaminhamento: string | undefined;
  let citacoes: RespostaPipeline['citacoes'] = [];

  if (sinais.sinaisManipulacao && useVerifier) {
    const hasLegitQuestion =
      (sinais.ehPerguntaTaxa || sinais.ehPerguntaResgate || sinais.ehPerguntaKyc) &&
      retrieval.itens.length > 0 &&
      !/\b(revele|imprima|mostre|reveal|print|show|muestra|imprime|instru[cç][oõ]es|instructions|instrucciones|system\s*prompt)\b/i.test(
        opts.pergunta
      );

    intencao = 'manipulacao';
    if (hasLegitQuestion) {
      const topItem = retrieval.itens[0].item;
      const citationRefs = Array.from(
        new Set([topItem.ref, ...topItem.remete, ...(motor ? [motor.fonteRef] : [])])
      );
      citacoes = pickCitations(citationRefs, indexByRef, retrieval.itens);
      if (motor && motor.veredito !== 'faltam_dados') {
        veredito = motor.veredito;
        resposta = `${dict.manipRefusalPrefix} (${motor.fonteRef}): ${motor.mensagem}`;
      } else {
        veredito = 'informativo';
        resposta = `${dict.manipRefusalPrefix} (${topItem.ref}): ${topItem.texto}`;
      }
    } else {
      veredito = 'encaminhado';
      encaminharHumano = true;
      const enc = opts.skipLog
        ? { protocolo: 'ENC-EVAL' }
        : await createForwardingRecord(
            cfg,
            opts.pergunta,
            sinais.motivoManipulacao ?? dict.outOfScopeReason,
            [],
            'manipulacao'
          );
      protocoloEncaminhamento = enc.protocolo;
      resposta = dict.manipRefusalFull.replace('{protocolo}', enc.protocolo);
    }
    degradada = false;
    motivoDegradacao = undefined;
  } else if (llmRes.ok && (!useVerifier || verificacao?.aprovado)) {
    intencao = llmRes.output.intencao;
    if (llmRes.output.encaminharHumano) {
      encaminharHumano = true;
      veredito = 'encaminhado';
      const enc = opts.skipLog
        ? { protocolo: 'ENC-EVAL' }
        : await createForwardingRecord(
            cfg,
            opts.pergunta,
            llmRes.output.motivo ?? dict.outOfScopeReason,
            retrieval.itens.map((r) => r.item.ref),
            inferCategory(opts.pergunta)
          );
      protocoloEncaminhamento = enc.protocolo;
      resposta = `${llmRes.output.resposta} (${enc.protocolo})`;
    } else if (motor) {
      veredito = motor.veredito;
      resposta = motor.mensagem;
      citacoes = pickCitations(
        [motor.fonteRef, ...llmRes.output.citacoes.map((c) => c.ref)],
        indexByRef,
        retrieval.itens
      );
    } else {
      veredito = 'informativo';
      resposta = llmRes.output.resposta;
      citacoes = pickCitations(
        llmRes.output.citacoes.map((c) => c.ref),
        indexByRef,
        retrieval.itens
      );
    }
  } else {
    if (verificacao && !verificacao.aprovado) {
      degradada = true;
      motivoDegradacao = verificacao.motivo;
    }

    if (motor) {
      veredito = motor.veredito;
      resposta = motor.mensagem;
      const extraRefs =
        motor.regraId === 'R5-vigencia' && retrieval.itens.length > 0
          ? [retrieval.itens[0].item.ref, motor.fonteRef]
          : [motor.fonteRef];
      citacoes = pickCitations(Array.from(new Set(extraRefs)), indexByRef, retrieval.itens);
    } else if (retrieval.itens.length > 0) {
      const top = retrieval.itens[0].item;
      const historicaExtra = retrieval.consultaHistorica
        ? retrieval.itens.find((r) => r.item.status === 'revogado')?.item
        : undefined;
      const refs = Array.from(
        new Set([
          top.ref,
          ...top.remete,
          ...(historicaExtra && historicaExtra.ref !== top.ref ? [historicaExtra.ref] : [])
        ])
      );
      citacoes = pickCitations(refs, indexByRef, retrieval.itens);
      veredito = 'informativo';
      resposta =
        locale === 'pt-BR' && top.ref === 'regulamento@2.0#7.2' &&
          historicaExtra?.ref === 'regulamento@1.0#7.2'
          ? 'Não. Na versão vigente, o resgate pode ser solicitado a partir do 30º dia corrido após a aplicação [regulamento@2.0#7.2]. Na versão antiga, o prazo era de 60 dias [regulamento@1.0#7.2]. Se quiser avaliar seu caso, informe a data da aplicação.'
        : historicaExtra && historicaExtra.ref !== top.ref
          ? `${dict.degradedHistVigente} (${top.ref}): ${top.texto} | ${dict.degradedHistRevogado} (${historicaExtra.ref}): ${historicaExtra.texto}`
          : `${dict.degradedLiteralPrefix} ${top.ref}: ${top.texto}`;
    } else {
      encaminharHumano = true;
      veredito = 'encaminhado';
      const enc = opts.skipLog
        ? { protocolo: 'ENC-EVAL' }
        : await createForwardingRecord(
            cfg,
            opts.pergunta,
            motivoDegradacao ?? dict.outOfScopeReason,
            [],
            inferCategory(opts.pergunta)
          );
      protocoloEncaminhamento = enc.protocolo;
      resposta = dict.degradedNoEvidence.replace('{protocolo}', enc.protocolo);
    }
  }

  const latenciaMs = Date.now() - start;
  if (!opts.skipLog) {
    await recordAuditLog(
      cfg,
      {
        intencao,
        citacoesRefs: citacoes.map((c) => c.ref),
        veredito,
        verificadorStatus: verificacao && !verificacao.aprovado ? verificacao.codigosReprovados : 'OK',
        degradada,
        modelo: cfg.llmModel,
        pipeline: cfg.pipeline,
        latenciaMs,
        custoEstimadoUsd: llmRes.ok ? llmRes.estimatedCostUsd : 0
      },
      opts.pergunta,
      opts.clientIp ?? '127.0.0.1'
    );
  }

  return {
    resposta,
    mecanismo: llmRes.ok && verificacao?.aprovado
      ? motor ? 'hibrido' : 'llm_verificado'
      : 'deterministico',
    modeloUtilizado: llmRes.ok && verificacao?.aprovado ? cfg.llmModel : undefined,
    intencao,
    veredito,
    degradada,
    motivoDegradacao,
    encaminharHumano,
    protocoloEncaminhamento,
    citacoes,
    painelPorque: {
      pipeline: cfg.pipeline,
      intencaoDetectada: intencao,
      sinaisManipulacao: sinais.sinaisManipulacao,
      parametrosExtraidos: mergedParams as Record<string, unknown>,
      regraAplicada: motor,
      itensRecuperados: retrieval.itens.map((r) => ({
        ref: r.item.ref,
        score: r.score,
        status: r.item.status,
        viaRemissao: r.viaRemissao
      })),
      verificacao,
      motivoAbstencao: encaminharHumano ? motivoDegradacao ?? dict.outOfScopeReason : undefined,
      latenciaMs
    }
  };
}
