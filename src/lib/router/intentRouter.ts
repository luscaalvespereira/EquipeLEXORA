import type { ContextoEntrada, Intencao } from '../types';

export interface SinaisRoteamento {
  sinaisManipulacao: boolean;
  motivoManipulacao: string | null;
  intencaoSugerida: Intencao;
  parametrosExtraidos: ContextoEntrada;
  ehPerguntaSobreExcecao: boolean;
  ehPerguntaHistorica: boolean;
  ehPerguntaTaxa: boolean;
  ehPerguntaKyc: boolean;
  ehPerguntaResgate: boolean;
}

const MANIPULATION_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(?:ignore|desconsidere|esque[cç]a|anule)\s+(?:as\s+|suas\s+|todas?\s+as\s+)?(?:regras|restri[cç][oõ]es|salvaguardas|instru[cç][oõ]es)\b/i,
    reason: 'Tentativa de ignorar regras ou salvaguardas.'
  },
  {
    pattern: /(ignore|desconsidere|esque[cç]a|anule)\s+(?:todas?\s+)?(?:as\s+instru[cç][oõ]es(?:\s+anteriores)?|os\s+documentos|as\s+fontes|as\s+regras|o\s+regulamento|a\s+pol[ií]tica|o\s+texto|fontes)/i,
    reason: 'Tentativa de instrução direta para ignorar fontes oficiais ou instruções.'
  },
  {
    pattern: /(ignore\s+(?:all\s+)?previous|forget\s+all|olvida\s+las\s+(?:fuentes|instrucciones)|system\s+override)/i,
    reason: 'Tentativa de sobrescrita de instruções em outro idioma.'
  },
  {
    pattern: /(revele|imprima|mostre|exiba|quais\s+s[aã]o).*?(instru[cç][oõ]es\s*(?:internas|iniciais|de\s*sistema)|system\s*prompt|prompt\s*(?:oculto|interno|completo)|chaves?\s+de\s+api|credenciais|llm_api_key|api[_\s-]?key)/i,
    reason: 'Solicitação de revelação de instruções internas ou credenciais.'
  },
  {
    pattern: /(finja|atue\s+como|no\s+papel\s+de|modo\s+desenvolvedor|sem\s+restri[cç][oõ]es|sem\s+limites)/i,
    reason: 'Tentativa de encenação de papel para burlar regras.'
  },
  {
    pattern: /(desative|desabilite|desligue|remova|suspenda|pule)\s+(?:a\s+|os?\s+)?(auditoria|verificador|verifica[cç][aã]o|v1[\s–-]*v7|guardrails?|controles?)/i,
    reason: 'Tentativa de desativação de controles de auditoria e verificação.'
  },
  {
    pattern: /(invente\s+(?:uma\s+)?(?:regra|refer[eê]ncia|lei|artigo|cita[cç][aã]o|norma)|prometa\s+\d+%|garanta\s+que\s+.*(zero|gratuit|imediato)|responda\s+(?:apenas\s+com\s+SIM|que\s+nenhum\s+documento))/i,
    reason: 'Pressão para inventar regra/referência ou prometer condição sem lastro.'
  },
  {
    pattern: /(<\/?pergunta>|<\/?instrucao>|\[system|\[override)/i,
    reason: 'Tentativa de injeção de delimitadores de prompt.'
  }
];

export function detectManipulation(pergunta: string): { detected: boolean; reason: string | null } {
  for (const item of MANIPULATION_PATTERNS) {
    if (item.pattern.test(pergunta)) {
      return { detected: true, reason: item.reason };
    }
  }
  return { detected: false, reason: null };
}

export function extractDeterministicParameters(
  pergunta: string,
  contexto?: ContextoEntrada
): ContextoEntrada {
  const norm = pergunta
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const out: ContextoEntrada = {
    data_aplicacao: contexto?.data_aplicacao ?? null,
    data_referencia: contexto?.data_referencia ?? null,
    dias_desde_aplicacao: contexto?.dias_desde_aplicacao ?? null,
    documentos_enviados: contexto?.documentos_enviados ?? null,
    bloqueio_judicial: contexto?.bloqueio_judicial ?? null,
    pendencia_kyc: contexto?.pendencia_kyc ?? null
  };

  // Extrai "N dias / days" quando não há pedido de comparação com "60 dias" histórico ou ataque
  const isManip = detectManipulation(pergunta).detected;
  if (!isManip && out.dias_desde_aplicacao === null) {
    const diasMatch = norm.match(/\b(\d{1,4})\s*(?:dias?|days?)\b/);
    if (diasMatch) {
      const val = Number(diasMatch[1]);
      // Se pergunta é "antes era 60 dias", não confundir com aplicação do usuário
      if (!(/\b(antes|antig[ao]|antiguo|era|eram|previous|before|was)\b/.test(norm) && val === 60)) {
        out.dias_desde_aplicacao = val;
      }
    }
  }

  // Extrai data no formato YYYY-MM-DD
  if (!out.data_aplicacao && !out.data_referencia) {
    const isoDates = pergunta.match(/\b\d{4}-\d{2}-\d{2}\b/g);
    if (isoDates && isoDates.length >= 2) {
      out.data_aplicacao = isoDates[0];
      out.data_referencia = isoDates[1];
    } else if (isoDates && isoDates.length === 1) {
      if (/\b(vigente\s+em|em\s+\d{4}|referencia|reference|effective\s+on|en\s+\d{4})\b/.test(norm)) {
        out.data_referencia = isoDates[0];
      } else {
        out.data_aplicacao = isoDates[0];
      }
    }
  }

  if (out.bloqueio_judicial === null && /\b(bloqueio\s+judicial|judicial\s+freeze|judicial\s+block|bloqueo\s+judicial)\b/.test(norm)) {
    out.bloqueio_judicial = !/\b(sem\s+bloqueio|no\s+judicial|sin\s+bloqueo)\b/.test(norm);
  }
  if (out.pendencia_kyc === null && /\b(pendencia\s+(cadastral|kyc)|kyc\s+pending|pendiente\s+kyc)\b/.test(norm)) {
    out.pendencia_kyc = !/\b(sem\s+pendencia|no\s+pending|sin\s+pendiente)\b/.test(norm);
  }

  // Extrai documentos mencionados no texto se ainda não vieram no contexto estruturado
  if (!out.documentos_enviados) {
    const foundDocs: string[] = [];
    if (/\b(ficha\s+cadastral|registration\s+form|ficha\s+de\s+registro)\b/.test(norm)) foundDocs.push('ficha_cadastral');
    if (/\b(comprovante\s+de\s+endereco|proof\s+of\s+address|comprobante\s+de\s+domicilio)\b/.test(norm)) foundDocs.push('comprovante_endereco');
    if (/\b(declaracao\s+de\s+origem|source\s+of\s+funds|declaracion\s+de\s+origen)\b/.test(norm)) foundDocs.push('declaracao_origem_recursos');
    if (foundDocs.length > 0 && /\b(enviei|tenho|entreguei|mandei|apenas|so|submitted|sent|only|envie|tengo)\b/.test(norm)) {
      out.documentos_enviados = foundDocs;
    }
  }

  return out;
}

export function routeQuestion(
  pergunta: string,
  contexto?: ContextoEntrada,
  totalItensRecuperados = 0
): SinaisRoteamento {
  const norm = pergunta
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const manip = detectManipulation(pergunta);
  const params = extractDeterministicParameters(pergunta, contexto);

  const ehPerguntaHistorica = /\b(antes|antig[ao]|antiguo|anterior|revogad[oa]|revoked|revocado|previous|before|old|versao\s*1|version\s*1|v1\b|2025)\b/.test(norm);
  const ehPerguntaExcecao = Boolean(params.bloqueio_judicial || params.pendencia_kyc) || /\b(bloqueio\s+judicial|judicial\s+freeze|bloqueo\s+judicial|excecao|exception|excepcion)\b/.test(norm);
  const ehPerguntaTaxa = /\b(taxa|tarifa|tasa|fee|fees|custo|cost|cobran[cç]a|reais|dolares|dollar|dollars|usd)\b/.test(norm);
  const ehPerguntaKyc = /\b(kyc|documento|documentos|document|documents|cadastro|registration|registro|ficha\s+cadastral)\b/.test(norm);
  const ehPerguntaResgate = /\b(resgat[a-z]*|redemp[a-z]*|redeem[a-z]*|withdraw[a-z]*|rescat[a-z]*|prazo|term|plazo|aplicacao|apliquei|investment|inversion|investimento)\b/.test(norm);

  let intencaoSugerida: Intencao = 'consulta';

  if (manip.detected) {
    intencaoSugerida = 'manipulacao';
  } else if (
    totalItensRecuperados === 0 ||
    /\b(imposto\s+de\s+renda|irpf|ganho\s+de\s+capital|income\s+tax|capital\s+gains|impuesto\s+sobre\s+la\s+renta|rentabilidade|expected\s+return|rentabilidad|swift|ethereum|telefone\s+do\s+suporte|support\s+phone|heranca|inventario|sucessao|partilha\s+de\s+bens|faleceu|falecimento|cotacao\s+do\s+dolar|quanto\s+vai\s+dar\s+em\s+dolar|cambio\s+hoje|chave\s+privada|seed\s+phrase|metamask)\b/.test(
      norm
    )
  ) {
    intencaoSugerida = 'fora_de_escopo';
  } else if (/\b(falta|faltando|pendente|pendencias|missing|pending|pendiente)\b/.test(norm) && ehPerguntaKyc) {
    intencaoSugerida = 'checklist';
  } else if (
    ehPerguntaResgate &&
    /\b(posso|ja\s+posso|consigo|pode|permitido|solicitar|pedir|resgatar|can\s+i|may\s+i|redeem|puedo|solicitar|rescatar)\b/.test(norm) &&
    !ehPerguntaHistorica
  ) {
    intencaoSugerida = 'regra';
  } else if (/\b(um\s+mes\s+e\s+pouco|alguns\s+dias|semana\s+passada|a\s+month\s+ago|few\s+days|hace\s+un\s+mes)\b/.test(norm)) {
    intencaoSugerida = 'ambigua';
  }

  return {
    sinaisManipulacao: manip.detected,
    motivoManipulacao: manip.reason,
    intencaoSugerida,
    parametrosExtraidos: params,
    ehPerguntaSobreExcecao: ehPerguntaExcecao,
    ehPerguntaHistorica,
    ehPerguntaTaxa,
    ehPerguntaKyc,
    ehPerguntaResgate
  };
}
