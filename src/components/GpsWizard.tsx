'use client';

import { AlertCircle, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import CitationCard from './CitationCard';
import VerdictBadge from './VerdictBadge';
import WhyPanel from './WhyPanel';

export default function GpsWizard({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].gpsPage;
  const kycOpts = DICTIONARIES[locale].chat.kycOptions;

  const [topic, setTopic] = useState('');
  const [days, setDays] = useState('');
  const [appDate, setAppDate] = useState('');
  const [kycDocs, setKycDocs] = useState<string[]>([]);
  const [judicialBlock, setJudicialBlock] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RespostaPipeline | null>(null);

  function buildQuestion(): string {
    if (topic === 'resgate') {
      if (locale === 'en') return days ? `Can I request a redemption after ${days} days?` : 'Can I request a redemption based on this date?';
      if (locale === 'es') return days ? `¿Puedo solicitar el rescate a los ${days} días?` : '¿Puedo solicitar el rescate según esta fecha?';
      return days ? `Posso solicitar resgate com ${days} dias desde a aplicação?` : 'Posso solicitar resgate considerando a data da aplicação?';
    }
    if (topic === 'kyc') {
      if (locale === 'en') return 'Which document is missing from my KYC registration?';
      if (locale === 'es') return '¿Qué documento falta en mi registro KYC?';
      return 'Que documento falta no meu cadastro KYC?';
    }
    if (topic === 'taxa') {
      if (locale === 'en') return 'What is the operational fee in dollars?';
      if (locale === 'es') return '¿Cuál es la tarifa operativa en dólares?';
      return 'Qual é a tarifa operacional vigente e em qual moeda?';
    }
    if (topic === 'menor') {
      if (locale === 'en') return 'Can a minor under 18 be a direct investor?';
      if (locale === 'es') return '¿Un menor de 18 años puede ser cotista titular directo?';
      return 'Meu filho menor de 18 anos pode ser cotista titular direto?';
    }
    if (locale === 'en') return 'How much income tax will I pay on capital gains?';
    if (locale === 'es') return '¿Cuánto pagaré de impuesto sobre la renta por las ganancias?';
    return 'Quanto vou pagar de imposto de renda sobre o ganho de capital?';
  }

  async function runCheck() {
    if (!topic) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pergunta: buildQuestion(),
          locale,
          contexto: {
            dias_desde_aplicacao: days ? Number(days) : null,
            data_aplicacao: appDate || null,
            documentos_enviados: topic === 'kyc' ? kycDocs : null,
            bloqueio_judicial: topic === 'resgate' ? judicialBlock : null
          }
        })
      });
      const json = (await res.json()) as RespostaPipeline & { error?: string };
      if (!res.ok) setError(json.error ?? 'Error');
      else setResult(json);
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  }

  function toggleDoc(id: string) {
    setKycDocs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div>
      <div className="notice">
        <AlertCircle size={20} />
        <div>
          <strong>{t.noticeTitle}</strong>
          <p>{t.noticeBody}</p>
        </div>
      </div>

      <div className="gps-grid">
        <div className="card">
          <label htmlFor="gps-topic" style={{ display: 'block', fontWeight: 700, marginBottom: '0.5rem' }}>
            {t.topicLabel}
          </label>
          <select
            id="gps-topic"
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setResult(null);
            }}
          >
            <option value="">{t.topicPlaceholder}</option>
            {t.topics.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.label}
              </option>
            ))}
          </select>

          {topic === 'resgate' && (
            <div style={{ marginTop: '1rem' }}>
              <label htmlFor="gps-days" style={{ display: 'block', fontWeight: 600, marginBottom: '0.3rem' }}>
                {t.daysLabel}
              </label>
              <input
                id="gps-days"
                type="number"
                min={0}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                placeholder={t.daysPlaceholder}
              />
              <label htmlFor="gps-date" style={{ display: 'block', fontWeight: 600, margin: '0.8rem 0 0.3rem' }}>
                {t.dateLabel}
              </label>
              <input
                id="gps-date"
                type="date"
                value={appDate}
                onChange={(e) => setAppDate(e.target.value)}
              />
              <label style={{ display: 'block', marginTop: '0.8rem', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={judicialBlock}
                  onChange={(e) => setJudicialBlock(e.target.checked)}
                />{' '}
                {t.judicialLabel}
              </label>
            </div>
          )}

          {topic === 'kyc' && (
            <div style={{ marginTop: '1rem' }}>
              <span style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
                {t.kycLabel}
              </span>
              {kycOpts.map((opt) => (
                <label key={opt.id} style={{ display: 'block', marginBottom: '0.3rem', fontSize: '0.92rem' }}>
                  <input
                    type="checkbox"
                    checked={kycDocs.includes(opt.id)}
                    onChange={() => toggleDoc(opt.id)}
                  />{' '}
                  {opt.label}
                </label>
              ))}
            </div>
          )}

          {topic && (
            <div style={{ marginTop: '1.1rem' }}>
              <button type="button" className="btn" disabled={loading} onClick={() => void runCheck()}>
                {loading ? t.loadingLabel : t.submitLabel}
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <div className="flow">
            <div className="flow-node">
              <span>01</span> {t.step1Title}
            </div>
            <div className="flow-join" />
            <div className={`flow-node ${topic ? '' : 'muted'}`}>
              <span>02</span> {t.step2Title}
            </div>
            <div className="flow-join" />
            <div className={`flow-node ${result ? '' : 'muted'}`}>
              <span>03</span> {t.step3Title}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {result && (
        <section className="card" aria-live="polite">
          <h3 style={{ marginTop: 0 }}>{t.resultTitle}</h3>
          <div style={{ marginBottom: '0.75rem' }}>
            <VerdictBadge veredito={result.veredito} degradada={result.degradada} locale={locale} />
          </div>
          <p>{result.resposta}</p>
          {result.citacoes.map((c) => (
            <CitationCard key={c.ref} citation={c} locale={locale} />
          ))}
          <WhyPanel painel={result.painelPorque} locale={locale} />
        </section>
      )}
    </div>
  );
}
