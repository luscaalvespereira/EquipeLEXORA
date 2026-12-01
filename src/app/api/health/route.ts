import { NextResponse } from 'next/server';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';
import { loadRules } from '@/lib/rules/engine';

export async function GET() {
  const index = loadCorpusIndex();
  const rules = loadRules();

  return NextResponse.json({
    status: 'ok',
    pipeline: 'C',
    totalDocumentos: index.totalDocumentos,
    totalItens: index.totalItens,
    totalRegras: rules.length
  });
}
