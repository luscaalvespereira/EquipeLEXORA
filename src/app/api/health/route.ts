import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';
import { loadRules } from '@/lib/rules/engine';

export async function GET() {
  const cfg = getConfig();
  const index = loadCorpusIndex();
  const rules = loadRules();

  return NextResponse.json({
    status: 'ok',
    pipeline: cfg.pipeline,
    llmConfigured: Boolean(cfg.llmApiKey),
    llmModel: cfg.llmModel,
    totalDocumentos: index.totalDocumentos,
    totalItens: index.totalItens,
    totalRegras: rules.length
  });
}
