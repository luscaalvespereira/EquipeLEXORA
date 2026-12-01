'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';

export default function CitationCard({
  citation,
  locale
}: {
  citation: RespostaPipeline['citacoes'][number];
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const t = DICTIONARIES[locale].citation;

  return (
    <div className="citation-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <code>{citation.ref}</code> ·{' '}
          <span className="badge">{citation.kind === 'official' ? 'Fonte oficial' : citation.kind === 'glina' ? 'Material Glina' : 'Cenário fictício'}</span>{' '}
          {citation.kind === 'official' && <span className="badge">{citation.textType === 'summary' ? 'Resumo editorial' : 'Trecho original'}</span>}{' '}
          <span className={`badge ${citation.status === 'vigente' ? 'badge-atende' : 'badge-nao_atende'}`}>
            {citation.status === 'vigente' ? t.statusVigente : t.statusRevogado}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn-secondary" onClick={() => setOpen((v) => !v)}>
            {open ? t.hideText : t.showText}
          </button>
          <Link href={`/documentos#${citation.ref}`} className="btn-secondary" style={{ textDecoration: 'none' }}>
            {t.openInDoc}
          </Link>
          {citation.sourceUrl && <a href={citation.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">Fonte original ↗</a>}
        </div>
      </div>

      {open && (
        <div style={{ marginTop: '0.5rem', fontSize: '0.92rem' }}>
          <p style={{ margin: '0 0 0.25rem 0', color: '#4b5563' }}>
            {t.validityPrefix} {citation.vigenciaInicio} {t.validityUntil}{' '}
            {citation.vigenciaFim ?? t.validityActive}
          </p>
          {citation.checkedAt && <p>Consulta: {citation.checkedAt}{citation.page ? ` · página ${citation.page}` : ''}{citation.label ? ` · ${citation.label}` : ''}</p>}
          <blockquote style={{ margin: 0, paddingLeft: '0.6rem', borderLeft: '2px solid #9ca3af' }}>
            {citation.texto}
          </blockquote>
        </div>
      )}
    </div>
  );
}
