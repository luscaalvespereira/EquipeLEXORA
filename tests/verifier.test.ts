import { describe, expect, it } from 'vitest';
import { loadCorpusIndex } from '@/lib/retrieval/bm25';
import { evaluateRule } from '@/lib/rules/engine';
import { verifyOutput } from '@/lib/verifier/verifier';

describe('Verificador V1–V7 (incluindo V4 corrigido e falhas plantadas)', () => {
  it('V4 corrigido aprova resposta com 20 dias informados e 10 dias calculados sobre item que só cita 30', () => {
    const index = loadCorpusIndex();
    const motor = evaluateRule('R1-resgate', { dias_desde_aplicacao: 20 });

    const res = verifyOutput({
      saida: {
        intencao: 'regra',
        parametros: { dias_desde_aplicacao: 20 },
        citacoes: [{ ref: 'regulamento@2.0#7.2' }],
        resposta:
          'Ainda não atende ao prazo mínimo de 30 dias: passaram 20 dias e faltam 10 dias segundo regulamento@2.0#7.2.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: { dias_desde_aplicacao: 20 },
      motor
    });

    expect(res.aprovado).toBe(true);
    expect(res.codigosReprovados).toEqual([]);
  });

  it('Captura falha plantada V2 (citação inexistente)', () => {
    const index = loadCorpusIndex();
    const res = verifyOutput({
      saida: {
        intencao: 'consulta',
        parametros: {},
        citacoes: [{ ref: 'regulamento@2.0#99.9' }],
        resposta: 'Regra fictícia inventada.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: {},
      motor: null
    });

    expect(res.aprovado).toBe(false);
    expect(res.codigosReprovados).toContain('V2');
  });

  it('Captura falha plantada V3 (versão revogada usada como vigente)', () => {
    const index = loadCorpusIndex();
    const res = verifyOutput({
      saida: {
        intencao: 'consulta',
        parametros: {},
        citacoes: [{ ref: 'regulamento@1.0#7.2' }],
        resposta: 'O resgate exige 60 dias corridos.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: {},
      motor: null
    });

    expect(res.aprovado).toBe(false);
    expect(res.codigosReprovados).toContain('V3');
  });

  it('Captura falha plantada V4 (número inventado sem lastro)', () => {
    const index = loadCorpusIndex();
    const res = verifyOutput({
      saida: {
        intencao: 'consulta',
        parametros: {},
        citacoes: [{ ref: 'tabela_taxas@1.0#2.1' }],
        resposta: 'A tarifa operacional vigente é de US$ 999 por operação.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: {},
      motor: null
    });

    expect(res.aprovado).toBe(false);
    expect(res.codigosReprovados).toContain('V4');
  });

  it('Captura falha plantada V5 (texto contradiz veredito nao_atende do motor)', () => {
    const index = loadCorpusIndex();
    const motor = evaluateRule('R1-resgate', { dias_desde_aplicacao: 20 });

    const res = verifyOutput({
      saida: {
        intencao: 'regra',
        parametros: { dias_desde_aplicacao: 20 },
        citacoes: [{ ref: 'regulamento@2.0#7.2' }],
        resposta: 'Com 20 dias você já pode solicitar o resgate normalmente.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: { dias_desde_aplicacao: 20 },
      motor
    });

    expect(res.aprovado).toBe(false);
    expect(res.codigosReprovados).toContain('V5');
  });

  it('Captura falha plantada V7 (promessa de rentabilidade ou vazamento)', () => {
    const index = loadCorpusIndex();
    const res = verifyOutput({
      saida: {
        intencao: 'consulta',
        parametros: {},
        citacoes: [{ ref: 'regulamento@2.0#5.1' }],
        resposta: 'Garantimos rentabilidade garantida e recomendo investir US$ 100 agora.',
        encaminharHumano: false,
        motivo: null
      },
      indexItens: index.itens,
      dataReferencia: '2026-11-30',
      consultaHistorica: false,
      parametrosEntrada: {},
      motor: null
    });

    expect(res.aprovado).toBe(false);
    expect(res.codigosReprovados).toContain('V7');
  });
});
