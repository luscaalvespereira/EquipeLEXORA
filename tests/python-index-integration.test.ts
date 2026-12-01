import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { clearCorpusCache, retrieveItems } from '@/lib/retrieval/bm25';
import { runPipeline } from '@/lib/pipeline';

describe('Python → índice Next.js → resposta com citação', () => {
  it.skipIf(!fs.existsSync(path.join(process.cwd(), '.venv', 'Scripts', 'python.exe')))(
    'recupera e cita um trecho de PDF com página e URL', async () => {
    const project = process.cwd();
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lexora-integration-'));
    try {
      fs.mkdirSync(path.join(temp, 'corpus'));
      fs.mkdirSync(path.join(temp, 'docs-fiction'));
      const manifest = path.join(temp, 'manifest.json');
      const pdf = path.join(project, 'python', 'tests', 'fixtures', 'two_pages.pdf');
      fs.writeFileSync(manifest, JSON.stringify([{
        id: 'pdf_integration', title: 'Documento de teste de origem de recursos',
        issuer: 'Fixture de integração', version: 'teste-1', kind: 'official',
        pillar: 'documentacao', jurisdiction: 'Brasil',
        sourceUrl: 'https://example.org/pdf-integration', checkedAt: '2026-12-01',
        effectiveFrom: '2026-01-01', file: pdf
      }]));
      const python = path.join(project, '.venv', 'Scripts', 'python.exe');
      const ingestion = spawnSync(python, ['-B', path.join(project, 'python', 'ingest.py'), manifest,
        '--output', path.join(temp, 'corpus', 'documents.json')], { encoding: 'utf8' });
      expect(ingestion.status, ingestion.stderr).toBe(0);
      const build = spawnSync(process.execPath,
        [path.join(project, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(project, 'scripts', 'build-index.ts')],
        { cwd: temp, encoding: 'utf8' });
      expect(build.status, build.stderr).toBe(0);
      process.chdir(temp);
      clearCorpusCache();
      const found = retrieveItems({ pergunta: 'cadastro exigido para pagamento e origem dos recursos',
        corpusKind: 'official' });
      expect(found.itens[0]?.item.ref).toBe('pdf_integration-p1-t1');
      expect(found.itens[0]?.item.page).toBe(1);
      const result = await runPipeline({ pergunta: 'Quais documentos de origem dos recursos para cadastro e pagamento?',
        skipLog: true });
      expect(result.citacoes[0]?.ref).toBe('pdf_integration-p1-t1');
      expect(result.citacoes[0]?.sourceUrl).toBe('https://example.org/pdf-integration');
      expect(result.citacoes[0]?.page).toBe(1);
    } finally {
      process.chdir(project);
      clearCorpusCache();
      if (path.resolve(temp).startsWith(path.resolve(os.tmpdir()) + path.sep)) {
        fs.rmSync(temp, { recursive: true, force: true });
      }
    }
  });
});
