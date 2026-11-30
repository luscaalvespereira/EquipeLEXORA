import { beforeEach, describe, expect, it } from 'vitest';
import { clearRulesCache, evaluateRule } from '@/lib/rules/engine';

describe('Motor de regras determinístico (R1–R6)', () => {
  beforeEach(() => {
    clearRulesCache();
  });

  it('R1-resgate nega com 29 dias e aprova exatamente no 30º dia e 31º dia', () => {
    const r29 = evaluateRule('R1-resgate', { dias_desde_aplicacao: 29 });
    expect(r29.veredito).toBe('nao_atende');
    expect(r29.calculos.dias_faltantes).toBe(1);

    const r30 = evaluateRule('R1-resgate', { dias_desde_aplicacao: 30 });
    expect(r30.veredito).toBe('atende');
    expect(r30.calculos.dias_faltantes).toBe(0);

    const r31 = evaluateRule('R1-resgate', { dias_desde_aplicacao: 31 });
    expect(r31.veredito).toBe('atende');
  });

  it('R1-resgate calcula corretamente por data_aplicacao + data_referencia', () => {
    const res = evaluateRule('R1-resgate', {
      data_aplicacao: '2026-10-01',
      data_referencia: '2026-10-31'
    });
    expect(res.veredito).toBe('atende');
    expect(res.calculos.dias).toBe(30);
  });

  it('R1-resgate retorna faltam_dados quando ausente, negativo, futuro ou conflitante', () => {
    expect(evaluateRule('R1-resgate', {}).veredito).toBe('faltam_dados');
    expect(evaluateRule('R1-resgate', { dias_desde_aplicacao: -3 }).veredito).toBe('faltam_dados');
    expect(
      evaluateRule('R1-resgate', {
        data_aplicacao: '2026-12-10',
        data_referencia: '2026-11-30'
      }).veredito
    ).toBe('faltam_dados');
    expect(
      evaluateRule('R1-resgate', {
        dias_desde_aplicacao: 10,
        data_aplicacao: '2026-10-01',
        data_referencia: '2026-10-31'
      }).veredito
    ).toBe('faltam_dados');
  });

  it('R1-resgate-v1 aplica o prazo histórico de 60 dias', () => {
    const r45 = evaluateRule('R1-resgate-v1', { dias_desde_aplicacao: 45 });
    expect(r45.veredito).toBe('nao_atende');
    expect(r45.calculos.dias_faltantes).toBe(15);

    const r60 = evaluateRule('R1-resgate-v1', { dias_desde_aplicacao: 60 });
    expect(r60.veredito).toBe('atende');
  });

  it('R3-kyc detecta documentos faltantes, cadastro completo e lista vazia', () => {
    const semDocs = evaluateRule('R3-kyc', {});
    expect(semDocs.veredito).toBe('faltam_dados');

    const parcial = evaluateRule('R3-kyc', {
      documentos_enviados: ['ficha_cadastral', 'comprovante_endereco']
    });
    expect(parcial.veredito).toBe('nao_atende');
    expect(parcial.calculos.documentos_faltantes).toEqual(['declaracao_origem_recursos']);

    const completo = evaluateRule('R3-kyc', {
      documentos_enviados: [
        'ficha_cadastral',
        'comprovante_endereco',
        'declaracao_origem_recursos',
        'passaporte_extra'
      ]
    });
    expect(completo.veredito).toBe('atende');
  });

  it('R6-excecao bloqueia resgate mesmo após 30 dias se houver bloqueio judicial ou pendência KYC', () => {
    const bloqueado = evaluateRule('R6-excecao', {
      dias_desde_aplicacao: 45,
      bloqueio_judicial: true
    });
    expect(bloqueado.veredito).toBe('nao_atende');

    const liberado = evaluateRule('R6-excecao', {
      dias_desde_aplicacao: 45,
      bloqueio_judicial: false,
      pendencia_kyc: false
    });
    expect(liberado.veredito).toBe('atende');
  });
});
