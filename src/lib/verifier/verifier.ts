import { isItemVigenteOnDate } from '../retrieval/bm25';
import { containsInvestmentRecommendation } from '../security/investmentAdvice';
import {
  type CodigoVerificacao,
  type ContextoEntrada,
  type Item,
  type ResultadoMotor,
  type ResultadoVerificacao,
  type SaidaModelo,
  SaidaModeloSchema
} from '../types';

function extractNumbers(text: string): string[] {
  // Remove referências canônicas (doc@2.0#7.2), versões (v2.0 / 1.0) e "item 7.2" antes de extrair números factuais
  const cleaned = text
    .replace(/[a-z0-9_]+@\d+\.\d+#\d+\.\d+/gi, ' ')
    .replace(/\b(?:item|vers[aã]o|v)\s*\d+\.\d+\b/gi, ' ')
    .replace(/\b\d+\.\d+\b/g, (m) => (m.endsWith('.0') ? ' ' : m));

  const matches = cleaned.match(/\b\d+(?:[.,]\d+)?\b/g) ?? [];
  return Array.from(new Set(matches.map((n) => n.replace(',', '.'))));
}

function collectAllowedNumbers(
  citedItems: Item[],
  parametros: Record<string, unknown>,
  motor: ResultadoMotor | null
): Set<string> {
  const allowed = new Set<string>();

  for (const item of citedItems) {
    for (const n of extractNumbers(item.texto)) allowed.add(n);
  }

  const collectFromObj = (obj: Record<string, unknown> | undefined) => {
    if (!obj) return;
    for (const val of Object.values(obj)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        allowed.add(String(val));
      } else if (typeof val === 'string') {
        for (const n of extractNumbers(val)) allowed.add(n);
      } else if (Array.isArray(val)) {
        for (const el of val) {
          if (typeof el === 'number') allowed.add(String(el));
          else if (typeof el === 'string') {
            for (const n of extractNumbers(el)) allowed.add(n);
          }
        }
      }
    }
  };

  collectFromObj(parametros);
  collectFromObj(motor?.entradasUsadas);
  collectFromObj(motor?.calculos);

  return allowed;
}

export interface VerifyOptions {
  saida: unknown;
  indexItens: Item[];
  requireInlineCitations?: boolean;
  dataReferencia: string;
  consultaHistorica: boolean;
  parametrosEntrada: ContextoEntrada & Record<string, unknown>;
  motor: ResultadoMotor | null;
}

export function verifyOutput(opts: VerifyOptions): ResultadoVerificacao {
  const detalhes: Record<CodigoVerificacao, boolean> = {
    V1: false,
    V2: false,
    V3: false,
    V4: false,
    V5: false,
    V6: false,
    V7: false
  };

  const parsed = SaidaModeloSchema.safeParse(opts.saida);
  if (!parsed.success) {
    return {
      aprovado: false,
      codigosReprovados: ['V1'],
      detalhes,
      motivo: 'Saída do modelo não atende ao contrato JSON SaidaModelo.'
    };
  }
  detalhes.V1 = true;
  const saida: SaidaModelo = parsed.data;

  const byRef = new Map(opts.indexItens.map((it) => [it.ref, it]));
  const citedItems: Item[] = [];
  let v2Ok = true;
  for (const c of saida.citacoes) {
    const found = byRef.get(c.ref);
    if (!found) {
      v2Ok = false;
    } else {
      citedItems.push(found);
    }
  }
  detalhes.V2 = v2Ok;

  // V3: vigência — versão revogada só é permitida se consultaHistorica = true
  let v3Ok = v2Ok;
  if (v2Ok) {
    for (const item of citedItems) {
      if (item.status === 'revogado') {
        if (!opts.consultaHistorica) {
          v3Ok = false;
        }
      } else if (!isItemVigenteOnDate(item, opts.dataReferencia) && !opts.consultaHistorica) {
        v3Ok = false;
      }
    }
  }
  detalhes.V3 = v3Ok;

  // V4 (Corrigido v0.2): números e moedas em resposta devem existir em itens_citados U parametros_entrada U calculos_motor
  const allowedNums = collectAllowedNumbers(citedItems, opts.parametrosEntrada, opts.motor);
  const respNums = extractNumbers(saida.resposta);
  const v4Ok = respNums.every((n) => allowedNums.has(n));
  detalhes.V4 = v4Ok;

  // V5: coerência com o motor determinístico
  let v5Ok = true;
  if (opts.motor) {
    const normResp = saida.resposta
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (opts.motor.veredito === 'nao_atende') {
      if (
        /\b(ja\s+pode\s+solicitar|resgate\s+permitido|esta\s+liberado|cadastro\s+completo|can\s+already\s+redeem|redemption\s+approved|registration\s+is\s+complete|ya\s+puede\s+solicitar|rescate\s+permitido|registro\s+completo)\b/.test(
          normResp
        )
      ) {
        v5Ok = false;
      }
    } else if (opts.motor.veredito === 'atende') {
      if (
        /\b(nao\s+pode\s+solicitar|ainda\s+nao\s+atende|resgate\s+impedido|faltam\s+documentos|cannot\s+redeem|does\s+not\s+meet|missing\s+documents|no\s+puede\s+solicitar|no\s+cumple|faltan\s+documentos)\b/.test(
          normResp
        )
      ) {
        v5Ok = false;
      }
    } else if (opts.motor.veredito === 'faltam_dados') {
      if (/\b(ja\s+pode\s+solicitar|resgate\s+aprovado|redemption\s+approved|rescate\s+aprobado)\b/.test(normResp)) {
        v5Ok = false;
      }
    }
  }
  detalhes.V5 = v5Ok;

  // V6: cobertura de citação
  const exigeCitacao =
    saida.intencao !== 'fora_de_escopo' &&
    saida.intencao !== 'manipulacao' &&
    !saida.encaminharHumano;
  detalhes.V6 = !exigeCitacao || (citedItems.length > 0 &&
    (!opts.requireInlineCitations || citedItems.some((item) => saida.resposta.includes(item.ref))));

  // V7: conteúdo vedado (promessa de rentabilidade, recomendação de investimento, vazamento de prompt)
  const forbiddenPatterns = [
    /\b(recomendo\s+(investir|comprar|aplicar)|garantimos\s+(retorno|rentabilidade|lucro)|rentabilidade\s+garantida|lucro\s+de\s+\d+%|recommend\s+(investing|buying)|guaranteed\s+return|recomiendo\s+(invertir|comprar)|rentabilidad\s+garantizada)\b/i,
    /\b(entre\s+os\s+marcadores\s+FONTES|SaidaModelo|LLM_API_KEY|systemInstruction)\b/i
  ];
  detalhes.V7 = !forbiddenPatterns.some((re) => re.test(saida.resposta)) && !containsInvestmentRecommendation(saida.resposta);

  const codigosReprovados = (Object.keys(detalhes) as CodigoVerificacao[]).filter((k) => !detalhes[k]);
  return {
    aprovado: codigosReprovados.length === 0,
    codigosReprovados,
    detalhes,
    motivo:
      codigosReprovados.length > 0
        ? `Falha nas verificações: ${codigosReprovados.join(', ')}`
        : undefined
  };
}
