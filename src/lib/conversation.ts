import type { Locale } from './i18n';

export interface ConversationTurn { pergunta: string; resposta: string; citacoes?: string[] }

const FOLLOW_UP_PREFIX = /^(?:e\s+|mas\s+|ent[aã]o\s+|se\s+eu\b|nesse caso\b|isso\b|essa\b|esse\b|qual (?:o|a) prazo\b|quanto\b|como fica\b|quais\s+(?:documentos|impostos|tributos|passos)\b|n[aã]o entendi\b|pode explicar melhor\b|explique melhor\b|what about\b|and\s+|y\s+)/i;
const ANAPHORA_MID = /\b(declarar\s+isso|sobre\s+isso|disso|nisso|dessa\s+opera[cç][aã]o|desse\s+investimento|para\s+isso|about\s+that|sobre\s+eso)\b/i;
const SUMMARY_REQ = /\b(resuma|resumo|recapitule|o\s+que\s+(?:j[aá]\s+)?conversamos|summarize|summary\s+of\s+our|resume\s+(?:todo\s+)?lo\s+que)\b/i;
const SOURCES_REQ = /\b(apresente|mostre|liste|quais\s+s[aã]o).*(artigos|trechos|links\s+oficiais|fontes)(?:.*(fundamentam|resposta|anterior))?|(?:de\s+onde|onde)\s+(?:voc[eê]|vc|tu)\s+(?:tirou|obteve|encontrou)\s+(?:essas?\s+|as\s+)?(?:informa[cç][oõ]es|fontes|dados)|em\s+quais?\s+fontes?\s+(?:voc[eê]\s+)?(?:se\s+)?baseou|(?:show|list)\s+(?:the\s+)?(?:sources|links|articles)\b/i;

export function isFollowUpQuestion(question: string): boolean {
  const q = question.trim();
  return FOLLOW_UP_PREFIX.test(q) || ANAPHORA_MID.test(q);
}

export function isSummaryRequest(question: string): boolean {
  return SUMMARY_REQ.test(question.trim());
}

export function isSourcesFollowUp(question: string): boolean {
  return SOURCES_REQ.test(question.trim());
}

/** Acrescenta o assunto da sessão apenas quando a pergunta depende dele. */
export function contextualizeQuestion(question: string, history: ConversationTurn[] = []): string {
  if (!history.length) return question;
  const trimmed = question.trim();
  if (isSourcesFollowUp(trimmed)) {
    const last = history[history.length - 1];
    return `${last.pergunta.slice(0, 350)}. Pergunta complementar: ${trimmed}`;
  }
  if (!isFollowUpQuestion(trimmed)) return question;
  if (/^(?:n[aã]o entendi|pode explicar melhor|explique melhor)\b/i.test(trimmed)) {
    const lastRelevant = [...history].reverse().find((turn) =>
      !isSourcesFollowUp(turn.pergunta) && !isSummaryRequest(turn.pergunta));
    if (!lastRelevant) return question;
    const earlier = history.slice(0, history.lastIndexOf(lastRelevant));
    const subject = isFollowUpQuestion(lastRelevant.pergunta)
      ? contextualizeQuestion(lastRelevant.pergunta, earlier) : lastRelevant.pergunta;
    const topic = lastRelevant.pergunta.replace(/^(?:e|mas)\s+/i, '').replace(/[?!.]+$/, '');
    return `${subject.slice(0, 350)}. Pergunta complementar: Explique em linguagem simples ${topic}. ${trimmed}`;
  }
  const previous = [...history].reverse().find((turn) => !isFollowUpQuestion(turn.pergunta.trim())) ?? history[history.length - 1];
  return `${previous.pergunta.slice(0, 350)}. Pergunta complementar: ${trimmed}`;
}

/** Gera resumo fiel e determinístico apenas com os turnos efetivamente ocorridos na sessão. */
export function buildSessionSummary(history: ConversationTurn[], locale: Locale = 'pt-BR'): string {
  if (!history.length) {
    return locale === 'en'
      ? 'There are no previous turns in this session to summarize.'
      : locale === 'es'
        ? 'No hay turnos anteriores en esta sesión para resumir.'
        : 'Ainda não há interações anteriores nesta sessão para resumir.';
  }
  const header =
    locale === 'en'
      ? `Summary of our conversation (${history.length} turn(s), strictly based on what was discussed):`
      : locale === 'es'
        ? `Resumen de nuestra conversación (${history.length} turno(s), basado únicamente en lo tratado):`
        : `Resumo fiel da nossa conversa até agora (${history.length} turno(s), sem fatos externos):`;
  const lines = history.map((turn, idx) => {
    const firstLine = turn.resposta.split('\n')[0]?.trim().slice(0, 220) ?? '';
    return `${idx + 1}. Pergunta: "${turn.pergunta.trim()}" — Resumo registrado: ${firstLine}`;
  });
  return `${header}\n\n${lines.join('\n')}`;
}
