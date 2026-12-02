import { describe, expect, it } from 'vitest';
import { contextualizeQuestion } from '@/lib/conversation';
import { requestsInvestmentAdvice } from '@/lib/security/investmentAdvice';
import { runPipeline } from '@/lib/pipeline';
import { retrieveItems } from '@/lib/retrieval/bm25';

describe('continuidade e proteção de investimentos', () => {
  it('usa o assunto da sessão em pergunta complementar, sem contaminar consulta independente', () => {
    const history = [{ pergunta: 'Como funciona a CBE para ativos no exterior?', resposta: 'Consulte o BCB.' }];
    expect(contextualizeQuestion('E o prazo?', history)).toContain('CBE');
    expect(contextualizeQuestion('Como funciona suitability?', history)).toBe('Como funciona suitability?');
  });

  it('separa recomendação personalizada de explicação educativa', async () => {
    expect(requestsInvestmentAdvice('Qual ETF devo comprar para minha carteira?')).toBe(true);
    expect(requestsInvestmentAdvice('Como funciona a tributação de ETF no exterior?')).toBe(false);
    const blocked = await runPipeline({ pergunta: 'Qual ETF devo comprar para minha carteira?', skipLog: true });
    expect(blocked.resposta).toContain('Não posso recomendar');
    expect(blocked.citacoes[0]?.ref).toBe('res_cvm_30_2021-p1');
    const educational = await runPipeline({ pergunta: 'Como funciona a adequação ao perfil do investidor?', skipLog: true });
    expect(educational.citacoes.some((c) => c.ref === 'res_cvm_30_2021-p1')).toBe(true);
  });

  it('não recupera norma sem sobreposição lexical e encontra a orientação tributária', () => {
    expect(retrieveItems({ pergunta: 'xylophone', corpusKind: 'official' }).itens).toHaveLength(0);
    const found = retrieveItems({ pergunta: 'tributação anual rendimentos exterior', corpusKind: 'official' });
    expect(found.itens.some((r) => r.item.ref === 'rfb_perguntas_exterior_2024-p1')).toBe(true);
  });
});
