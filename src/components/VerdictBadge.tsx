import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';

export default function VerdictBadge({
  veredito,
  degradada,
  locale
}: {
  veredito: RespostaPipeline['veredito'];
  degradada: boolean;
  locale: Locale;
}) {
  const labels = DICTIONARIES[locale].verdicts;

  return (
    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
      <span className={`badge badge-${veredito}`}>{labels[veredito]}</span>
      {degradada && <span className="badge badge-degradado">{labels.degradedBadge}</span>}
    </div>
  );
}
