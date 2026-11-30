import { cookies } from 'next/headers';
import GpsWizard from '@/components/GpsWizard';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function GpsPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].gpsPage;
  const badge = DICTIONARIES[locale].shell.editionBadge;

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

      <GpsWizard locale={locale} />
    </div>
  );
}
