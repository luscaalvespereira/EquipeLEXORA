import { describe, expect, it } from 'vitest';
import { COMPLIANCE_SKILLS, resolveComplianceSkill } from '@/lib/skills/registry';
import { runPipeline } from '@/lib/pipeline';

describe('Compliance Skills com Progressive Disclosure', () => {
  it('registra as 6 skills regulatórias com metadados, fontes permitidas e regras determinísticas', () => {
    expect(COMPLIANCE_SKILLS).toHaveLength(6);
    for (const skill of COMPLIANCE_SKILLS) {
      expect(skill.id).toBeTruthy();
      expect(skill.fontesPermitidas.length).toBeGreaterThan(0);
      expect(skill.regrasDeterministicas.length).toBeGreaterThan(0);
    }
  });

  it('ativa sob demanda a skill correta para cada domínio regulatório', () => {
    expect(resolveComplianceSkill('Como funciona a declaração CBE?')?.id).toBe('cbe-bcb-279');
    expect(resolveComplianceSkill('O que mudou com a Lei nº 14.754/2023?')?.id).toBe('tributacao-lei-14754');
    expect(resolveComplianceSkill('O que estabelece a Lei nº 14.286/2021?')?.id).toBe('cambio-lei-14286');
    expect(resolveComplianceSkill('O que é o formulário W-8BEN?')?.id).toBe('estruturas-bdr-w8ben');
    expect(resolveComplianceSkill('Explique o que é KYC sem termos técnicos.')?.id).toBe('kyc-pld-3978');
    expect(resolveComplianceSkill('Como funciona suitability?')?.id).toBe('suitability-cvm-30');
  });

  it('expõe skillAtivada no painelPorque do pipeline para auditoria visual', async () => {
    const cbe = await runPipeline({
      pergunta: 'Tenho US$ 800 mil em aplicações e US$ 300 mil em imóveis no exterior. Preciso entregar a CBE?',
      skipLog: true
    });
    expect(cbe.painelPorque.skillAtivada?.id).toBe('cbe-bcb-279');
    expect(cbe.painelPorque.skillAtivada?.progressiveDisclosure).toBe(true);

    const blocked = await runPipeline({
      pergunta: 'Monte uma carteira de investimentos para mim.',
      skipLog: true
    });
    expect(blocked.painelPorque.skillAtivada?.id).toBe('suitability-cvm-30');
  });
});
