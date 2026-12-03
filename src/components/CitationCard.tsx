'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import SafeExternalLink from './SafeExternalLink';

const FRIENDLY_DOC_NAMES: Record<string, Record<Locale, string>> = {
  regulamento: {
    'pt-BR': 'Regulamento Geral',
    en: 'General Regulation',
    es: 'Reglamento General'
  },
  tabela_taxas: {
    'pt-BR': 'Tabela Oficial de Taxas',
    en: 'Official Fee Schedule',
    es: 'Tabla Oficial de Tarifas'
  },
  politica_kyc: {
    'pt-BR': 'Política Cadastral (KYC)',
    en: 'KYC Policy',
    es: 'Política de KYC'
  },
  faq: {
    'pt-BR': 'FAQ Aprovado',
    en: 'Approved FAQ',
    es: 'Preguntas Frecuentes'
  }
};

function formatLegalDesignLabel(ref: string, locale: Locale, customLabel?: string): string {
  if (customLabel) return customLabel;
  const match = ref.match(/^([a-z0-9_-]+)@([^#]+)#(.+)$/i);
  if (!match) return ref;
  const [, docId, version, itemNum] = match;
  const friendlyDoc = FRIENDLY_DOC_NAMES[docId]?.[locale] ?? docId;
  const itemWord = locale === 'en' ? 'Item' : locale === 'es' ? 'Ítem' : 'Item';
  return `${friendlyDoc} (v${version}) · ${itemWord} ${itemNum}`;
}

export default function CitationCard({
  citation,
  locale,
  number,
  anchorId
}: {
  citation: RespostaPipeline['citacoes'][number];
  locale: Locale;
  number?: number;
  anchorId?: string;
}) {
  const [open, setOpen] = useState(true);
  const t = DICTIONARIES[locale].citation;
  const friendlyTitle = formatLegalDesignLabel(citation.ref, locale, citation.label);

  return (
    <div className="citation-box" id={anchorId ?? (number ? `citation-${number}` : undefined)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          <strong className="citation-friendly-title">{number ? `[${number}] ` : ''}{friendlyTitle}</strong>
          <span className="badge">
            {citation.kind === 'official'
              ? 'Fonte oficial'
              : citation.kind === 'glina'
                ? 'Material Glina'
                : 'Cenário fictício'}
          </span>
          {citation.kind === 'official' && (
            <span className="badge">
              {citation.textType === 'summary' ? 'Resumo editorial' : 'Trecho original'}
            </span>
          )}
          <span className={`badge ${citation.status === 'vigente' ? 'badge-atende' : 'badge-nao_atende'}`}>
            {citation.status === 'vigente' ? t.statusVigente : t.statusRevogado}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={() => setOpen((v) => !v)}>
            {open ? t.hideText : t.showText}
          </button>
          <Link href={`/documentos#${citation.ref}`} className="btn-secondary" style={{ textDecoration: 'none' }}>
            {t.openInDoc}
          </Link>
          {citation.sourceUrl &&
            (LEXORA_FEATURES.safeExternalLinks ? (
              <SafeExternalLink href={citation.sourceUrl} orgaoOficial={friendlyTitle} className="btn-secondary">
                Fonte original
              </SafeExternalLink>
            ) : (
              <a href={citation.sourceUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                Fonte original ↗
              </a>
            ))}
        </div>
      </div>

      {open && (
        <div style={{ marginTop: '0.6rem', fontSize: '0.92rem' }}>
          <p style={{ margin: '0 0 0.25rem 0', color: 'var(--muted)', fontSize: '0.82rem' }}>
            Chave técnica: <code>{citation.ref}</code> · {t.validityPrefix} {citation.vigenciaInicio} {t.validityUntil}{' '}
            {citation.vigenciaFim ?? t.validityActive}
          </p>
          {citation.checkedAt && (
            <p style={{ margin: '0 0 0.35rem 0', color: 'var(--muted)', fontSize: '0.82rem' }}>
              Consulta: {citation.checkedAt}
              {citation.page ? ` · página ${citation.page}` : ''}
            </p>
          )}
          <p style={{ margin: '0 0 0.3rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
            {citation.documento} · {citation.page ? `página ${citation.page}` : `item/seção ${citation.numero}`}
            {citation.textType === 'summary' ? ' · resumo editorial indexado' : ' · trecho indexado do documento'}
          </p>
          <blockquote style={{ margin: 0, paddingLeft: '0.75rem', borderLeft: '3px solid var(--primary)' }}>
            {citation.texto}
          </blockquote>
        </div>
      )}
    </div>
  );
}
