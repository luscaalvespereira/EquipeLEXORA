import type { AppConfig } from '../config';
import { DICTIONARIES, type Locale } from '../i18n';
import { type ContextoEntrada, type ItemRecuperado, type SaidaModelo, SaidaModeloSchema } from '../types';
import { buildSystemPrompt, buildUserPrompt } from './prompt';

export type LlmCallResult =
  | { ok: true; output: SaidaModelo; latencyMs: number; estimatedCostUsd: number }
  | { ok: false; reason: string; latencyMs: number };

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

async function invokeProvider(
  cfg: AppConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.requestTimeoutMs);

  try {
    if (cfg.llmProvider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.llmModel)}:generateContent?key=${encodeURIComponent(cfg.llmApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: cfg.llmMaxTokens,
            responseMimeType: 'application/json'
          }
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    }

    if (cfg.llmProvider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cfg.llmApiKey,
          'anthropic-version': '2023-06-01'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.llmModel,
          max_tokens: cfg.llmMaxTokens,
          temperature: 0,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }]
        })
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const json = (await res.json()) as { content?: Array<{ text?: string }> };
      return json.content?.[0]?.text ?? '';
    }

    const baseUrl =
      cfg.llmProvider === 'groq'
        ? 'https://api.groq.com/openai/v1'
        : cfg.llmProvider === 'openai-compatible' && cfg.llmBaseUrl
          ? cfg.llmBaseUrl.replace(/\/$/, '')
          : 'https://api.openai.com/v1';

    const modelName =
      cfg.llmProvider === 'groq' && (!cfg.llmModel || cfg.llmModel === 'gpt-4o-mini')
        ? 'llama-3.3-70b-versatile'
        : cfg.llmModel;

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.llmApiKey}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: modelName,
        temperature: 0,
        max_tokens: cfg.llmMaxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      })
    });
    if (!res.ok) throw new Error(`OpenAI-compatible HTTP ${res.status}`);
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timer);
  }
}

export async function callLlmStructured(
  cfg: AppConfig,
  pergunta: string,
  itens: ItemRecuperado[],
  contexto: ContextoEntrada,
  locale: Locale = 'pt-BR'
): Promise<LlmCallResult> {
  const start = Date.now();
  const dict = DICTIONARIES[locale].backend;
  if (!cfg.llmApiKey) {
    return {
      ok: false,
      reason: dict.noLlmKeyReason,
      latencyMs: Date.now() - start
    };
  }

  const systemPrompt = buildSystemPrompt(locale);
  const userPrompt = buildUserPrompt(pergunta, itens, contexto);

  try {
    const raw1 = await invokeProvider(cfg, systemPrompt, userPrompt);
    const parsed1 = SaidaModeloSchema.safeParse(JSON.parse(extractJsonObject(raw1)));
    if (parsed1.success) {
      return {
        ok: true,
        output: parsed1.data,
        latencyMs: Date.now() - start,
        estimatedCostUsd: 0.0008
      };
    }

    // Única tentativa de reparo
    const repairPrompt = `${userPrompt}\n\nSua saída anterior não validou no JSON SaidaModelo (${parsed1.error.issues[0]?.message ?? 'erro'}). Retorne APENAS o objeto JSON válido.`;
    const raw2 = await invokeProvider(cfg, systemPrompt, repairPrompt);
    const parsed2 = SaidaModeloSchema.safeParse(JSON.parse(extractJsonObject(raw2)));
    if (parsed2.success) {
      return {
        ok: true,
        output: parsed2.data,
        latencyMs: Date.now() - start,
        estimatedCostUsd: 0.0016
      };
    }

    return {
      ok: false,
      reason: dict.invalidJsonRepair,
      latencyMs: Date.now() - start
    };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : dict.unknownLlmError,
      latencyMs: Date.now() - start
    };
  }
}
