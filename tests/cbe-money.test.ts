import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runPipeline } from '@/lib/pipeline';

beforeEach(() => vi.stubEnv('LLM_API_KEY', ''));
afterEach(() => vi.unstubAllEnvs());

describe('valores em USD na CBE', () => {
  it.each([
    ['US$ 1.2 milhão', 'US$ 1.200.000'],
    ['US$ 1,2 milhão', 'US$ 1.200.000'],
    ['US$ 1.200.000', 'US$ 1.200.000'],
    ['US$ 1,200,000', 'US$ 1.200.000'],
    ['US$ 500.000', 'US$ 500.000']
  ])('interpreta %s como %s', async (input, expected) => {
    const result = await runPipeline({ pergunta: `Tenho ${input} no exterior. Preciso entregar a CBE?`, skipLog: true });
    expect(result.resposta).toContain(expected);
    expect(result.veredito).toBe('informativo');
  });

  it('soma valores com unidade mil', async () => {
    const result = await runPipeline({
      pergunta: 'Tenho US$ 800 mil em aplicações e US$ 300 mil em imóveis no exterior. Preciso entregar a CBE?',
      skipLog: true
    });
    expect(result.resposta).toContain('US$ 800.000 + US$ 300.000 = US$ 1.100.000');
  });

  it.each(['US$ 1.200 mil', 'US$ 1,200.000'])('pede esclarecimento para %s', async (input) => {
    const result = await runPipeline({ pergunta: `Tenho ${input} no exterior. Preciso entregar a CBE?`, skipLog: true });
    expect(result.veredito).toBe('faltam_dados');
    expect(result.resposta).toContain('Esclareça o montante');
    expect(result.resposta).toContain('Não concluí o enquadramento');
  });
});
