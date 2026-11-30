import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { cookies } from 'next/headers';
import ChatInterface from '@/components/ChatInterface';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].home;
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

      <div className="hero-card">
        <div className="hero-copy">
          <div className="pill">
            <ShieldCheck size={14} /> {t.heroPill}
          </div>
          <h2>
            {t.heroHeading} <em>{t.heroEmphasis}</em>
          </h2>
          <p>{t.heroBody}</p>
          <div className="hero-mini">
            <span>
              <CheckCircle2 size={15} /> {t.heroCheck1}
            </span>
            <span>
              <CheckCircle2 size={15} /> {t.heroCheck2}
            </span>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orb" />
          <div className="art-card">
            <div className="art-line long" />
            <div className="art-line" />
            <div className="art-line short" />
            <div className="art-check">✓</div>
          </div>
        </div>
      </div>

      <div className="section-title">
        <div>
          <span>{t.sectionIndex}</span>
          <h3>{t.sectionTitle}</h3>
        </div>
        <span className="section-note">{t.sectionNote}</span>
      </div>

      <ChatInterface locale={locale} />
    </div>
  );
}
