import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import AppShell from '@/components/AppShell';
import { getConfig } from '@/lib/config';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lexora AI — Assistente de Compliance Verificável',
  description:
    'Plataforma neuro-simbólica trilíngue (PT-BR, EN, ES) com motor de regras determinístico, GPS regulatório e verificador de citações.'
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = getConfig();
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale];
  const index = loadCorpusIndex();

  return (
    <html lang={t.htmlLang}>
      <body>
        <AppShell
          locale={locale}
          productName={cfg.productName}
          totalDocs={index.totalDocumentos}
          totalItems={index.totalItens}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
