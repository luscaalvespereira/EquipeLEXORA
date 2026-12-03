import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as getQueue } from '@/app/api/queue/route';
import { runPipeline } from '@/lib/pipeline';
import { retrieveItems } from '@/lib/retrieval/bm25';

describe('fontes reais separadas da demonstração', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it('recupera somente fontes oficiais para CBE e apresenta URL verificável', async () => {
    const found = retrieveItems({ pergunta: 'declaração CBE capitais brasileiros exterior', corpusKind: 'official' });
    expect(found.itens.length).toBeGreaterThan(0);
    expect(found.itens.every((r) => r.item.kind === 'official')).toBe(true);
    expect(found.itens.some((r) => r.item.textType === 'original')).toBe(true);
    const result = await runPipeline({ pergunta: 'Quando devo entregar a declaração CBE?', skipLog: true });
    expect(result.citacoes.some((c) => c.ref === 'bcb_cbe-p1')).toBe(true);
    expect(result.citacoes.every((c) => c.kind === 'official' && c.sourceUrl?.startsWith('https://'))).toBe(true);
    expect(result.citacoes[0]?.textType).toBe('original');
    expect(result.resposta).toContain('residente fiscal');
  });

  it('preserva o corpus fictício nas perguntas da demonstração', async () => {
    const result = await runPipeline({ pergunta: 'Posso solicitar resgate com 20 dias?', skipLog: true });
    expect(result.citacoes[0]?.kind).toBe('fictional');
    expect(result.veredito).toBe('nao_atende');
  });

  it('não expõe a fila sem token administrativo', async () => {
    const response = await getQueue(new NextRequest('http://localhost/api/queue'));
    expect(response.status).toBe(403);
  });

  it('aplica limite anual da CBE apenas com data-base e perfil explícitos', async () => {
    const result = await runPipeline({ pergunta: 'Preciso declarar CBE?',
      contexto: { residente_fiscal_br: true, ativos_exterior_usd: 1_000_000,
        data_referencia: '2026-12-31' }, skipLog: true });
    expect(result.painelPorque.regraAplicada?.regraId).toBe('R7-cbe-anual');
    expect(result.veredito).toBe('atende');
    expect(result.citacoes.some((c) => c.ref === 'bcb_cbe-p1')).toBe(true);
    const withoutDate = await runPipeline({ pergunta: 'Preciso declarar CBE?', skipLog: true });
    expect(withoutDate.painelPorque.regraAplicada).toBeNull();
  });

  it('orienta o percurso exterior com pilares distintos e se abstém sem base específica', async () => {
    const guided = await runPipeline({ pergunta: 'Quero investir legalmente nos Estados Unidos. Quais etapas e obrigações se aplicam?', skipLog: true });
    expect(guided.citacoes.some((c) => c.ref === 'lei_14286_2021-p1')).toBe(true);
    expect(guided.citacoes.some((c) => c.ref === 'lei_14754_2023-p1')).toBe(true);
    const unsupported = await runPipeline({ pergunta: 'Qual alíquota de IOF na remessa internacional?', skipLog: true });
    expect(unsupported.citacoes).toHaveLength(0);
    expect(unsupported.resposta).toContain('Não encontrei base oficial suficiente');
  });

  it('verifica a saída do LLM contra dispositivos oficiais recuperados', async () => {
    vi.stubEnv('LLM_API_KEY', 'test-key');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: {
      content: JSON.stringify({ intencao: 'consulta', parametros: {},
        citacoes: [{ ref: 'lei_14286_2021-p1' }],
        resposta: 'A operação de câmbio deve passar por instituição autorizada pelo Banco Central [lei_14286_2021-p1].',
        encaminharHumano: false, motivo: null }) } }] }), { status: 200 })));
    const result = await runPipeline({ pergunta: 'Posso fazer remessa ao exterior por instituição de câmbio?', skipLog: true });
    expect(result.painelPorque.verificacao?.aprovado).toBe(true);
    expect(result.resposta).toContain('instituição autorizada');
    expect(result.citacoes.every((c) => c.kind === 'official')).toBe(true);
  });
});
