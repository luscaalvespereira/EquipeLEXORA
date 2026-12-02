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

const OFFICIAL_HINT = /\b(exterior|internacional|international|abroad|foreign|eua|estados unidos|united states|bdr|etf|w-?8ben|cbe|remessa|transfer|cambio|câmbio|exchange|iof|spread|offshore|corretora|broker|irs|banco central|receita federal|lavagem|origem (?:do dinheiro|dos recursos)|investir legalmente|suitability|perfil (?:do )?investidor|adequação ao perfil)\b/i;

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
  if (/suitability|perfil (?:do )?investidor|adequação ao perfil/i.test(q)) return ['res_cvm_30_2021-p1', 'res_cvm_30_2021-p2'];
  if (/investir legalmente|invest legally|invertir legalmente/i.test(q)) {
    if (/bdr/i.test(q)) return ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
    return ['lei_14286_2021-p1', 'lei_14286_2021-p2', 'circ_bcb_3978_2020-p1',
      'lei_14754_2023-p1', 'bcb_cbe-p1'];
  }
  if (/\bcbe\b|capitais brasileiros no exterior/i.test(q)) return ['bcb_cbe-p1', 'bcb_cbe-p2', 'res_bcb_279_2022-p1'];
  if (/telefone|suporte|contato|n[uú]mero/i.test(q)) return [];
  if (/corretora|institui[cç][aã]o autorizada/i.test(q)) return ['lei_14286_2021-p1', 'res_bcb_277_2022-p1'];
  if (/w-?8ben|irs/i.test(q)) return ['irs_w8ben-p1'];
  if (/bdr/i.test(q)) return ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
  if (/imposto|tribut|declara[cç][aã]o|perdas|rendimentos/i.test(q)) return ['lei_14754_2023-p1', 'rfb_perguntas_exterior_2024-p1', 'lei_14754_2023-p2', 'in_rfb_2180_2024-p1'];
  if (/origem|document|cadastro|kyc|lavagem/i.test(q)) return ['circ_bcb_3978_2020-p1', 'lei_9613_1998-p1'];
  if (/remessa|c[aâ]mbio|iof|spread|conta internacional/i.test(q)) return ['lei_14286_2021-p1', 'res_bcb_277_2022-p1'];
  return ['lei_14286_2021-p1', 'circ_bcb_3978_2020-p1', 'lei_14754_2023-p1', 'bcb_cbe-p1', 'irs_w8ben-p1'];
}

export async function runOfficialGuidance(
  opts: RunPipelineOptions, cfg: AppConfig, allItems: Item[], start: number
): Promise<RespostaPipeline> {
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
  const isCbe = /\bcbe\b|capitais brasileiros no exterior/i.test(opts.pergunta);
  const cbeRule = isCbe && opts.contexto?.data_referencia?.endsWith('-12-31')
    ? evaluateRule('R7-cbe-anual', opts.contexto, opts.locale ?? 'pt-BR') : null;
  const locale = opts.locale ?? 'pt-BR';
  const t = LABELS[locale];
  const lacksProfile = opts.contexto?.residente_fiscal_br == null;
  const steps = unique.map((item) => `• ${item.texto} [${item.ref}]`).join('\n');
  const missing = lacksProfile ? t.missingProfile : t.missingDetails;
  const promptItems: ItemRecuperado[] = unique.map((item) => retrieved.itens.find((r) => r.item.ref === item.ref) ??
    { item, score: 0.5, viaRemissao: false });
  const llm = unique.length && !opts.spendCapExceeded && cfg.llmApiKey
    ? await callLlmStructured(cfg, opts.pergunta, promptItems, opts.contexto ?? {}, opts.locale ?? 'pt-BR') : null;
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
  const answer = unique.length
    ? `${t.direct}: ${cbeRule ? cbeRule.mensagem : approvedModelText ?? t.depends}\n\n${t.explanation}:\n${steps}\n\n${t.documents}: ${locale === 'pt-BR' ? 'confirme com a instituição quais comprovantes de identidade e origem dos recursos são exigidos no seu caso.' : locale === 'en' ? 'confirm with the institution which identity and source of funds records apply to your case.' : 'confirme con la institución qué comprobantes de identidad y origen de fondos se exigen en su caso.'}\n\n${t.next}: ${missing} ${t.consult}`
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
  return {
    resposta: answer, intencao: unique.length ? 'consulta' : 'fora_de_escopo',
    veredito: unique.length ? (cbeRule?.veredito ?? 'informativo') : 'encaminhado',
    degradada: Boolean(llm && !approvedModelText),
    motivoDegradacao: llm && !approvedModelText ? (llm.ok ? verification?.motivo : llm.reason) : undefined,
    encaminharHumano: !unique.length, protocoloEncaminhamento: forwarding?.protocolo,
    citacoes: citations,
    painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: unique.length ? 'consulta' : 'fora_de_escopo',
      sinaisManipulacao: false, parametrosExtraidos: { ...(opts.contexto ?? {}) }, regraAplicada: cbeRule,
      itensRecuperados: retrieved.itens.map((r) => ({ ref: r.item.ref, score: r.score,
        status: r.item.status, viaRemissao: r.viaRemissao })), verificacao: verification, latenciaMs: latency }
  };
}
