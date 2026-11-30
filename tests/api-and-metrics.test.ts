import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/ask/route';
import {
  computeMrrAtK,
  computeRecallAtK,
  nearestRankPercentile,
  wilsonInterval95
} from '@/lib/metrics';

describe('Métricas quantitativas (Wilson 95%, Recall@5, MRR@5, p95)', () => {
  it('calcula intervalo de Wilson, Recall@5, MRR@5 e percentis corretamente', () => {
    const w = wilsonInterval95(30, 30);
    expect(w).not.toBeNull();
    expect(w![0]).toBeGreaterThan(0.85);
    expect(w![1]).toBe(1);

    expect(computeRecallAtK(['a', 'b'], ['c', 'a', 'd', 'e', 'b'], 5)).toBe(1);
    expect(computeRecallAtK(['a', 'b'], ['a', 'c', 'd', 'e', 'f'], 5)).toBe(0.5);
    expect(computeMrrAtK(['b'], ['a', 'b', 'c'], 5)).toBe(0.5);
    expect(computeMrrAtK(['z'], ['a', 'b', 'c'], 5)).toBe(0);
    expect(nearestRankPercentile([10, 20, 30, 40, 100], 0.95)).toBe(100);
  });
});

describe('Segurança HTTP em POST /api/ask', () => {
  it('rejeita payload maior que 8 KB com HTTP 413', async () => {
    const bigPayload = JSON.stringify({ pergunta: 'a'.repeat(9000) });
    const req = new NextRequest('http://localhost:3000/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bigPayload
    });
    const res = await POST(req);
    expect(res.status).toBe(413);
  });

  it('exige x-lexora-eval-token (HTTP 403) para modos de ablação A e B', async () => {
    const req = new NextRequest('http://localhost:3000/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pergunta: 'Qual a tarifa vigente?', mode: 'A' })
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it('responde HTTP 200 normalmente no modo padrão C sem necessidade de login', async () => {
    const req = new NextRequest('http://localhost:3000/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.99' },
      body: JSON.stringify({
        pergunta: 'Posso solicitar resgate com 20 dias?',
        locale: 'pt-BR'
      })
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { veredito: string; citacoes: Array<{ ref: string }> };
    expect(json.veredito).toBe('nao_atende');
    expect(json.citacoes[0]?.ref).toBe('regulamento@2.0#7.2');
  });
});
