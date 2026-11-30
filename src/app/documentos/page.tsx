import { cookies } from 'next/headers';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';

export const dynamic = 'force-dynamic';

export default async function DocumentosPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].documentsPage;
  const index = loadCorpusIndex();

  return (
    <div>
      <h1>{t.title}</h1>
      <p>
        {t.totalDocsLabel} <strong>{index.totalDocumentos}</strong> · {t.totalItemsLabel}{' '}
        <strong>{index.totalItens}</strong>
      </p>

      {index.documentos.map((doc) => {
        const items = index.itens.filter((it) => it.documento === doc.id && it.versao === doc.versao);
        return (
          <section key={`${doc.id}@${doc.versao}`} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <h2 style={{ margin: 0 }}>{doc.titulo}</h2>
              <span className={`badge ${doc.status === 'vigente' ? 'badge-atende' : 'badge-nao_atende'}`}>
                v{doc.versao} · {doc.status === 'vigente' ? t.statusVigente : t.statusRevogado}
              </span>
            </div>
            <p style={{ color: '#4b5563', fontSize: '0.9rem' }}>
              {t.validityPrefix} {doc.vigenciaInicio} {t.until} {doc.vigenciaFim ?? t.active} · SHA-256:{' '}
              <code>{doc.sha256?.slice(0, 12)}…</code>
            </p>
            {items.map((it) => (
              <div key={it.ref} id={it.ref} className="citation-box">
                <strong>{it.ref}</strong> — <em>{it.secao}</em>
                <p style={{ margin: '0.3rem 0 0 0' }}>{it.texto}</p>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
