'use client';

import { useRouter } from 'next/navigation';
import { LOCALE_COOKIE, type Locale } from '@/lib/i18n';

const OPTIONS: Array<{ code: Locale; short: string; label: string }> = [
  { code: 'pt-BR', short: 'PT-BR', label: 'Português (BR)' },
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'es', short: 'ES', label: 'Español' }
];

export default function LanguageSwitcher({
  currentLocale,
  ariaLabel
}: {
  currentLocale: Locale;
  ariaLabel: string;
}) {
  const router = useRouter();

  function selectLocale(nextLocale: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div role="group" aria-label={ariaLabel} className="lang-switcher">
      {OPTIONS.map((opt) => {
        const active = opt.code === currentLocale;
        return (
          <button
            key={opt.code}
            type="button"
            className={`lang-btn ${active ? 'lang-btn-active' : ''}`}
            aria-pressed={active}
            title={opt.label}
            onClick={() => selectLocale(opt.code)}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
}
