import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

interface Frontmatter {
  id: string;
  titulo: string;
  versao: string;
  vigencia_inicio: string;
  vigencia_fim: string | null;
  status: 'vigente' | 'revogado';
  substitui: string | null;
  ficticio: boolean;
}

interface ParsedItem {
  ref: string;
  documento: string;
  versao: string;
  numero: string;
  texto: string;
  remete: string[];
}

const DOCS_DIR = path.resolve(process.cwd(), 'docs-fiction');
const CURATED_PATH = path.resolve(process.cwd(), 'corpus', 'documents.json');

function toIsoDate(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

function listMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      files.push(full);
    }
  }
  return files.sort();
}

function parseDoc(filePath: string): { fm: Frontmatter; body: string; items: ParsedItem[] } {
  const raw = fs.readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error(`Cabeçalho YAML ausente ou inválido em ${filePath}`);
  }
  const data = yaml.load(match[1]) as Record<string, unknown>;
  const fm: Frontmatter = {
    id: String(data.id ?? ''),
    titulo: String(data.titulo ?? ''),
    versao: String(data.versao ?? ''),
    vigencia_inicio: toIsoDate(data.vigencia_inicio) ?? '',
    vigencia_fim: toIsoDate(data.vigencia_fim),
    status: (data.status === 'revogado' ? 'revogado' : 'vigente'),
    substitui: data.substitui ? String(data.substitui) : null,
    ficticio: Boolean(data.ficticio)
  };

  if (!fm.id || !fm.titulo || !fm.versao || !fm.vigencia_inicio || !fm.ficticio) {
    throw new Error(`Campos obrigatórios ausentes no cabeçalho de ${filePath}`);
  }
  if (!fm.titulo.toUpperCase().includes('FICTÍCIO')) {
    throw new Error(`Título sem marca FICTÍCIO em ${filePath}`);
  }
  const body = match[2];
  const lines = body.trim().split(/\r?\n/);
  const lastNonEmpty = [...lines].reverse().find((l) => l.trim().length > 0) ?? '';
  if (!lastNonEmpty.toUpperCase().includes('FICTÍCIO')) {
    throw new Error(`Rodapé sem marca FICTÍCIO em ${filePath}`);
  }

  const items: ParsedItem[] = [];
  const itemRegex = /^\*\*(\d+\.\d+)\*\*\s+(.+)$/;
  const refRegex = /([a-z0-9_]+@\d+\.\d+#\d+\.\d+)/g;

  for (const line of lines) {
    const m = line.trim().match(itemRegex);
    if (!m) continue;
    const numero = m[1];
    const texto = m[2].trim();
    const ref = `${fm.id}@${fm.versao}#${numero}`;
    const remete = Array.from(new Set(texto.match(refRegex) ?? []));
    items.push({ ref, documento: fm.id, versao: fm.versao, numero, texto, remete });
  }

  if (items.length === 0) {
    throw new Error(`Nenhum item numerado (**N.M**) encontrado em ${filePath}`);
  }

  return { fm, body, items };
}

function main(): void {
  const files = listMarkdownFiles(DOCS_DIR);
  if (files.length === 0) {
    throw new Error('Nenhum documento encontrado em docs-fiction/');
  }

  const parsed = files.map((f) => ({ file: f, ...parseDoc(f) }));
  const allRefs = new Set<string>();
  const vigenciaPorDoc = new Map<string, Frontmatter[]>();

  for (const doc of parsed) {
    const seenNums = new Set<string>();
    for (const item of doc.items) {
      if (seenNums.has(item.numero)) {
        throw new Error(`Item duplicado ${item.numero} em ${doc.file}`);
      }
      seenNums.add(item.numero);
      allRefs.add(item.ref);
    }
    const list = vigenciaPorDoc.get(doc.fm.id) ?? [];
    list.push(doc.fm);
    vigenciaPorDoc.set(doc.fm.id, list);
  }

  // Validar resolução de todas as remissões
  for (const doc of parsed) {
    for (const item of doc.items) {
      for (const target of item.remete) {
        if (!allRefs.has(target)) {
          throw new Error(`Remissão quebrada em ${item.ref} -> ${target}`);
        }
      }
      if (doc.fm.id === 'faq' && item.remete.length === 0) {
        throw new Error(`Item do FAQ ${item.ref} não cita explicitamente sua norma de origem`);
      }
    }
  }

  // Validar vigência única por documento (sem duas versões vigentes ao mesmo tempo)
  for (const [docId, versoes] of vigenciaPorDoc.entries()) {
    const vigentes = versoes.filter((v) => v.status === 'vigente');
    if (vigentes.length !== 1) {
      throw new Error(`Documento ${docId} deve ter exatamente 1 versão vigente (encontradas: ${vigentes.length})`);
    }
    const sorted = [...versoes].sort((a, b) => a.vigencia_inicio.localeCompare(b.vigencia_inicio));
    for (let i = 1; i < sorted.length; i++) {
      const prevFim = sorted[i - 1].vigencia_fim ?? '9999-12-31';
      if (prevFim >= sorted[i].vigencia_inicio) {
        throw new Error(`Sobreposição de vigência em ${docId}: ${sorted[i - 1].versao} e ${sorted[i].versao}`);
      }
    }
  }

  if (fs.existsSync(CURATED_PATH)) {
    const curated = JSON.parse(fs.readFileSync(CURATED_PATH, 'utf8')) as Array<{
      id: string; kind: string; sourceUrl: string; checkedAt: string; effectiveFrom: string;
      effectiveTo: string | null; jurisdiction: string;
      passages: Array<{ id: string; documentId: string; text: string; page: number | null }>;
    }>;
    const ids = new Set<string>();
    const passageIds = new Set<string>();
    for (const doc of curated) {
      if (!doc.id || ids.has(doc.id) || !['official', 'glina'].includes(doc.kind) ||
          !doc.jurisdiction || !/^https:\/\//.test(doc.sourceUrl) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(doc.checkedAt) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(doc.effectiveFrom) ||
          (doc.effectiveTo !== null && !/^\d{4}-\d{2}-\d{2}$/.test(doc.effectiveTo)) ||
          !Array.isArray(doc.passages) || doc.passages.length === 0) {
        throw new Error(`Documento curado inválido: ${doc.id}`);
      }
      ids.add(doc.id);
      for (const passage of doc.passages) {
        if (!passage.id || passageIds.has(passage.id) || passage.documentId !== doc.id ||
            !passage.text || (passage.page !== null && (!Number.isInteger(passage.page) || passage.page < 1))) {
          throw new Error(`Trecho curado inválido: ${passage.id}`);
        }
        passageIds.add(passage.id);
      }
    }
    console.log(`corpus oficial: ${curated.length} documentos e ${passageIds.size} trechos com metadados validados.`);
  }

  console.log(`docs:lint OK — ${parsed.length} documentos e ${allRefs.size} itens validados sem erros.`);
}

main();
