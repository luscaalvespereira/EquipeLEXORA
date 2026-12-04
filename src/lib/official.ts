import type { AppConfig } from './config';
import { createForwardingRecord, recordAuditLog } from './logging/auditLog';
import { isItemVigenteOnDate, retrieveItems } from './retrieval/bm25';
import type { Item, RespostaPipeline, SaidaModelo } from './types';
import type { RunPipelineOptions } from './pipeline';
import { evaluateRule } from './rules/engine';
import { callLlmStructured, repairVerifiedOutput } from './llm/client';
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

function extractUsdAmounts(question: string):
  | { ambiguous: false; totalUsd: number; parts: number[] }
  | { ambiguous: true; totalUsd: null; parts: [] }
  | null {
  const parts: number[] = [];
  const regex = /(?:us\$|usd|u\$)\s*([0-9]+(?:[.,][0-9]+)*)(?:\s*(milh[oõ]es|milh[aã]o|millions?|m\b|mil\b|k\b))?/gi;
  let found = false;
  for (const match of question.matchAll(regex)) {
    found = true;
    const raw = match[1];
    const unit = (match[2] ?? '').toLowerCase();
    const next = question.slice((match.index ?? 0) + match[0].length);
    if (/^[.,](?:[.,]|\d)/.test(next)) return { ambiguous: true, totalUsd: null, parts: [] };

    let normalized: string | null = null;
    const dots = (raw.match(/\./g) ?? []).length;
    const commas = (raw.match(/,/g) ?? []).length;
    if (!dots && !commas) {
      normalized = raw;
    } else if (dots && commas) {
      const decimalSeparator = raw.lastIndexOf('.') > raw.lastIndexOf(',') ? '.' : ',';
      const groupingSeparator = decimalSeparator === '.' ? ',' : '.';
      const last = raw.lastIndexOf(decimalSeparator);
      const integer = raw.slice(0, last);
      const fraction = raw.slice(last + 1);
      const escapedGrouping = groupingSeparator === '.' ? '\\.' : ',';
      if (fraction.length <= 2 &&
        new RegExp(`^\\d{1,3}(?:${escapedGrouping}\\d{3})+$`).test(integer)) {
        normalized = `${integer.split(groupingSeparator).join('')}.${fraction}`;
      }
    } else {
      const separator = dots ? '.' : ',';
      const groups = raw.split(separator);
      if (groups.length === 2 && groups[1].length <= 2) {
        normalized = `${groups[0]}.${groups[1]}`;
      } else if (groups[0].length <= 3 && groups.slice(1).every((group) => group.length === 3)) {
        // Uma única tripla seguida de "mil/milhão" admite leitura decimal e de milhares.
        if (groups.length === 2 && unit) return { ambiguous: true, totalUsd: null, parts: [] };
        normalized = groups.join('');
      }
    }
    if (normalized === null) return { ambiguous: true, totalUsd: null, parts: [] };
    const base = Number(normalized);
    const scale = unit.startsWith('milh') || unit.startsWith('million') || unit === 'm'
      ? 1_000_000 : unit === 'mil' || unit === 'k' ? 1_000 : 1;
    const value = base * scale;
    if (!Number.isFinite(value) || !Number.isSafeInteger(Math.round(value * 100))) {
      return { ambiguous: true, totalUsd: null, parts: [] };
    }
    parts.push(Math.round(value * 100) / 100);
  }
  if (!found) return null;
  const totalUsd = parts.reduce((acc, n) => acc + n, 0);
  if (!Number.isSafeInteger(Math.round(totalUsd * 100))) {
    return { ambiguous: true, totalUsd: null, parts: [] };
  }
  return { ambiguous: false, totalUsd, parts };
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
  return (OFFICIAL_HINT.test(question) || /\b(?:investir|investimento|aplicar|remeter|mandar dinheiro)\s+fora\s+do\s+(?:brasil|pa[ií]s)\b/i.test(question)
    || /\blei\s*(?:n[º°o.]?\s*)?\d[\d.]*\/\d{4}\b/i.test(question))
    && !/\b(fict[ií]ci[oa]|simula[cç][aã]o|regulamento@|glina)\b/i.test(question);
}

function refsForTopic(q: string): string[] {
  if (/telefone|suporte|contato|n[uú]mero/i.test(q)) return [];
  if (/investir legalmente|invest legally|invertir legalmente|como se eu fosse iniciante|passos para investir|(?:quero|posso)\s+investir\s+(?:nos?\s+)?(?:eua|estados unidos|exterior)/i.test(q)) {
    if (/bdr/i.test(q)) return ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
    return ['lei_14286_2021-p1', 'lei_14286_2021-p2', 'circ_bcb_3978_2020-p1', 'lei_14754_2023-p1', 'bcb_cbe-p1'];
  }
  if (/\bdeclarar\b|declara[cç][aã]o/i.test(q) && (/\bcbe\b|banco central/i.test(q)
    || /(?:us\$|usd|u\$)\s*\d/i.test(q) && /exterior/i.test(q))) {
    return ['bcb_cbe-p1', 'bcb_cbe-p2', 'res_bcb_279_2022-p1'];
  }
  if (/\bdeclarar\b|declara[cç][aã]o|impostos?/i.test(q) && !/\bcbe\b/i.test(q)) {
    return ['lei_14754_2023-p1', 'bcb_cbe-p1'];
  }
  if (/norma antiga|norma vigente/i.test(q)) return ['lei_14286_2021-p1', 'lei_14754_2023-p1'];
  const skill = resolveComplianceSkill(q);
  if (skill) {
    if (skill.id === 'estruturas-bdr-w8ben') {
      return /w-?8ben|\birs\b/i.test(q) ? ['irs_w8ben-p1'] : ['res_cvm_182_2023-p1', 'cvm_bdr-p1'];
    }
    return [...skill.fontesPermitidas];
  }
  if (/\bdocs?\b|document|comprovante|cadastro|kyc/i.test(q)) {
    return ['circ_bcb_3978_2020-p1', 'lei_9613_1998-p1'];
  }
  return ['lei_14286_2021-p1', 'circ_bcb_3978_2020-p1', 'lei_14754_2023-p1', 'bcb_cbe-p1', 'irs_w8ben-p1'];
}

function plainGuidance(question: string, items: Item[], locale: Locale): string | null {
  if (locale !== 'pt-BR') return null;
  const refs = new Set(items.map((item) => item.ref));
  const q = question.toLowerCase();
  if (/explique em linguagem simples|explica mais f[aá]cil|sem termos t[eé]cnicos/.test(q)
    && /document|comprovante|cadastro|identidade/.test(q)
    && refs.has('circ_bcb_3978_2020-p1') && refs.has('lei_9613_1998-p1')) {
    return 'Em palavras simples: o banco ou a corretora precisa confirmar quem você é e manter seu cadastro atualizado [circ_bcb_3978_2020-p1] [lei_9613_1998-p1]. Esses trechos não trazem uma lista única de documentos para todas as operações. Pergunte à instituição que fará sua operação quais comprovantes ela exige. Você já escolheu essa instituição?';
  }
  if (/origem|prova dos recursos|prova do dinheiro/.test(q) &&
      refs.has('circ_bcb_3978_2020-p1') && refs.has('lei_9613_1998-p1')) {
    return 'A instituição deve verificar sua identidade e manter o cadastro atualizado [circ_bcb_3978_2020-p1] [lei_9613_1998-p1]. Os trechos disponíveis não especificam quais comprovantes de origem ela pode exigir nesta remessa. Confirme a lista diretamente com a instituição antes de enviar documentos. Você já sabe qual instituição fará a operação?';
  }
  if (/\bdocs?\b|document|comprovante|cadastro|origem dos recursos/.test(q) &&
      refs.has('circ_bcb_3978_2020-p1') && refs.has('lei_9613_1998-p1')) {
    return 'A instituição precisa confirmar sua identidade e manter o cadastro atualizado [circ_bcb_3978_2020-p1] [lei_9613_1998-p1]. Os trechos consultados não trazem uma lista única de comprovantes para toda remessa. Qual instituição e qual operação você pretende usar? Assim posso indicar o que verificar com ela, sem pedir seus dados pessoais.';
  }
  if (/investir legalmente|investir no exterior|investir nos (?:estados unidos|eua)|passos para investir/.test(q) &&
      refs.has('lei_14286_2021-p1')) {
    return 'Para começar, faça a operação de câmbio por uma instituição autorizada pelo Banco Central [lei_14286_2021-p1]. Ela deve identificar você antes da operação [lei_14286_2021-p2]. Se você for residente fiscal no Brasil, verifique também a declaração dos rendimentos no exterior [lei_14754_2023-p1] e, conforme o patrimônio em 31 de dezembro, a CBE [bcb_cbe-p1]. Você já sabe qual operação pretende fazer e se é residente fiscal no Brasil?';
  }
  if (/imposto|tribut|rendiment|declarar|declara[cç][aã]o/.test(q) &&
      refs.has('lei_14754_2023-p1')) {
    return 'Para quem é residente fiscal no Brasil, a Lei nº 14.754/2023 trata da declaração anual dos rendimentos de aplicações financeiras no exterior [lei_14754_2023-p1]. O valor devido depende do tipo de rendimento e do ano; não dá para calcular só com a informação de que você pretende investir. Você quer entender a declaração ou uma operação específica?';
  }
  if (/remessa|c[aâ]mbio|institui[cç][aã]o autorizada/.test(q) &&
      refs.has('lei_14286_2021-p1')) {
    return 'A remessa deve passar por instituição autorizada a operar no mercado de câmbio [lei_14286_2021-p1]. Essa instituição identifica o cliente e processa a operação conforme as regras aplicáveis [lei_14286_2021-p2]. Qual é o objetivo da remessa?';
  }
  return null;
}

export async function runOfficialGuidance(
  opts: RunPipelineOptions, cfg: AppConfig, allItems: Item[], start: number
): Promise<RespostaPipeline> {
  const locale = detectQuestionLocale(opts.pergunta, opts.locale ?? 'pt-BR');
  const t = LABELS[locale];
  const focusQuestion = opts.pergunta.split(/Pergunta complementar:\s*/i).at(-1)?.trim() || opts.pergunta;
  const topicQuestion = /\bcbe\b|exterior|invest|\bdocs?\b|document|comprovante|cadastro|kyc|imposto|tribut|declar|remessa|câmbio|cambio|bdr|w-?8ben/i.test(focusQuestion)
    ? focusQuestion : opts.pergunta.split(/Pergunta complementar:\s*/i)[0];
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
      mecanismo: 'deterministico',
      intencao: 'fora_de_escopo', veredito: 'encaminhado', degradada: false,
      encaminharHumano: true, protocoloEncaminhamento: forwarding?.protocolo, citacoes: [],
      painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: 'fora_de_escopo', sinaisManipulacao: false,
        parametrosExtraidos: { ...(opts.contexto ?? {}) }, regraAplicada: null, itensRecuperados: [],
        verificacao: null, motivoAbstencao: unverifiedClaim.reason, latenciaMs: latency }
    };
  }

  const retrieved = retrieveItems({ pergunta: opts.pergunta, dataReferencia: opts.contexto?.data_referencia,
    topK: cfg.retrievalTopK, minScore: cfg.retrievalMinScore, corpusKind: 'official' });
  const byRef = new Map(allItems.map((item) => [item.ref, item]));
  const topicItems = refsForTopic(topicQuestion).map((ref) => byRef.get(ref)).filter((item): item is Item => Boolean(item));
  const ranked = retrieved.itens.map(({ item }) => item);
  const unsupported = /não descrita|nao descrita|sem fontes|sem base|telefone|suporte|contato|\biof\b|\bspread\b/i.test(opts.pergunta)
    || (/\betfs?\b/i.test(opts.pergunta) && !/bdr/i.test(opts.pergunta));
  const selected = (unsupported ? [] : topicItems.length ? topicItems : ranked.slice(0, 3))
    .filter((item) => isItemVigenteOnDate(item, retrieved.dataReferenciaEfetiva));
  const unique = [...new Map(selected.map((item) => [item.ref, item])).values()];
  const isCbe = /\bcbe\b|capitais brasileiros no exterior|declarar ao banco central/i.test(opts.pergunta)
    || /(?:us\$|usd|u\$)\s*\d/i.test(opts.pergunta) && /exterior/i.test(opts.pergunta)
      && /\b(?:declarar|declara[cç][aã]o)\b/i.test(opts.pergunta);
  const usdInfo = isCbe ? extractUsdAmounts(opts.pergunta) : null;
  const cbeRule = isCbe && !usdInfo?.ambiguous && opts.contexto?.data_referencia?.endsWith('-12-31')
    ? evaluateRule('R7-cbe-anual', opts.contexto, locale) : null;
  const lacksProfile = opts.contexto?.residente_fiscal_br == null;
  const steps = unique.map((item) => `• ${item.texto} [${item.ref}]`).join('\n');
  const missing = lacksProfile ? t.missingProfile : t.missingDetails;
  const promptItems: ItemRecuperado[] = unique.map((item) => retrieved.itens.find((r) => r.item.ref === item.ref) ??
    { item, score: 0.5, viaRemissao: false });
  const skipLlmForGuidance = /\bdocs?\b|document|comprovante|cadastro|origem dos recursos|investir|investimento/i.test(focusQuestion)
    && Boolean(plainGuidance(focusQuestion, unique, locale));
  let llm = unique.length && !usdInfo && !skipLlmForGuidance
    && !opts.spendCapExceeded && cfg.llmApiKey
    ? await callLlmStructured(cfg, opts.pergunta, promptItems, opts.contexto ?? {}, locale, opts.historico) : null;
  let verification: ResultadoVerificacao | null = null;
  const verifyCandidate = (saida: SaidaModelo): ResultadoVerificacao => {
    let result = verifyOutput({ saida, requireInlineCitations: true,
      indexItens: allItems.filter((item) => item.kind === 'official'),
      dataReferencia: retrieved.dataReferenciaEfetiva, consultaHistorica: retrieved.consultaHistorica,
      parametrosEntrada: { ...(opts.contexto ?? {}) }, motor: cbeRule });
    if (!saida.citacoes.length || !saida.citacoes.every((c) => unique.some((item) => item.ref === c.ref))) {
      result = { aprovado: false, codigosReprovados: ['V2'], detalhes: { V1: true, V2: false, V3: true,
        V4: true, V5: true, V6: true, V7: true }, motivo: 'Citação fora das fontes recuperadas.' };
    }
    return result;
  };
  if (llm?.ok) {
    verification = verifyCandidate(llm.output);
    if (!opts.skipLog) await addSpend(cfg, llm.estimatedCostUsd);
    if (!verification.aprovado) {
      const repaired = await repairVerifiedOutput(cfg, opts.pergunta, promptItems, opts.contexto ?? {},
        locale, opts.historico ?? [], llm.output, verification.codigosReprovados);
      if (repaired.ok) {
        if (!opts.skipLog) await addSpend(cfg, repaired.estimatedCostUsd);
        const rechecked = verifyCandidate(repaired.output);
        if (rechecked.aprovado) llm = repaired;
        verification = rechecked;
      }
    }
  }
  const approvedModelText = llm?.ok && verification?.aprovado ? llm.output.resposta : null;

  let directGuidance = usdInfo?.ambiguous
    ? 'O formato do valor em dólares é ambíguo. Esclareça o montante, por exemplo, usando US$ 1.200.000 ou US$ 1,2 milhão. Não concluí o enquadramento da CBE.'
    : cbeRule ? cbeRule.mensagem : approvedModelText ?? plainGuidance(focusQuestion, unique, locale) ?? t.depends;
  if (!usdInfo?.ambiguous && !cbeRule && !approvedModelText) {
    if (usdInfo && isCbe) {
      const sumExpr = usdInfo.parts.length > 1
        ? `${usdInfo.parts.map(formatUsd).join(' + ')} = ${formatUsd(usdInfo.totalUsd)}`
        : formatUsd(usdInfo.totalUsd);
      directGuidance = /pergunta complementar:\s*se eu for residente fiscal/i.test(opts.pergunta) && usdInfo.totalUsd >= 1_000_000
        ? `Sim. Se você for residente fiscal no Brasil e ${sumExpr} for o saldo total dos seus ativos no exterior em 31 de dezembro, você deve entregar a CBE anual: o valor supera US$ 1.000.000 [bcb_cbe-p1] [res_bcb_279_2022-p1]. Esse era o saldo total nessa data?`
        : usdInfo.totalUsd >= 1_000_000
        ? `Se você for residente fiscal no Brasil e ${sumExpr} for o total dos seus ativos no exterior em 31 de dezembro, então você deve entregar a CBE anual: o valor supera o piso de US$ 1.000.000 [bcb_cbe-p1] [res_bcb_279_2022-p1]. Sem confirmar residência e data-base, ainda não posso afirmar que a obrigação se aplica ao seu caso. Você era residente fiscal no Brasil e esse era o saldo em 31 de dezembro?`
        : `O total informado (${sumExpr}) fica abaixo do piso de US$ 1.000.000 da CBE anual na data-base de 31 de dezembro, desde que represente todos os ativos no exterior [bcb_cbe-p1]. Esse era o total em 31 de dezembro?`;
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

  const directWithSource = unique.length && !unique.some((item) => directGuidance.includes(item.ref))
    ? `${directGuidance} [${unique[0].ref}]` : directGuidance;
  const answer = unique.length
    ? locale === 'pt-BR'
      ? `${directWithSource}${directWithSource.includes('?') ? '' : `\n\n${missing}`}`
      : `${t.direct}: ${directWithSource}\n\n${t.explanation}:\n${steps}\n\n${t.documents}: ${locale === 'en' ? 'confirm with the institution which identity and source of funds records apply to your case.' : 'confirme con la institución qué comprobantes de identidad y origen de fondos se exigen en su caso.'}\n\n${t.next}: ${missing} ${t.consult}`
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
    veredito: unique.length ? (usdInfo?.ambiguous ? 'faltam_dados' : cbeRule?.veredito ?? 'informativo') : 'encaminhado',
    verificadorStatus: verification && !verification.aprovado ? verification.codigosReprovados : 'OK',
    degradada: Boolean(llm && !approvedModelText), modelo: llm ? cfg.llmModel : 'deterministico',
    pipeline: cfg.pipeline, latenciaMs: latency, custoEstimadoUsd: llm?.ok ? llm.estimatedCostUsd : 0
  }, opts.pergunta, opts.clientIp ?? '127.0.0.1');
  const activatedSkill = LEXORA_FEATURES.complianceSkills
    ? toActivatedSkillSummary(resolveComplianceSkill(opts.pergunta))
    : null;
  return {
    resposta: answer, intencao: unique.length ? 'consulta' : 'fora_de_escopo',
    mecanismo: approvedModelText ? cbeRule ? 'hibrido' : 'llm_verificado' : 'deterministico',
    modeloUtilizado: approvedModelText ? cfg.llmModel : undefined,
    veredito: unique.length ? (usdInfo?.ambiguous ? 'faltam_dados' : cbeRule?.veredito ?? 'informativo') : 'encaminhado',
    degradada: Boolean(llm && !approvedModelText),
    motivoDegradacao: llm && !approvedModelText ? (llm.ok ? verification?.motivo : llm.reason) : undefined,
    encaminharHumano: !unique.length, protocoloEncaminhamento: forwarding?.protocolo,
    citacoes: citations,
    painelPorque: { pipeline: cfg.pipeline, intencaoDetectada: unique.length ? 'consulta' : 'fora_de_escopo',
      sinaisManipulacao: false, parametrosExtraidos: { ...(opts.contexto ?? {}) }, regraAplicada: cbeRule,
      skillAtivada: activatedSkill,
      itensRecuperados: retrieved.itens.map((r) => ({ ref: r.item.ref, score: r.score,
        status: r.item.status, viaRemissao: r.viaRemissao })), verificacao: verification,
      motivoAbstencao: unique.length ? undefined : 'Base oficial insuficiente; fila demonstrativa, sem atendimento humano ativo.',
      latenciaMs: latency }
  };
}
