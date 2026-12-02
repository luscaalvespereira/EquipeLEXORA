import { NextRequest, NextResponse } from 'next/server';
import { getConfig, type LlmProvider } from '@/lib/config';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';
import { runPipeline } from '@/lib/pipeline';
import { runInputGuard } from '@/lib/security/guard';
import { AskRequestSchema } from '@/lib/types';
import { contextualizeQuestion } from '@/lib/conversation';

const MAX_BODY_BYTES = 8192;

async function readBodyLimited(req: NextRequest): Promise<{ ok: true; body: unknown } | { ok: false; status: 400 | 413 }> {
  const reader = req.body?.getReader();
  if (!reader) {
    try {
      const json = (await req.json()) as unknown;
      return { ok: true, body: json };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  const decoder = new TextDecoder();
  let raw = '';
  let bytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      raw += decoder.decode(value, { stream: true });
    }
    const parsed = JSON.parse(raw + decoder.decode()) as unknown;
    return { ok: true, body: parsed };
  } catch {
    return { ok: false, status: 400 };
  }
}

export async function POST(req: NextRequest) {
  const cookieLocale = normalizeLocale(req.cookies.get(LOCALE_COOKIE)?.value);

  const readRes = await readBodyLimited(req);
  if (!readRes.ok) {
    if (readRes.status === 413) {
      return NextResponse.json(
        { error: 'Requisição excede o limite máximo de 8 KB.' },
        { status: 413 }
      );
    }
    return NextResponse.json(
      { error: DICTIONARIES[cookieLocale].backend.badRequest },
      { status: 400 }
    );
  }

  const parsed = AskRequestSchema.safeParse(readRes.body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? DICTIONARIES[cookieLocale].backend.badRequest },
      { status: 400 }
    );
  }

  const locale = parsed.data.locale ?? cookieLocale;
  const requestedMode = parsed.data.mode ?? 'C';

  // Proteção herdada do Lexora-AI: modos de ablação (A ou B) via HTTP exigem token de avaliação
  if (requestedMode !== 'C') {
    const evalToken = process.env.LEXORA_EVAL_TOKEN;
    if (!evalToken || req.headers.get('x-lexora-eval-token') !== evalToken) {
      return NextResponse.json(
        { error: 'Modo disponível somente para avaliação autorizada.' },
        { status: 403 }
      );
    }
  }

  const cfg = getConfig(requestedMode);
  const forwarded = req.headers.get('x-forwarded-for');
  const clientIp = forwarded?.split(',')[0]?.trim() || '127.0.0.1';

  const guard = await runInputGuard(parsed.data.pergunta, clientIp, cfg, locale);
  if (!guard.allowed) {
    return NextResponse.json(
      { error: guard.error },
      { status: guard.statusCode ?? 400 }
    );
  }

  const rawByomProvider = req.headers.get('x-lexora-byom-provider')?.trim().toLowerCase();
  const rawByomKey = req.headers.get('x-lexora-byom-key')?.trim();
  const validByomProviders: LlmProvider[] = ['groq', 'gemini', 'openai', 'anthropic'];
  const byomOverride =
    rawByomProvider &&
    rawByomKey &&
    rawByomKey.length <= 256 &&
    validByomProviders.includes(rawByomProvider as LlmProvider)
      ? { provider: rawByomProvider as LlmProvider, apiKey: rawByomKey }
      : undefined;

  const result = await runPipeline({
    pergunta: contextualizeQuestion(guard.normalizedQuestion ?? parsed.data.pergunta, parsed.data.historico),
    historico: parsed.data.historico,
    contexto: parsed.data.contexto,
    locale,
    pipelineOverride: requestedMode,
    clientIp,
    spendCapExceeded: guard.spendCapExceeded,
    byomOverride
  });

  return NextResponse.json(result, { status: 200 });
}
