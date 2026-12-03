import { cookies } from 'next/headers';
import FaqExplorer, { type FaqItem } from '@/components/FaqExplorer';
import faqData from '@/data/faq50.json';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale, type Locale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const PAGE_HEADER: Record<Locale, { eyebrow: string; title: string; subtitle: string; notice: string }> = {
  'pt-BR': {
    eyebrow: 'FAQ REGULATÓRIO · 50 PERGUNTAS',
    title: 'FAQ — Investimentos no Exterior (Brasil)',
    subtitle:
      'As 50 principais dúvidas de residentes fiscais no Brasil antes de investir fora do país, com base normativa e sinalização de encaminhamento humano.',
    notice:
      'Conteúdo educativo e informativo sobre regras cambiais, estruturas e tributação. Não constitui parecer jurídico nem recomendação individualizada de investimento.'
  },
  en: {
    eyebrow: 'REGULATORY FAQ · 50 QUESTIONS',
    title: 'FAQ — International Investing (Brazil Residents)',
    subtitle:
      'The 50 most common questions Brazilian tax residents ask before investing abroad, tagged with normative references and human handoff boundaries.',
    notice:
      'Educational and informational reference on FX, structures, and taxation. Does not constitute legal advice or personalized investment recommendation.'
  },
  es: {
    eyebrow: 'FAQ REGULATORIO · 50 PREGUNTAS',
    title: 'FAQ — Inversiones en el Exterior (Brasil)',
    subtitle:
      'Las 50 preguntas más frecuentes de residentes fiscales en Brasil antes de invertir fuera del país, con base normativa y señalización de derivación humana.',
    notice:
      'Contenido educativo e informativo sobre normas cambiarias, estructuras y tributación. No constituye dictamen jurídico ni recomendación individualizada de inversión.'
  }
};

export default async function FaqPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const header = PAGE_HEADER[locale];
  const badge = DICTIONARIES[locale].shell.editionBadge;

  return (
    <div>
      <div className="eyebrow">
        <span className="eyebrow-line" /> {header.eyebrow}
      </div>
      <div className="heading-row">
        <div>
          <h1>{header.title}</h1>
          <p className="lead">{header.subtitle}</p>
        </div>
        <div className="edition">{badge} ↗</div>
      </div>

      <div className="card" style={{ marginBottom: 16, borderLeft: '4px solid var(--accent)' }}>
        <p style={{ margin: 0, fontSize: '0.92rem' }}>{header.notice}</p>
      </div>

      <FaqExplorer locale={locale} items={faqData as FaqItem[]} />
    </div>
  );
}
