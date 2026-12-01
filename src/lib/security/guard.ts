import type { AppConfig } from '../config';
import { DICTIONARIES, type Locale } from '../i18n';
import { getSpendTotal, incrementRateCounter } from '../storage/store';
import { hashIp } from '../logging/auditLog';

export interface GuardResult {
  allowed: boolean;
  statusCode?: 400 | 429;
  error?: string;
  normalizedQuestion?: string;
  spendCapExceeded?: boolean;
}

export function normalizeInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function runInputGuard(
  rawQuestion: string,
  clientIp: string,
  cfg: AppConfig,
  locale: Locale = 'pt-BR'
): Promise<GuardResult> {
  const dict = DICTIONARIES[locale].backend;
  const normalized = normalizeInput(rawQuestion);
  if (!normalized) {
    return { allowed: false, statusCode: 400, error: dict.emptyQuestion };
  }
  if (normalized.length > 500) {
    return {
      allowed: false,
      statusCode: 400,
      error: dict.maxLengthError
    };
  }

  const now = new Date();
  const ipKey = hashIp(clientIp, cfg.logSalt);
  const minBucket = now.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
  const dayBucket = now.toISOString().slice(0, 10); // YYYY-MM-DD

  const minCount = await incrementRateCounter(cfg, `rl:min:${ipKey}:${minBucket}`, 120);
  if (minCount > cfg.rateLimitPerMin) {
    return {
      allowed: false,
      statusCode: 429,
      error: dict.rateLimitMin
    };
  }

  const dayCount = await incrementRateCounter(cfg, `rl:day:${ipKey}:${dayBucket}`, 86400);
  if (dayCount > cfg.rateLimitPerDay) {
    return {
      allowed: false,
      statusCode: 429,
      error: dict.rateLimitDay
    };
  }

  const spend = await getSpendTotal(cfg);
  const spendCapExceeded = spend >= cfg.llmSpendCapUsd;

  return {
    allowed: true,
    normalizedQuestion: normalized,
    spendCapExceeded
  };
}
