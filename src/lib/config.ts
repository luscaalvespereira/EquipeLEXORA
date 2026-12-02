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

function inferProviderFromKey(apiKey: string): LlmProvider {
  if (/^(AQ\.|AIza)/.test(apiKey)) return 'gemini';
  if (apiKey.startsWith('gsk_')) return 'groq';
  if (apiKey.startsWith('sk-ant-')) return 'anthropic';
  return 'openai';
}

function defaultModelForProvider(provider: LlmProvider): string {
  if (provider === 'gemini') return 'gemini-3.5-flash-lite';
  if (provider === 'groq') return 'llama-3.3-70b-versatile';
  if (provider === 'anthropic') return 'claude-3-5-haiku-latest';
  return 'gpt-4o-mini';
}

export function getConfig(overridePipeline?: PipelineMode): AppConfig {
  const llmApiKey = process.env.LLM_API_KEY?.trim() || '';
  const rawProvider = process.env.LLM_PROVIDER?.trim().toLowerCase();
  const llmProvider: LlmProvider =
    rawProvider === 'groq' ||
    rawProvider === 'gemini' ||
    rawProvider === 'anthropic' ||
    rawProvider === 'openai-compatible' ||
    rawProvider === 'openai'
      ? rawProvider
      : inferProviderFromKey(llmApiKey);

  const rawPipeline = (overridePipeline ?? process.env.PIPELINE ?? 'C').toUpperCase();
  const pipeline: PipelineMode = rawPipeline === 'A' || rawPipeline === 'B' ? rawPipeline : 'C';

  return {
    productName: process.env.NEXT_PUBLIC_PRODUCT_NAME?.trim() || 'Lexora Compliance',
    llmProvider,
    llmApiKey,
    llmModel: process.env.LLM_MODEL?.trim() || defaultModelForProvider(llmProvider),
    llmBaseUrl: process.env.LLM_BASE_URL?.trim() || '',
    llmMaxTokens: parseNum(process.env.LLM_MAX_TOKENS, 1024),
    llmSpendCapUsd: parseNum(process.env.LLM_SPEND_CAP_USD, 5),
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
