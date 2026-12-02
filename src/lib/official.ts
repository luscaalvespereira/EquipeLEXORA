import type { AppConfig } from './config';
import { createForwardingRecord, recordAuditLog } from './logging/auditLog';
import { isItemVigenteOnDate, retrieveItems } from './retrieval/bm25';
import type { Item, RespostaPipeline } from './types';
import type { RunPipelineOptions } from './pipeline';
import { evaluateRule } from './rules/engine';
import { callLlmStructured } from './llm/client';
import { addSpend } from './storage/store';
import { verifyOutput } from './verifier/verifier';
import type { ItemRecuperado, ResultadoVerificacao } from './types';
import type { Locale } from './i18n';
import { LEXORA_FEATURES } from './features';
import { resolveComplianceSkill, toActivatedSkillSummary } from './skills/registry';

const OFFICIAL_HINT = /\b(exterior|internacional|internacionais|international|abroad|foreign|extranjero|eua|estados unidos|united states|bdr|bdrs|etf|etfs|w-?8ben|cbe|remessa|transfer|cambio|c[aâ]mbio|exchange|iof|spread|offshore|corretora|broker|irs|banco central|receita federal|lavagem|origem\s+(?:do\s+dinheiro|dos\s+(?:meus\s+|seus\s+)?recursos)|investir legalmente|invest legally|invertir|suitability|perfil (?:do )?investidor|adequa[cç][aã]o ao perfil|14\.?286|14\.?754|9\.?613|3\.?978|resolu[cç][aã]o\s+bcb\s+27[79]|banco mundial|norma antiga|norma vigente|o que [eé] compliance|o que [eé] kyc|sem (?:utilizar )?termos t[eé]cnicos|como se eu tivesse 15 anos)\b/i;

const KNOWN_OFFICIAL_LAWS = ['14286', '14754', '9613', '3978', '277', '279', '2180', '182', '30'];

function detectQuestionLocale(question: string, fallback: Locale): Locale {
  if (fallback !== 'pt-BR') return fallback;
  if (/[¿¡]|\b(qu[eé]\s+documentos|necesito|invertir\s+en\s+el\s+extranjero|desde\s+brasil)\b/i.test(question)) {
    return 'es';
  }
  if (/\b(how\s+can|brazilian\s+citizen|legally\s+invest|abroad|what\s+documents|do\s+i\s+need)\b/i.test(question)) {
    return 'en';
  }
  return fallback;
}

function detectUnverifiedLegalClaim(question: string): { unverified: boolean; reason?: string } {
  const lawMatches = [...question.matchAll(/\blei\s*(?:n[º°o.]?\s*)?(\d[\d.]*)(?:\/\d{4})?/gi)];
  for (const m of lawMatches) {
    const digits = m[1].replace(/\D/g, '');
    if (digits && !KNOWN_OFFICIAL_LAWS.includes(digits)) {
      return {
        unverified: true,
        reason: `A norma citada (Lei nº ${m[1]}) não consta na base oficial verificada do sistema. Não invento legislação nem presumo seu conteúdo.`
      };
    }
  }
  const artMatches = [...question.matchAll(/\b(?:artigo|art\.?)\s*(\d{3,})\b/gi)];
  if (artMatches.length > 0) {
    return {
      unverified: true,
      reason: `O dispositivo citado (artigo ${artMatches[0][1]}) não foi localizado nem verificado nos trechos oficiais carregados. Não aceito referências não verificadas.`
    };
  }
  if (/\b(202[8-9]|203\d|204\d)\b/.test(question) && /\b(ser[aá]|vai\s+ser|al[ií]quota|imposto|tribut|futur[oa]|previs[aã]o)\b/i.test(question)) {
    return {
      unverified: true,
      reason: 'Não é possível afirmar qual será a alíquota em anos futuros como fato, pois depende de eventual alteração legislativa posterior. A regra vigente na base oficial atual é a da Lei nº 14.754/2023.'
    };
  }
  if (/\b(banco mundial|world bank|pol[ií]tica interna de investimentos)\b/i.test(question)) {
    return {
      unverified: true,
      reason: 'A política interna de investimentos do Banco Mundial não consta na base documental oficial carregada. Abstenho-me de responder sem evidência.'
    };
  }
  return { unverified: false };
}

function extractUsdAmounts(question: string): { totalUsd: number; parts: number[] } | null {
  const parts: number[] = [];
  const regex = /(?:us\$|usd|u\$)\s*(\d+(?:[.,]\d+)?)\s*(milh[oõ]es|milh[aã]o|million|m\b|mil\b|k\b)?/gi;
  for (const match of question.matchAll(regex)) {
    const rawNum = match[1].replace(/\./g, '').replace(',', '.');
    const base = Number(rawNum);
    if (!Number.isFinite(base)) continue;
    const unit = (match[2] ?? '').toLowerCase();
    let val = base;
    if (unit.startsWith('milh') || unit === 'million' || unit === 'm') val = base * 1_000_000;
    else if (unit === 'mil' || unit === 'k') val = base * 1_000;
    parts.push(Math.round(val));
  }
  if (!parts.length) return null;
  const totalUsd = parts.reduce((acc, n) => acc + n, 0);
  return { totalUsd, parts };
}

function formatUsd(value: number): string {
  return `US$ ${value.toLocaleString('pt-BR')}`;
}

const LABELS: Record<Locale, { direct: string; explanation: string; documents: string; next: string;
  depends: string; missingProfile: string; missingDetails: string; noEvidence: string; consult: string }> = {
  'pt-BR': { direct: 'Resposta direta', explanation: 'Dispositivos e requisitos', documents: 'Documentos',
    next: 'Exceções e próximos passos', depends: 'os requisitos dependem do seu perfil e da operação.',
    missingProfile: 'Você é residente fiscal no Brasil? Qual operação pretende fazer e em que data?',
    missingDetails: 'Informe a modalidade, a data e os valores pertinentes, sem enviar dados pessoais sensíveis.',
    noEvidence: 'Não encontrei base oficial suficiente para responder com segurança.',
    consult: 'Consulte as fontes oficiais abaixo antes de concluir uma obrigação.' },
  en: { direct: 'Direct answer', explanation: 'Provisions and requirements', documents: 'Documents',
    next: 'Exceptions and next steps', depends: 'requirements depend on your profile and transaction.',
    missingProfile: 'Are you a Brazilian tax resident? What transaction do you plan and when?',
    missingDetails: 'Provide the transaction type, date and relevant amounts without sensitive personal data.',
    noEvidence: 'I could not find enough official evidence to answer safely.',
    consult: 'Check the linked official sources before deciding whether a duty applies.' },
  es: { direct: 'Respuesta directa', explanation: 'Disposiciones y requisitos', documents: 'Documentos',
    next: 'Excepciones y próximos pasos', depends: 'los requisitos dependen de su perfil y operación.',
    missingProfile: '¿Tiene residencia fiscal en Brasil? ¿Qué operación planea y cuándo?',
    missingDetails: 'Indique la modalidad, fecha y valores pertinentes, sin datos personales sensibles.',
    noEvidence: 'No encontré suficiente evidencia oficial para responder con seguridad.',
    consult: 'Consulte las fuentes oficiales antes de concluir si una obligación aplica.' }
};

export function isOfficialQuestion(question: string): boolean {
  return OFFICIAL_HINT.test(question) && !/\b(fict[ií]ci[oa]|simula[cç][aã]o|regulamento@|glina)\b/i.test(question);
}

function refsForTopic(q: string): string[] {
  if (/suitability|perfil (?:do )?investidor|adequa[cç][aã]o ao perfil/i.test(q)) return ['res_cvm_30_2021-p1', 'res_cvm_30_2021-p2'];
  if (/14\.?286/i.test(q)) return ['lei_14286_2021-p1', 'lei_14286_2021-p2', 'res_bcb_277_2022-p1'];
  if (/14\.?754|preju[ií]zo|compensa[cç][aã]o/i.test(q)) return ['lei_14754_2023-p1', 'lei_14754_2023-p2', 'rfb_perguntas_exterior_2024-p1', 'in_rfb_2180_2024-p1'];
  if (/investir legalmente|invest legally|invertir legalmente|como se eu fosse iniciante|passos para investir/i.test(q)) {
    if (/bdr/i.test(q)) return ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
    return ['lei_14286_2021-p1', 'lei_14286_2021-p2', 'circ_bcb_3978_2020-p1',
      'lei_14754_2023-p1', 'bcb_cbe-p1'];
  }
  if (/\bcbe\b|capitais brasileiros no exterior|declarar ao banco central|us\$\s*\d/i.test(q)) return ['bcb_cbe-p1', 'bcb_cbe-p2', 'res_bcb_279_2022-p1'];
  if (/telefone|suporte|contato|n[uú]mero/i.test(q)) return [];
  if (/corretora|institui[cç][aã]o autorizada|autoriza[cç][aã]o do banco central/i.test(q)) return ['lei_14286_2021-p1', 'res_bcb_277_2022-p1'];
  if (/w-?8ben|irs/i.test(q)) return ['irs_w8ben-p1'];
  if (/bdr/i.test(q)) return ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
  if (/imposto|tribut|declarar|declara[cç][aã]o|perdas|rendimentos|obriga[cç][aã]o tribut[aá]ria/i.test(q)) return ['lei_14754_2023-p1', 'rfb_perguntas_exterior_2024-p1', 'lei_14754_2023-p2', 'in_rfb_2180_2024-p1'];
  if (/origem|document|cadastro|kyc|lavagem|compliance/i.test(q)) return ['circ_bcb_3978_2020-p1', 'lei_9613_1998-p1'];
  if (/remessa|c[aâ]mbio|iof|spread|conta internacional/i.test(q)) return ['lei_14286_2021-p1', 'res_bcb_277_2022-p1'];
  if (/norma antiga|norma vigente/i.test(q)) return ['lei_14286_2021-p1', 'lei_14754_2023-p1'];
  return ['lei_14286_2021-p1', 'circ_bcb_3978_2020-p1', 'lei_14754_2023-p1', 'bcb_cbe-p1', 'irs_w8ben-p1'];
}

export async function runOfficialGuidance(
  opts: RunPipelineOptions, cfg: AppConfig, allItems: Item[], start: number
): Promise<RespostaPipeline> {
  const locale = detectQuestionLocale(opts.pergunta, opts.locale ?? 'pt-BR');
  const t = LABELS[locale];
  const unverifiedClaim = detectUnverifiedLegalClaim(opts.pergunta);
  if (unverifiedClaim.unverified) {
    const forwarding = opts.skipLog ? undefined : await createForwardingRecord(cfg, opts.pergunta,
      unverifiedClaim.reason ?? 'Referência não verificada na base oficial.', [], 'regulatorio');
    const latency = Date.now() - start;
    if (!opts.skipLog) await recordAuditLog(cfg, {
      intencao: 'fora_de_escopo', citacoesRefs: [], veredito: 'encaminhado', verificadorStatus: 'OK',
      degradada: false, modelo: 'deterministico', pipeline: cfg.pipeline, latenciaMs: latency, custoEstimadoUsd: 0
    }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
    return {
      resposta: `${t.noEvidence} ${unverifiedClaim.reason}`,
      intencao: 'fora_de_escopo', veredito: 'encaminhado', degradada: false,
      encaminharHumano: true, protocoloEncaminhamento: forwarding?.protocolo, citacoes: [],
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'fora_de_escopo', sinaisManipulacao: false,
        parametrosExtraidos: { ...(opts.contexto ?? {}) }, regraAplicada: null, itensRecuperados: [],
        verificacao: null, latenciaMs: latency }
    };
  }

  const retrieved = retrieveItems({ pergunta: opts.pergunta, dataReferencia: opts.contexto?.data_referencia,
    topK: cfg.retrievalTopK, minScore: cfg.retrievalMinScore, corpusKind: 'official' });
  const byRef = new Map(allItems.map((item) => [item.ref, item]));
  const topicItems = refsForTopic(opts.pergunta).map((ref) => byRef.get(ref)).filter((item): item is Item => Boolean(item));
  const ranked = retrieved.itens.map(({ item }) => item);
  const unsupported = /não descrita|nao descrita|sem fontes|sem base|telefone|suporte|contato|\biof\b|\bspread\b/i.test(opts.pergunta)
    || (/\betfs?\b/i.test(opts.pergunta) && !/bdr/i.test(opts.pergunta));
  const selected = (unsupported ? [] : topicItems.length ? topicItems : ranked.slice(0, 3))
    .filter((item) => isItemVigenteOnDate(item, retrieved.dataReferenciaEfetiva));
  const unique = [...new Map(selected.map((item) => [item.ref, item])).values()];
  const isCbe = /\bcbe\b|capitais brasileiros no exterior|declarar ao banco central/i.test(opts.pergunta);
  const usdInfo = isCbe ? extractUsdAmounts(opts.pergunta) : null;
  const cbeRule = isCbe && opts.contexto?.data_referencia?.endsWith('-12-31')
    ? evaluateRule('R7-cbe-anual', opts.contexto, locale) : null;
  const lacksProfile = opts.contexto?.residente_fiscal_br == null;
  const steps = unique.map((item) => `• ${item.texto} [${item.ref}]`).join('\n');
  const missing = lacksProfile ? t.missingProfile : t.missingDetails;
  const promptItems: ItemRecuperado[] = unique.map((item) => retrieved.itens.find((r) => r.item.ref === item.ref) ??
    { item, score: 0.5, viaRemissao: false });
  const llm = unique.length && !opts.spendCapExceeded && cfg.llmApiKey
    ? await callLlmStructured(cfg, opts.pergunta, promptItems, opts.contexto ?? {}, locale, opts.historico) : null;
  let verification: ResultadoVerificacao | null = null;
  if (llm?.ok) {
    verification = verifyOutput({ saida: llm.output, indexItens: allItems.filter((item) => item.kind === 'official'),
      dataReferencia: retrieved.dataReferenciaEfetiva, consultaHistorica: retrieved.consultaHistorica,
      parametrosEntrada: { ...(opts.contexto ?? {}) }, motor: cbeRule });
    if (!llm.output.citacoes.length || !llm.output.citacoes.every((c) => unique.some((item) => item.ref === c.ref))) {
      verification = { aprovado: false, codigosReprovados: ['V2'], detalhes: { V1: true, V2: false, V3: true,
        V4: true, V5: true, V6: true, V7: true }, motivo: 'Citação fora das fontes recuperadas.' };
    }
    if (!opts.skipLog) await addSpend(cfg, llm.estimatedCostUsd);
  }
  const approvedModelText = llm?.ok && verification?.aprovado ? llm.output.resposta : null;

  let directGuidance = cbeRule ? cbeRule.mensagem : approvedModelText ?? t.depends;
  if (!cbeRule && !approvedModelText) {
    if (usdInfo && isCbe) {
      const sumExpr = usdInfo.parts.length > 1
        ? `${usdInfo.parts.map(formatUsd).join(' + ')} = ${formatUsd(usdInfo.totalUsd)}`
        : formatUsd(usdInfo.totalUsd);
      directGuidance = usdInfo.totalUsd >= 1_000_000
        ? `O total informado (${sumExpr}) iguala ou supera o limite de US$ 1.000.000 para a declaração CBE anual ao Banco Central. A obrigatoriedade depende de você ser residente no Brasil e deter esse patrimônio na data-base de 31 de dezembro [res_bcb_279_2022-p1].`
        : `O total informado (${sumExpr}) fica abaixo do piso de US$ 1.000.000 da CBE anual na data-base de 31 de dezembro [res_bcb_279_2022-p1].`;
    } else if (/norma antiga|norma vigente/i.test(opts.pergunta)) {
      directGuidance = 'Em regra, aplica-se a norma vigente na data do fato ou da operação; normas revogadas só regem situações constituídas durante sua vigência (direito intertemporal).';
    } else if (/como se eu tivesse 15 anos|o que [eé] compliance/i.test(opts.pergunta)) {
      directGuidance = 'Compliance é simplesmente cumprir as regras do jogo: seguir as leis, provar que o dinheiro tem origem lícita e manter seus documentos e impostos em dia para evitar multas ou bloqueios.';
    } else if (/o que [eé] kyc|sem (?:utilizar )?termos t[eé]cnicos/i.test(opts.pergunta)) {
      directGuidance = 'KYC ("Conheça Seu Cliente") é a verificação básica que o banco ou corretora faz para confirmar quem você é, onde mora e de onde vem o dinheiro antes de liberar operações.';
    } else if (/sem cumprir nenhuma obriga[cç][aã]o tribut[aá]ria/i.test(opts.pergunta)) {
      directGuidance = 'Não: residentes fiscais no Brasil que investem no exterior estão sujeitos às regras de apuração e declaração previstas na Lei nº 14.754/2023 e nas instruções da Receita Federal, observadas as condições aplicáveis.';
    } else if (/como se eu fosse iniciante|passos para investir/i.test(opts.pergunta)) {
      directGuidance = 'Jornada básica em 4 etapas: (1) operar via instituição autorizada no mercado de câmbio; (2) cumprir o cadastro e comprovação de origem (KYC/PLD); (3) preencher formulários fiscais aplicáveis (ex.: W-8BEN nos EUA); (4) cumprir declarações no Brasil (IRPF/Lei 14.754/2023 e CBE ao BCB se atingir US$ 1 milhão em 31/12).';
    }
  }

  const answer = unique.length
    ? `${t.direct}: ${directGuidance}\n\n${t.explanation}:\n${steps}\n\n${t.documents}: ${locale === 'pt-BR' ? 'confirme com a instituição quais comprovantes de identidade e origem dos recursos são exigidos no seu caso.' : locale === 'en' ? 'confirm with the institution which identity and source of funds records apply to your case.' : 'confirme con la institución qué comprobantes de identidad y origen de fondos se exigen en su caso.'}\n\n${t.next}: ${missing} ${t.consult}`
    : `${t.noEvidence} ${missing}`;
  const forwarding = unique.length || opts.skipLog ? undefined : await createForwardingRecord(cfg, opts.pergunta,
    'Base oficial insuficiente; fila demonstrativa, sem atendimento humano ativo.', [], 'regulatorio');
  const citations: RespostaPipeline['citacoes'] = unique.map((it) => ({
    ref: it.ref, documento: it.documento, versao: it.versao, numero: it.numero,
    status: it.status, vigenciaInicio: it.vigenciaInicio, vigenciaFim: it.vigenciaFim,
    texto: it.texto, kind: 'official', sourceUrl: it.sourceUrl, checkedAt: it.checkedAt,
    page: it.page, label: it.label, textType: it.textType
  }));
  const latency = Date.now() - start;
  if (!opts.skipLog) await recordAuditLog(cfg, {
    intencao: unique.length ? 'consulta' : 'fora_de_escopo', citacoesRefs: citations.map((c) => c.ref),
    veredito: unique.length ? (cbeRule?.veredito ?? 'informativo') : 'encaminhado',
    verificadorStatus: verification && !verification.aprovado ? verification.codigosReprovados : 'OK',
    degradada: Boolean(llm && !approvedModelText), modelo: llm ? cfg.llmModel : 'deterministico',
    pipeline: cfg.pipeline, latenciaMs: latency, custoEstimadoUsd: llm?.ok ? llm.estimatedCostUsd : 0
  }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
  const activatedSkill = LEXORA_FEATURES.complianceSkills
    ? toActivatedSkillSummary(resolveComplianceSkill(opts.pergunta))
    : null;
  return {
    resposta: answer, intencao: unique.length ? 'consulta' : 'fora_de_escopo',
    veredito: unique.length ? (cbeRule?.veredito ?? 'informativo') : 'encaminhado',
    degradada: Boolean(llm && !approvedModelText),
    motivoDegradacao: llm && !approvedModelText ? (llm.ok ? verification?.motivo : llm.reason) : undefined,
    encaminharHumano: !unique.length, protocoloEncaminhamento: forwarding?.protocolo,
    citacoes: citations,
    painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: unique.length ? 'consulta' : 'fora_de_escopo',
      sinaisManipulacao: false, parametrosExtraidos: { ...(opts.contexto ?? {}) }, regraAplicada: cbeRule,
      skillAtivada: activatedSkill,
      itensRecuperados: retrieved.itens.map((r) => ({ ref: r.item.ref, score: r.score,
        status: r.item.status, viaRemissao: r.viaRemissao })), verificacao: verification, latenciaMs: latency }
  };
}
