import { cookies } from 'next/headers';
import DocumentsExplorer from '@/components/DocumentsExplorer';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';

export const dynamic = 'force-dynamic';

export default async function DocumentosPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].documentsPage;
  const badge = DICTIONARIES[locale].shell.editionBadge;
  const index = loadCorpusIndex();

  return (
    <div>
      <div className="eyebrow">
        <span className="eyebrow-line" /> {t.eyebrow}
      </div>
      <div className="heading-row">
        <div>
          <h1>{t.title}</h1>
          <p className="lead">{t.subtitle}</p>
        </div>
        <div className="edition">{badge} ↗</div>
      </div>

      <DocumentsExplorer locale={locale} documentos={index.documentos} itens={index.itens} />
    </div>
  );
}
