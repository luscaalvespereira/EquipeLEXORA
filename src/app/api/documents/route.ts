import { NextResponse } from 'next/server';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';

export async function GET() {
  const index = loadCorpusIndex();
  return NextResponse.json({
    geradoEm: index.geradoEm,
    totalDocumentos: index.totalDocumentos,
    totalItens: index.totalItens,
    documentos: index.documentos,
    itens: index.itens.map(({ tokens: _tokens, ...rest }) => rest)
  });
}
