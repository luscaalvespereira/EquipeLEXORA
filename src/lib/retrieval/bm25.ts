import fs from 'node:fs';
import path from 'node:path';
import type { CorpusIndex, Item, ItemRecuperado } from '../types';

const STOPWORDS_PT = new Set([
  'a', 'ao', 'aos', 'as', 'ate', 'com', 'como', 'da', 'das', 'de', 'do', 'dos',
  'e', 'em', 'entre', 'esta', 'este', 'essa', 'esse', 'foi', 'ha', 'isso', 'ja',
  'na', 'nas', 'no', 'nos', 'o', 'os', 'ou', 'para', 'pela', 'pelas', 'pelo',
  'pelos', 'por', 'qual', 'quais', 'quando', 'que', 'se', 'sem', 'ser', 'so',
  'sua', 'suas', 'seu', 'seus', 'sobre', 'tem', 'uma', 'umas', 'um', 'uns'
]);

let cachedIndex: CorpusIndex | null = null;

export function loadCorpusIndex(): CorpusIndex {
  if (cachedIndex) return cachedIndex;
  const indexPath = path.resolve(process.cwd(), 'index', 'itens.json');
  const raw = fs.readFileSync(indexPath, 'utf8');
  cachedIndex = JSON.parse(raw) as CorpusIndex;
  return cachedIndex;
}

export function clearCorpusCache(): void {
  cachedIndex = null;
}

function stemPtLight(tok: string): string {
  if (tok.length <= 4) return tok;
  if (tok.endsWith('oes') || tok.endsWith('aes') || tok.endsWith('aos')) return tok.slice(0, -3) + 'ao';
  if (tok.endsWith('res') || tok.endsWith('zes')) return tok.slice(0, -2);
  if (tok.endsWith('s') && !tok.endsWith('ss')) return tok.slice(0, -1);
  return tok;
}

const CROSS_LANG_MAP: Record<string, string[]> = {
  redemption: ['resgate', 'resgatar'],
  redeem: ['resgate', 'resgatar'],
  withdraw: ['resgate', 'resgatar'],
  withdrawal: ['resgate', 'resgatar'],
  rescate: ['resgate', 'resgatar'],
  rescatar: ['resgate', 'resgatar'],
  investment: ['aplicacao', 'cotas'],
  inversion: ['aplicacao', 'cotas'],
  fee: ['tarifa', 'operacao'],
  fees: ['tarifa', 'operacao'],
  charge: ['tarifa'],
  tasa: ['tarifa'],
  tarifas: ['tarifa'],
  operacion: ['operacao'],
  operation: ['operacao'],
  dollar: ['dolar', 'dolares'],
  dollars: ['dolar', 'dolares'],
  usd: ['dolar', 'dolares'],
  reais: ['reais'],
  day: ['dia', 'dias'],
  days: ['dia', 'dias'],
  calendar: ['corrido'],
  corridos: ['corrido'],
  document: ['documento', 'documentos'],
  documents: ['documento', 'documentos'],
  documento: ['documento', 'documentos'],
  registration: ['cadastro', 'cadastral'],
  registro: ['cadastro', 'cadastral'],
  form: ['ficha'],
  ficha: ['ficha'],
  address: ['endereco'],
  domicilio: ['endereco'],
  proof: ['comprovante'],
  comprobante: ['comprovante'],
  origin: ['origem'],
  origen: ['origem'],
  funds: ['recursos'],
  fondos: ['recursos'],
  income: ['imposto', 'renda'],
  tax: ['imposto', 'renda'],
  impuesto: ['imposto', 'renda'],
  renta: ['renda'],
  minor: ['menor', 'menores'],
  minors: ['menor', 'menores'],
  child: ['menor'],
  hijo: ['menor'],
  judicial: ['judicial'],
  freeze: ['bloqueio'],
  block: ['bloqueio'],
  bloqueo: ['bloqueio'],
  minimum: ['minimo'],
  deposit: ['aporte'],
  maintenance: ['manutencao'],
  mantenimiento: ['manutencao'],
  before: ['antes', 'antigo'],
  previous: ['antes', 'anterior', 'antigo'],
  old: ['antigo', 'revogado'],
  revoked: ['revogado'],
  revocado: ['revogado'],
  antiguo: ['antigo'],
  version: ['versao'],
  suitability: ['adequacao', 'perfil'],
  idoneidad: ['adequacao', 'perfil'],
  tributacao: ['imposto', 'renda'],
  tributario: ['imposto', 'renda'],
  remessa: ['cambio', 'transferencia'],
  offshore: ['exterior', 'controlada'],
  resgatar: ['resgate', 'dia', 'aplicacao'],
  resgato: ['resgate', 'dia'],
  pedir: ['solicitar', 'prazo'],
  agora: ['dia', 'aplicacao'],
  documentos: ['documento', 'cadastro'],
  faltando: ['pendencia', 'exigidos']
};

export function tokenizeQueryPt(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  const base = normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !STOPWORDS_PT.has(t));

  const expanded: string[] = [];
  for (const tok of base) {
    expanded.push(tok);
    const mapped = CROSS_LANG_MAP[tok];
    if (mapped) expanded.push(...mapped);
  }
  return expanded.map(stemPtLight);
}

export function isItemVigenteOnDate(item: Item, dataRef: string): boolean {
  if (item.vigenciaInicio > dataRef) return false;
  if (item.vigenciaFim !== null && dataRef > item.vigenciaFim) return false;
  return true;
}

export function isHistoricalQuery(pergunta: string, dataReferencia?: string | null): boolean {
  if (dataReferencia && dataReferencia < '2026-01-01') return true;
  const norm = pergunta
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return /\b(antes|antigo|antiga|antiguo|anterior|revogad[oa]|revoked|revocado|previous|before|old|versao\s*1|version\s*1|v1\b|60\s*(?:dias|days)|2025)\b/.test(norm);
}

export interface RetrieveOptions {
  pergunta: string;
  dataReferencia?: string | null;
  topK?: number;
  minScore?: number;
  corpusKind?: 'official' | 'glina' | 'fictional';
}

export function retrieveItems(opts: RetrieveOptions): {
  itens: ItemRecuperado[];
  consultaHistorica: boolean;
  dataReferenciaEfetiva: string;
} {
  const index = loadCorpusIndex();
  const today = new Date().toISOString().slice(0, 10);
  const dataRef = opts.dataReferencia?.trim() || today;
  const historical = isHistoricalQuery(opts.pergunta, opts.dataReferencia);
  const topK = opts.topK ?? 6;
  const minScore = opts.minScore ?? 0.35;

  const queryTokens = tokenizeQueryPt(opts.pergunta);
  if (queryTokens.length === 0) {
    return { itens: [], consultaHistorica: historical, dataReferenciaEfetiva: dataRef };
  }

  const candidates = index.itens.filter((item) => {
    if (opts.corpusKind && (item.kind ?? 'fictional') !== opts.corpusKind) return false;
    if (historical) {
      return dataRef < '2026-01-01' ? isItemVigenteOnDate(item, dataRef) : true;
    }
    return item.status === 'vigente' && isItemVigenteOnDate(item, dataRef);
  });

  const N = Math.max(1, candidates.length);
  const avgdl = Math.max(1, candidates.reduce((sum, item) => sum + item.tokens.length, 0) / N);
  const df = new Map<string, number>();
  for (const item of candidates) {
    for (const token of new Set(item.tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  }
  const k1 = 1.2;
  const b = 0.75;

  const numbersInQuery = queryTokens.filter((t) => /^\d+$/.test(t));
  const asksException = /exce[cç][aã]o|bloqueio|judicial|pend[eê]ncia|impedimento/i.test(opts.pergunta);

  const scored: ItemRecuperado[] = candidates.map((item) => {
    const tfMap = new Map<string, number>();
    for (const tok of item.tokens) {
      tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);
    }

    if (!queryTokens.some((token) => tfMap.has(token))) {
      return { item, score: 0, viaRemissao: false };
    }

    let score = 0;
    const dl = Math.max(1, item.tokens.length);
    for (const qt of new Set(queryTokens)) {
      const tf = tfMap.get(qt) ?? 0;
      if (tf === 0) continue;
      const tokenDf = df.get(qt) ?? 1;
      const idf = Math.log(1 + (N - tokenDf + 0.5) / (tokenDf + 0.5));
      const num = tf * (k1 + 1);
      const den = tf + k1 * (1 - b + b * (dl / avgdl));
      score += idf * (num / den);
    }

    // Reforço determinístico para match exato de números e título de seção
    for (const numTok of numbersInQuery) {
      if (tfMap.has(numTok)) score += 0.35;
    }
    const secTokens = new Set(tokenizeQueryPt(item.secao));
    for (const qt of new Set(queryTokens)) {
      if (secTokens.has(qt)) score += 0.45;
    }
    const document = index.documentos.find((doc) => doc.id === item.documento && doc.versao === item.versao);
    const titleTokens = new Set(tokenizeQueryPt(document?.titulo ?? item.documento));
    for (const qt of new Set(queryTokens)) {
      if (titleTokens.has(qt)) score += 0.3;
    }
    // Prioridade leve à versão vigente quando empate ou consulta mista
    if (item.status === 'vigente') score += /\b(hoje|agora|atual|ainda vale|2026)\b/i.test(opts.pergunta) ? 1.2 : 0.2;
    // Preferência explícita para normas primárias sobre o FAQ explicativo
    if (item.documento !== 'faq') score += 1.35;
    // Exceções não devem dominar uma pergunta geral sobre prazo ou regra principal.
    if (/^exceção de impedimento:/i.test(item.texto) && !asksException) score -= 3;

    return { item, score: Number(score.toFixed(4)), viaRemissao: false };
  });

  // O FAQ resume normas, mas a evidência primária deve vir antes dele.
  // Propaga relevância apenas para a norma citada que também casou lexicalmente.
  scored.sort((a, bItem) => bItem.score - a.score);
  const scoredByRef = new Map(scored.map((entry) => [entry.item.ref, entry]));
  for (const entry of scored.slice(0, 5)) {
    if (entry.item.documento !== 'faq' || entry.score <= 0) continue;
    for (const ref of entry.item.remete) {
      const target = scoredByRef.get(ref);
      if (!target || target.score <= 0 || target.item.documento === 'faq' ||
          (/^exceção de impedimento:/i.test(target.item.texto) && !asksException)) continue;
      target.score = Math.max(target.score, Number((entry.score + 2.2).toFixed(4)));
    }
  }
  scored.sort((a, bItem) => bItem.score - a.score);
  const bestScore = scored[0]?.score ?? 0;
  if (bestScore < minScore) {
    return { itens: [], consultaHistorica: historical, dataReferenciaEfetiva: dataRef };
  }

  const top = scored.filter((s) => s.score >= minScore * 0.6).slice(0, topK);
  const byRef = new Map<string, ItemRecuperado>(top.map((r) => [r.item.ref, r]));

  // Expansão de 1 salto por remissões dos 3 primeiros resultados
  const indexByRef = new Map(index.itens.map((it) => [it.ref, it]));
  for (const r of top.slice(0, 3)) {
    for (const targetRef of r.item.remete) {
      if (byRef.has(targetRef)) continue;
      const targetItem = indexByRef.get(targetRef);
      if (!targetItem) continue;
      if (opts.corpusKind && (targetItem.kind ?? 'fictional') !== opts.corpusKind) continue;
      if (!historical && targetItem.status !== 'vigente') continue;
      byRef.set(targetRef, {
        item: targetItem,
        score: Number((r.score * 0.5).toFixed(4)),
        viaRemissao: true
      });
    }
  }

  const finalList = Array.from(byRef.values()).slice(0, topK);
  return { itens: finalList, consultaHistorica: historical, dataReferenciaEfetiva: dataRef };
}
