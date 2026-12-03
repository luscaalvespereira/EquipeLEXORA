'use client';

import { DICTIONARIES, type Locale } from '@/lib/i18n';
import { LEXORA_FEATURES } from '@/lib/features';
import type { RespostaPipeline } from '@/lib/types';

export default function WhyPanel({
  painel,
  locale,
  mechanism,
  model,
  abstentionReason
}: {
  painel: RespostaPipeline['painelPorque'];
  locale: Locale;
  mechanism?: string;
  model?: string;
  abstentionReason?: string;
}) {
  const t = DICTIONARIES[locale].why;

  return (
    <details className="why-panel">
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
        {t.summaryPrefix} (Pipeline {painel.pipeline} · {painel.latenciaMs} ms)
      </summary>
      <div style={{ marginTop: '0.6rem' }}>
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{locale === 'pt-BR' ? 'Motor utilizado:' : locale === 'en' ? 'Engine used:' : 'Motor utilizado:'}</strong>{' '}
          {mechanism ?? 'Motor determinístico'}{model ? ` · ${model}` : ''}
        </p>
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{t.intentLabel}</strong> <code>{painel.intencaoDetectada}</code> ·{' '}
          <strong>{t.manipulationLabel}</strong> {painel.sinaisManipulacao ? t.yes : t.no}
        </p>
        {LEXORA_FEATURES.complianceSkills && painel.skillAtivada && (
          <p style={{ margin: '0.2rem 0' }}>
            <strong>
              {locale === 'en'
                ? 'Activated Compliance Skill (Progressive Disclosure):'
                : locale === 'es'
                  ? 'Skill de Compliance activada (Progressive Disclosure):'
                  : 'Skill de Compliance (Carregamento Progressivo):'}
            </strong>{' '}
            <code>{painel.skillAtivada.id}</code> — {painel.skillAtivada.nome}{' '}
            ({painel.skillAtivada.regrasDeterministicas.join(', ')})
          </p>
        )}
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{t.paramsLabel}</strong>{' '}
          <code>{JSON.stringify(painel.parametrosExtraidos)}</code>
        </p>
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{t.ruleLabel}</strong>{' '}
          {painel.regraAplicada
            ? `${painel.regraAplicada.regraId} → ${painel.regraAplicada.veredito} (${painel.regraAplicada.fonteRef}) | ${t.calculationsLabel} ${JSON.stringify(painel.regraAplicada.calculos)}`
            : t.noRule}
        </p>
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{t.retrievedLabel}</strong>{' '}
          {painel.itensRecuperados.length === 0
            ? t.noRetrieved
            : painel.itensRecuperados
                .map(
                  (it) =>
                    `${it.ref} (score=${it.score}, ${it.status}${it.viaRemissao ? `, ${t.crossRefTag}` : ''})`
                )
                .join(' | ')}
        </p>
        <p style={{ margin: '0.2rem 0' }}>
          <strong>{t.verificationLabel}</strong>{' '}
          {painel.verificacao
            ? painel.verificacao.aprovado
              ? `V1–V7: ${Object.entries(painel.verificacao.detalhes).map(([code, passed]) => `${code} ${passed ? 'OK' : 'falhou'}`).join(', ')}`
              : `${t.failedPrefix} ${painel.verificacao.codigosReprovados.join(', ')}`
            : t.notExecuted}
        </p>
        {abstentionReason && <p style={{ margin: '0.2rem 0' }}><strong>
          {locale === 'pt-BR' ? 'Motivo da abstenção:' : locale === 'en' ? 'Abstention reason:' : 'Motivo de abstención:'}
        </strong> {abstentionReason}</p>}
      </div>
    </details>
  );
}
