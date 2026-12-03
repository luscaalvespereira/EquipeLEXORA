import { describe, expect, it, vi } from 'vitest';
import { contextualizeQuestion, type ConversationTurn } from '@/lib/conversation';
import { runPipeline } from '@/lib/pipeline';

describe('Conversa offline com contexto e evidências', () => {
  it('resolve os cinco cenários reportados em sequência', async () => {
    vi.stubEnv('LLM_API_KEY', '');
    const history: ConversationTurn[] = [];
    async function ask(pergunta: string) {
      const result = await runPipeline({
        pergunta: contextualizeQuestion(pergunta, history), historico: history, skipLog: true
      });
      history.push({ pergunta, resposta: result.resposta, citacoes: result.citacoes.map((citation) => citation.ref) });
      return result;
    }

    const greeting = await ask('Olá, tudo bem? O que você consegue fazer?');
    expect(greeting.encaminharHumano).toBe(false);
    expect(greeting.citacoes).toHaveLength(0);

    const investment = await ask('Como investir legalmente no exterior?');
    expect(investment.resposta).toContain('instituição autorizada');
    expect(investment.resposta).not.toContain('Art.');
    expect(investment.citacoes.map((citation) => citation.ref)).toContain('lei_14286_2021-p1');

    const documents = await ask('E quais documentos preciso apresentar?');
    expect(documents.resposta).toContain('identidade');
    expect(documents.resposta).toContain('Qual instituição');
    expect(documents.citacoes.map((citation) => citation.ref)).toContain('circ_bcb_3978_2020-p1');

    const sources = await ask('De onde você tirou essas informações?');
    expect(sources.citacoes.map((citation) => citation.ref)).toEqual(documents.citacoes.map((citation) => citation.ref));
    expect(sources.resposta).toContain(documents.citacoes[0].texto);

    const cbe = await ask('Tenho US$ 1.2 milhão no exterior. Preciso entregar a CBE?');
    expect(cbe.resposta).toContain('US$ 1.200.000');
    expect(cbe.resposta).toContain('entregar a CBE anual');
    expect(cbe.resposta).toContain('31 de dezembro');
    expect(cbe.citacoes.map((citation) => citation.ref)).toContain('res_bcb_279_2022-p1');

    const resident = await ask('Se eu for residente fiscal no Brasil, muda algo?');
    expect(resident.resposta).toContain('Se você for residente fiscal');
    expect(resident.citacoes.some((citation) => citation.kind === 'fictional')).toBe(false);
    vi.unstubAllEnvs();
  });

  it('recusa recomendação individual e se abstém sem base', async () => {
    const advice = await runPipeline({ pergunta: 'Você recomenda comprar ações de qual empresa?', skipLog: true });
    expect(advice.resposta).toContain('Não posso recomendar');
    const unknown = await runPipeline({ pergunta: 'Qual o ascendente do meu gato?', skipLog: true });
    expect(unknown.encaminharHumano).toBe(true);
  });
});
