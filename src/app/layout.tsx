import type { Metadata } from 'next';
import { Newsreader, Poppins } from 'next/font/google';
import { cookies } from 'next/headers';
import AppShell from '@/components/AppShell';
import VLibrasWidget from '@/components/VLibrasWidget';
import { getConfig } from '@/lib/config';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';
import './globals.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap'
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap'
});

export const metadata: Metadata = {
  title: 'Lexora Compliance — Assistente de Compliance Verificável',
  description:
    'Assistente de compliance neuro-simbólico em português simples com motor de regras determinístico, verificador formal V1-V7 e acessibilidade VLibras.'
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = getConfig();
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale];
  const index = loadCorpusIndex();

  return (
    <html lang={t.htmlLang} className={`${poppins.variable} ${newsreader.variable}`}>
      <body>
        <AppShell
          locale={locale}
          productName={cfg.productName}
          totalDocs={index.totalDocumentos}
          totalItems={index.totalItens}
        >
          {children}
        </AppShell>
        {LEXORA_FEATURES.vlibrasWidget && <VLibrasWidget />}
      </body>
    </html>
  );
}
