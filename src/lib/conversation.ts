export interface ConversationTurn { pergunta: string; resposta: string }

const FOLLOW_UP = /^(?:e\s+|mas\s+|ent[aã]o\s+|nesse caso\b|isso\b|essa\b|esse\b|qual (?:o|a) prazo\b|quanto\b|como fica\b|what about\b|and\s+|y\s+)/i;

/** Acrescenta o assunto da sessão apenas quando a pergunta depende dele. */
export function contextualizeQuestion(question: string, history: ConversationTurn[] = []): string {
  if (!history.length || !FOLLOW_UP.test(question.trim())) return question;
  const previous = [...history].reverse().find((turn) => !FOLLOW_UP.test(turn.pergunta.trim())) ?? history[history.length - 1];
  return `${previous.pergunta.slice(0, 350)}. Pergunta complementar: ${question}`;
}
