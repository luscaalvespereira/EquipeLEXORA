'use client';

import { useState } from 'react';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import CitationCard from './CitationCard';
import VerdictBadge from './VerdictBadge';
import WhyPanel from './WhyPanel';

export default function ChatInterface({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].chat;
  const [pergunta, setPergunta] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [dataAplicacao, setDataAplicacao] = useState('');
  const [kycDocs, setKycDocs] = useState<string[]>([]);
  const [bloqueioJudicial, setBloqueioJudicial] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resposta, setResposta] = useState<RespostaPipeline | null>(null);

  async function submitQuestion(textToSend?: string, overrideDocs?: string[]) {
    const q = (textToSend ?? pergunta).trim();
    if (!q) {
      setErro(t.emptyError);
      return;
    }

    setLoading(true);
    setErro(null);

    const docsToSend = overrideDocs ?? (kycDocs.length > 0 ? kycDocs : undefined);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pergunta: q,
          locale,
          contexto: {
            data_aplicacao: dataAplicacao || null,
            documentos_enviados: docsToSend ?? null,
            bloqueio_judicial: bloqueioJudicial || null
          }
        })
      });

      const data = (await res.json()) as RespostaPipeline & { error?: string };
      if (!res.ok) {
        setErro(data.error ?? t.fallbackApiError);
      } else {
        setResposta(data);
      }
    } catch {
      setErro(t.networkError);
    } finally {
      setLoading(false);
    }
  }

  function toggleDoc(id: string) {
    setKycDocs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div>
      <div className="card">
        <p style={{ marginTop: 0, fontWeight: 600 }}>{t.examplesTitle}</p>
        <div className="examples-grid">
          {t.examples.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className="btn-secondary"
              onClick={() => {
                setPergunta(ex.pergunta);
                if (ex.kycDocs) {
                  setKycDocs(ex.kycDocs);
                  setShowContext(true);
                } else {
                  setKycDocs([]);
                }
                void submitQuestion(ex.pergunta, ex.kycDocs);
              }}
            >
              {ex.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion();
          }}
        >
          <label htmlFor="pergunta-input" style={{ display: 'block', fontWeight: 600, marginBottom: '0.4rem' }}>
            {t.inputLabel}
          </label>
          <textarea
            id="pergunta-input"
            rows={3}
            maxLength={500}
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder={t.placeholder}
          />

          <div className="meta-row">
            <span>
              {pergunta.length} / 500 {t.charCountSuffix}
            </span>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowContext((s) => !s)}
            >
              {showContext ? t.hideContext : t.showContext}
            </button>
          </div>

          {showContext && (
            <div className="context-box">
              <div className="grid-2">
                <div>
                  <label htmlFor="data-aplicacao" style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                    {t.applicationDateLabel}
                  </label>
                  <input
                    id="data-aplicacao"
                    type="date"
                    value={dataAplicacao}
                    onChange={(e) => setDataAplicacao(e.target.value)}
                  />
                </div>
                <div>
                  <span style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                    {t.kycDocsLabel}
                  </span>
                  {t.kycOptions.map((opt) => (
                    <label key={opt.id} style={{ display: 'block', fontSize: '0.9rem' }}>
                      <input
                        type="checkbox"
                        checked={kycDocs.includes(opt.id)}
                        onChange={() => toggleDoc(opt.id)}
                      />{' '}
                      {opt.label}
                    </label>
                  ))}
                  <label style={{ display: 'block', fontSize: '0.9rem', marginTop: '0.35rem' }}>
                    <input
                      type="checkbox"
                      checked={bloqueioJudicial}
                      onChange={(e) => setBloqueioJudicial(e.target.checked)}
                    />{' '}
                    {t.judicialBlockLabel}
                  </label>
                </div>
              </div>
            </div>
          )}

          <div style={{ marginTop: '0.9rem' }}>
            <button type="submit" className="btn" disabled={loading}>
              {loading ? t.submitLoading : t.submitIdle}
            </button>
          </div>
        </form>
      </div>

      {erro && (
        <div className="error-box" role="alert">
          {erro}
        </div>
      )}

      {resposta && (
        <section className="card" aria-live="polite">
          <div style={{ marginBottom: '0.75rem' }}>
            <VerdictBadge veredito={resposta.veredito} degradada={resposta.degradada} locale={locale} />
          </div>

          <p style={{ fontSize: '1.05rem', marginTop: 0, whiteSpace: 'pre-line' }}>{resposta.resposta}</p>

          {resposta.degradada && (
            <p style={{ fontSize: '0.85rem', color: '#78350f' }}>
              <strong>{t.degradedNoticeLabel}</strong> {resposta.motivoDegradacao}
            </p>
          )}

          {resposta.encaminharHumano && resposta.protocoloEncaminhamento && (
            <p style={{ fontSize: '0.9rem' }}>
              {t.protocolNoticePrefix} <a href="/fila">{t.queueLinkLabel}</a>:{' '}
              <code>{resposta.protocoloEncaminhamento}</code>.
            </p>
          )}

          {resposta.citacoes.length > 0 && (
            <div>
              <h3 style={{ marginBottom: '0.3rem', fontSize: '1rem' }}>{t.sourcesTitle}</h3>
              {resposta.citacoes.map((c) => (
                <CitationCard key={c.ref} citation={c} locale={locale} />
              ))}
            </div>
          )}

          <WhyPanel painel={resposta.painelPorque} locale={locale} />
        </section>
      )}
    </div>
  );
}
