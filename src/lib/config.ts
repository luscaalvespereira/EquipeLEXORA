import type { PipelineMode } from './types';

export type LlmProvider = 'openai' | 'groq' | 'gemini' | 'anthropic' | 'openai-compatible';

export interface AppConfig {
  productName: string;
  llmProvider: LlmProvider;
  llmApiKey: string;
  llmModel: string;
  llmBaseUrl: string;
  llmMaxTokens: number;
  llmSpendCapUsd: number;
  requestTimeoutMs: number;
  pipeline: PipelineMode;
  retrievalTopK: number;
  retrievalMinScore: number;
  rateLimitPerMin: number;
  rateLimitPerDay: number;
  kvUrl: string;
  kvToken: string;
  logSalt: string;
}

function parseNum(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getConfig(overridePipeline?: PipelineMode): AppConfig {
  const rawProvider = (process.env.LLM_PROVIDER ?? 'openai').toLowerCase();
  const llmProvider: LlmProvider =
    rawProvider === 'groq' ||
    rawProvider === 'gemini' ||
    rawProvider === 'anthropic' ||
    rawProvider === 'openai-compatible'
      ? rawProvider
      : 'openai';

  const rawPipeline = (overridePipeline ?? process.env.PIPELINE ?? 'C').toUpperCase();
  const pipeline: PipelineMode = rawPipeline === 'A' || rawPipeline === 'B' ? rawPipeline : 'C';

  return {
    productName: process.env.NEXT_PUBLIC_PRODUCT_NAME?.trim() || 'Lexora Compliance',
    llmProvider,
    llmApiKey: process.env.LLM_API_KEY?.trim() || '',
    llmModel: process.env.LLM_MODEL?.trim() || 'gpt-4o-mini',
    llmBaseUrl: process.env.LLM_BASE_URL?.trim() || '',
    llmMaxTokens: parseNum(process.env.LLM_MAX_TOKENS, 600),
    llmSpendCapUsd: parseNum(process.env.LLM_SPEND_CAP_USD, 20),
    requestTimeoutMs: parseNum(process.env.REQUEST_TIMEOUT_MS, 8000),
    pipeline,
    retrievalTopK: parseNum(process.env.RETRIEVAL_TOP_K, 6),
    retrievalMinScore: parseNum(process.env.RETRIEVAL_MIN_SCORE, 0.35),
    rateLimitPerMin: parseNum(process.env.RATE_LIMIT_PER_MIN, 20),
    rateLimitPerDay: parseNum(process.env.RATE_LIMIT_PER_DAY, 200),
    kvUrl: process.env.KV_REST_API_URL?.trim() || '',
    kvToken: process.env.KV_REST_API_TOKEN?.trim() || '',
    logSalt: process.env.LOG_SALT?.trim() || 'lexora-dev-salt'
  };
}
