import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const DOCS_DIR = path.resolve(process.cwd(), 'docs-fiction');
const INDEX_PATH = path.resolve(process.cwd(), 'index', 'itens.json');
const CURATED_PATH = path.resolve(process.cwd(), 'corpus', 'documents.json');

const STOPWORDS_PT = new Set([
  'a', 'ao', 'aos', 'as', 'ate', 'com', 'como', 'da', 'das', 'de', 'do', 'dos',
  'e', 'em', 'entre', 'esta', 'este', 'essa', 'esse', 'foi', 'ha', 'isso', 'ja',
  'na', 'nas', 'no', 'nos', 'o', 'os', 'ou', 'para', 'pela', 'pelas', 'pelo',
  'pelos', 'por', 'qual', 'quais', 'quando', 'que', 'se', 'sem', 'ser', 'so',
  'sua', 'suas', 'seu', 'seus', 'sobre', 'tem', 'uma', 'umas', 'um', 'uns'
]);

function stemPtLight(tok: string): string {
  if (tok.length <= 4) return tok;
  if (tok.endsWith('oes') || tok.endsWith('aes') || tok.endsWith('aos')) return tok.slice(0, -3) + 'ao';
  if (tok.endsWith('res') || tok.endsWith('zes')) return tok.slice(0, -2);
  if (tok.endsWith('s') && !tok.endsWith('ss')) return tok.slice(0, -1);
  return tok;
}

export function tokenizePt(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  return normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !STOPWORDS_PT.has(t))
    .map(stemPtLight);
}

function toIsoDate(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function listMarkdownFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listMarkdownFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(full);
  }
  return files.sort();
}

function main(): void {
  const files = listMarkdownFiles(DOCS_DIR);
  const documentos: Array<Record<string, unknown>> = [];
  const itens: Array<Record<string, unknown>> = [];

  for (const filePath of files) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const sha256 = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!match) throw new Error(`Formato inválido em ${filePath}`);
    const fm = yaml.load(match[1]) as Record<string, unknown>;

    const docId = String(fm.id);
    const versao = String(fm.versao);
    const vigenciaInicio = toIsoDate(fm.vigencia_inicio) ?? '';
    const vigenciaFim = toIsoDate(fm.vigencia_fim);
    const status = fm.status === 'revogado' ? 'revogado' : 'vigente';

    documentos.push({
      id: docId,
      titulo: String(fm.titulo),
      versao,
      vigenciaInicio,
      vigenciaFim,
      status,
      substitui: fm.substitui ? String(fm.substitui) : null,
      ficticio: true,
      sha256,
      kind: 'fictional',
      jurisdiction: 'Cenário fictício Glina'
    });

    const lines = match[2].split(/\r?\n/);
    let currentSection = 'Geral';
    const refRegex = /([a-z0-9_]+@\d+\.\d+#\d+\.\d+)/g;

    for (const line of lines) {
      const secMatch = line.trim().match(/^##\s+(.+)$/);
      if (secMatch) {
        currentSection = secMatch[1].trim();
        continue;
      }
      const itemMatch = line.trim().match(/^\*\*(\d+\.\d+)\*\*\s+(.+)$/);
      if (!itemMatch) continue;
      const numero = itemMatch[1];
      const texto = itemMatch[2].trim();
      const ref = `${docId}@${versao}#${numero}`;
      const remete = Array.from(new Set(texto.match(refRegex) ?? []));
      const tokens = tokenizePt(`${currentSection} ${texto}`);

      itens.push({
        ref,
        documento: docId,
        versao,
        numero,
        secao: currentSection,
        texto,
        remete,
        status,
        vigenciaInicio,
        vigenciaFim,
        tokens
        ,kind: 'fictional'
      });
    }
  }

  if (fs.existsSync(CURATED_PATH)) {
    const curated = JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8')) as Array<{
      id: string; title: string; issuer: string; kind: 'official' | 'glina'; pillar?: string;
      jurisdiction: string; version: string; sourceUrl: string; checkedAt: string;
      effectiveFrom: string; effectiveTo: string | null;
      passages: Array<{ id: string; documentId: string; page: number | null; label?: string; section?: string; text: string; textType?: 'original' | 'summary' }>;
    }>;
    const knownIds = new Set(documentos.map((d) => String(d.id)));
    const knownRefs = new Set(itens.map((it) => String(it.ref)));
    for (const doc of curated) {
      if (!doc.id || knownIds.has(doc.id) || !['official', 'glina'].includes(doc.kind) ||
          !/^https:\/\//.test(doc.sourceUrl) || !/^\d{4}-\d{2}-\d{2}$/.test(doc.checkedAt) ||
          !Array.isArray(doc.passages) || doc.passages.length === 0) {
        throw new Error(`Documento curado inválido: ${doc.id}`);
      }
      knownIds.add(doc.id);
      documentos.push({ id: doc.id, titulo: doc.title, versao: doc.version, vigenciaInicio: doc.effectiveFrom,
        vigenciaFim: doc.effectiveTo, status: 'vigente', substitui: null, ficticio: false,
        kind: doc.kind, pillar: doc.pillar, jurisdiction: doc.jurisdiction, issuer: doc.issuer,
        sourceUrl: doc.sourceUrl, checkedAt: doc.checkedAt });
      for (const passage of doc.passages) {
        if (passage.documentId !== doc.id || !passage.id || !passage.text || knownRefs.has(passage.id)) {
          throw new Error(`Trecho curado inválido: ${passage.id}`);
        }
        knownRefs.add(passage.id);
        itens.push({ ref: passage.id, documento: doc.id, versao: doc.version,
          numero: passage.label ?? passage.id, secao: passage.section ?? passage.label ?? 'Geral',
          texto: passage.text, remete: [], status: 'vigente', vigenciaInicio: doc.effectiveFrom,
          vigenciaFim: doc.effectiveTo, tokens: tokenizePt(`${doc.title} ${passage.section ?? ''} ${passage.text}`),
          kind: doc.kind, sourceUrl: doc.sourceUrl, checkedAt: doc.checkedAt,
          page: passage.page, label: passage.label, textType: passage.textType ?? 'original' });
      }
    }
  }

  const totalTokens = itens.reduce((acc, it) => acc + (it.tokens as string[]).length, 0);
  const avgDocLen = itens.length > 0 ? totalTokens / itens.length : 0;

  const df: Record<string, number> = {};
  for (const item of itens) {
    const unique = new Set(item.tokens as string[]);
    for (const tok of unique) {
      df[tok] = (df[tok] ?? 0) + 1;
    }
  }

  const payload = {
    geradoEm: new Date().toISOString(),
    totalDocumentos: documentos.length,
    totalItens: itens.length,
    avgDocLen,
    df,
    documentos,
    itens
  };

  fs.mkdirSync(path.dirname(INDEX_PATH), { recursive: true });
  fs.writeFileSync(INDEX_PATH, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`build:index OK — ${documentos.length} documentos e ${itens.length} itens gravados em index/itens.json`);
}

main();
