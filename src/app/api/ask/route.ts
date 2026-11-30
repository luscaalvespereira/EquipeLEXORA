import { NextRequest, NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { runPipeline } from '@/lib/pipeline';
import { runInputGuard } from '@/lib/security/guard';
import { AskRequestSchema } from '@/lib/types';

export async function POST(req: NextRequest) {
  const cookieLocale = normalizeLocale(req.cookies.get(LOCALE_COOKIE)?.value);

  try {
    const body = (await req.json()) as unknown;
    const parsed = AskRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? DICTIONARIES[cookieLocale].backend.badRequest },
        { status: 400 }
      );
    }

    const locale = parsed.data.locale ?? cookieLocale;
    const cfg = getConfig();
    const forwarded = req.headers.get('x-forwarded-for');
    const clientIp = forwarded?.split(',')[0]?.trim() || '127.0.0.1';

    const guard = await runInputGuard(parsed.data.pergunta, clientIp, cfg, locale);
    if (!guard.allowed) {
      return NextResponse.json(
        { error: guard.error },
        { status: guard.statusCode ?? 400 }
      );
    }

    const result = await runPipeline({
      pergunta: guard.normalizedQuestion ?? parsed.data.pergunta,
      contexto: parsed.data.contexto,
      locale,
      clientIp,
      spendCapExceeded: guard.spendCapExceeded
    });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: DICTIONARIES[cookieLocale].backend.badRequest },
      { status: 400 }
    );
  }
}
