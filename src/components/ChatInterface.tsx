'use client';

import { useEffect, useState } from 'react';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import CitationCard from './CitationCard';
import VerdictBadge from './VerdictBadge';
import WhyPanel from './WhyPanel';

export default function ChatInterface({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].chat;
  const conversationLabels = {
    'pt-BR': { count: 'mensagens nesta sessão', fresh: 'Nova conversa', you: 'Você' },
    en: { count: 'messages in this session', fresh: 'New conversation', you: 'You' },
    es: { count: 'mensajes en esta sesión', fresh: 'Nueva conversación', you: 'Tú' }
  }[locale];
  const [pergunta, setPergunta] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [dataAplicacao, setDataAplicacao] = useState('');
  const [kycDocs, setKycDocs] = useState<string[]>([]);
  const [bloqueioJudicial, setBloqueioJudicial] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [turns, setTurns] = useState<Array<{ pergunta: string; resultado: RespostaPipeline }>>([]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`lexora-chat-${locale}`);
      if (saved) setTurns(JSON.parse(saved) as typeof turns);
    } catch { /* sessão sem armazenamento disponível */ }
  }, [locale]);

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
          historico: turns.slice(-3).map((turn) => ({ pergunta: turn.pergunta, resposta: turn.resultado.resposta.slice(0, 1200) })),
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
        setPergunta('');
        setTurns((previous) => {
          const next = [...previous, { pergunta: q, resultado: data }].slice(-20);
          try { sessionStorage.setItem(`lexora-chat-${locale}`, JSON.stringify(next)); } catch { /* opcional */ }
          return next;
        });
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

      {turns.length > 0 && (
        <div className="meta-row">
          <span>{turns.length} {conversationLabels.count}</span>
          <button type="button" className="btn-secondary" onClick={() => {
            setTurns([]);
            sessionStorage.removeItem(`lexora-chat-${locale}`);
          }}>{conversationLabels.fresh}</button>
        </div>
      )}

      <div aria-live="polite">
        {turns.map((turn, turnIndex) => (
          <section className="card" key={turnIndex} style={{ marginBottom: '0.75rem' }}>
            <strong>{conversationLabels.you}</strong>
            <p>{turn.pergunta}</p>
            <VerdictBadge veredito={turn.resultado.veredito} degradada={turn.resultado.degradada} locale={locale} />
            <p style={{ whiteSpace: 'pre-line' }}>{turn.resultado.resposta}</p>
            {turn.resultado.degradada && <p><strong>{t.degradedNoticeLabel}</strong> {turn.resultado.motivoDegradacao}</p>}
            {turn.resultado.encaminharHumano && turn.resultado.protocoloEncaminhamento && (
              <p>{t.protocolNoticePrefix} <a href="/fila">{t.queueLinkLabel}</a>: <code>{turn.resultado.protocoloEncaminhamento}</code></p>
            )}
            {turn.resultado.citacoes.length > 0 && <h3>{t.sourcesTitle}</h3>}
            {turn.resultado.citacoes.map((c) => <CitationCard key={c.ref} citation={c} locale={locale} />)}
            <WhyPanel painel={turn.resultado.painelPorque} locale={locale} />
          </section>
        ))}
      </div>

    </div>
  );
}
