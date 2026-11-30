import { cookies } from 'next/headers';
import { getConfig } from '@/lib/config';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { listQueueItems } from '@/lib/storage/store';

export const dynamic = 'force-dynamic';

export default async function FilaPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].queuePage;
  const badge = DICTIONARIES[locale].shell.editionBadge;
  const cfg = getConfig();
  const { items, storageMode } = await listQueueItems(cfg);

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

      <div className="card">
        <strong>{t.storageLabel}</strong>{' '}
        {storageMode === 'redis' ? t.storageRedis : t.storageMemory}
      </div>

      {items.length === 0 ? (
        <div className="card">{t.empty}</div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.colProtocol}</th>
                <th>{t.colDate}</th>
                <th>{t.colCategory}</th>
                <th>{t.colQuestion}</th>
                <th>{t.colReason}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.protocolo}>
                  <td>
                    <code>{item.protocolo}</code>
                  </td>
                  <td>{item.criadoEm}</td>
                  <td>{item.categoriaSugerida}</td>
                  <td>{item.pergunta}</td>
                  <td>{item.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
