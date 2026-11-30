import { cookies } from 'next/headers';
import ChatInterface from '@/components/ChatInterface';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].home;

  return (
    <div>
      <h1>{t.title}</h1>
      <p>{t.subtitle}</p>
      <ChatInterface locale={locale} />
    </div>
  );
}
