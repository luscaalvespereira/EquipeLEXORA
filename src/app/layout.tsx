import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { getConfig } from '@/lib/config';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lexora Compliance — Assistente com Fundamentação Documental',
  description:
    'Assistente de compliance trilíngue (PT-BR, EN, ES) com documentos fictícios, motor de regras determinístico e verificador de citações.'
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = getConfig();
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale];

  return (
    <html lang={t.htmlLang}>
      <body>
        <div className="notice-banner" role="note">
          <strong>{t.banner.prefix}</strong> {t.banner.body}
        </div>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand">
              {cfg.productName}
            </Link>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <nav aria-label="Main navigation" className="nav-links">
                <Link href="/">{t.nav.chat}</Link>
                <Link href="/documentos">{t.nav.documents}</Link>
                <Link href="/fila">{t.nav.queue}</Link>
                <Link href="/avaliacao">{t.nav.eval}</Link>
              </nav>
              <LanguageSwitcher currentLocale={locale} ariaLabel={t.nav.languageLabel} />
            </div>
          </div>
        </header>
        <main className="container main-content">{children}</main>
        <footer className="site-footer">
          <div className="container">
            {t.footer.tagline} · <span>{t.footer.versionLabel}</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
