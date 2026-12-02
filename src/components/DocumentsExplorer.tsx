'use client';

import { BookOpen, FileSearch, Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { Documento, Item } from '@/lib/types';
import SafeExternalLink from './SafeExternalLink';

export default function DocumentsExplorer({
  locale,
  documentos,
  itens
}: {
  locale: Locale;
  documentos: Documento[];
  itens: Item[];
}) {
  const t = DICTIONARIES[locale].documentsPage;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const filteredDocs = documentos
    .map((doc) => {
      const docItems = itens.filter(
        (it) =>
          it.documento === doc.id &&
          it.versao === doc.versao &&
          (!q ||
            doc.titulo.toLowerCase().includes(q) ||
            it.ref.toLowerCase().includes(q) ||
            it.secao.toLowerCase().includes(q) ||
            it.texto.toLowerCase().includes(q))
      );
      return { doc, docItems };
    })
    .filter(({ docItems }) => docItems.length > 0 || !q);

  return (
    <div>
      <div className="stat-row">
        <div className="stat">
          <BookOpen size={20} color="#a0805a" />
          <div>
            <strong>{documentos.length}</strong>
            <span>{t.totalDocsLabel}</span>
          </div>
        </div>
        <div className="stat">
          <FileSearch size={20} color="#a0805a" />
          <div>
            <strong>{itens.length}</strong>
            <span>{t.totalItemsLabel}</span>
          </div>
        </div>
        <div className="stat">
          <ShieldCheck size={20} color="#a0805a" />
          <div>
            <strong>{t.corpusStatusActive}</strong>
            <span>{t.corpusStatusTitle}</span>
          </div>
        </div>
      </div>

      <div className="filter-box">
        <Search size={18} color="#6c8075" />
        <input
          type="search"
          aria-label={t.searchPlaceholder}
          placeholder={t.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filteredDocs.length === 0 ? (
        <div className="card">{t.noMatches}</div>
      ) : (
        filteredDocs.map(({ doc, docItems }) => (
          <section key={`${doc.id}@${doc.versao}`} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{doc.titulo}</h2>
              <span className="badge">{doc.kind === 'official' ? 'Fonte oficial' : doc.kind === 'glina' ? 'Material Glina' : 'Cenário fictício'}</span>
              <span className={`badge ${doc.status === 'vigente' ? 'badge-atende' : 'badge-nao_atende'}`}>
                v{doc.versao} · {doc.status === 'vigente' ? t.statusVigente : t.statusRevogado}
              </span>
            </div>
            <p style={{ color: '#4b5563', fontSize: '0.88rem' }}>
              {doc.issuer && `${doc.issuer} · ${doc.jurisdiction} · `}{t.validityPrefix} {doc.vigenciaInicio} {t.until} {doc.vigenciaFim ?? t.active}
              {doc.checkedAt && ` · consulta ${doc.checkedAt}`}
              {doc.sha256 && <> · SHA-256: <code>{doc.sha256.slice(0, 14)}…</code></>}
            </p>
            {doc.sourceUrl && (
              <p>
                {LEXORA_FEATURES.safeExternalLinks ? (
                  <SafeExternalLink href={doc.sourceUrl} orgaoOficial={doc.issuer || doc.titulo}>
                    Consultar documento oficial
                  </SafeExternalLink>
                ) : (
                  <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Consultar documento oficial ↗
                  </a>
                )}
              </p>
            )}
            {docItems.map((it) => (
              <div key={it.ref} id={it.ref} className="citation-box">
                <strong>{it.ref}</strong> — <em>{it.secao}</em>
                {it.page && ` · página ${it.page}`}
                {it.kind === 'official' && <span className="badge">{it.textType === 'summary' ? 'Resumo editorial' : 'Trecho original'}</span>}
                <p style={{ margin: '0.3rem 0 0 0' }}>{it.texto}</p>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
