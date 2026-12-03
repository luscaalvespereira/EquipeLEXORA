'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

const COPY: Record<Locale, { top: string; bottom: string; nav: string }> = {
  'pt-BR': { top: 'Subir ao topo', bottom: 'Descer ao fim', nav: 'Controles de rolagem' },
  en: { top: 'Scroll to top', bottom: 'Scroll to bottom', nav: 'Scroll controls' },
  es: { top: 'Subir al inicio', bottom: 'Bajar al final', nav: 'Controles de desplazamiento' }
};

export default function ScrollControls({ locale }: { locale: Locale }) {
  const c = COPY[locale];
  return (
    <div className="scroll-controls" role="region" aria-label={c.nav}>
      <button
        type="button"
        className="scroll-btn"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        title={c.top}
        aria-label={c.top}
      >
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="scroll-btn"
        onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })}
        title={c.bottom}
        aria-label={c.bottom}
      >
        <ArrowDown size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
