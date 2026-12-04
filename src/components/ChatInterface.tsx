'use client';

import { Cpu, History, Send, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import CitationCard from './CitationCard';
import LinaAvatar, { pickLinaPose } from './LinaAvatar';
import LinaGlossaryCard from './LinaGlossaryCard';
import VerdictBadge from './VerdictBadge';
import VoiceInput from './VoiceInput';
import WhyPanel from './WhyPanel';
import SafeMarkdown from './SafeMarkdown';

type ByomMode = 'native' | 'groq' | 'gemini' | 'openai' | 'anthropic';
type Turn = { pergunta: string; resultado: RespostaPipeline };

const LABELS = {
  'pt-BR': { newChat: 'Nova conversa', memory: 'Mensagens nesta sessão', you: 'Você',
    sources: 'Fundamentação', processing: 'Consultando documentos e verificando a resposta…',
    offline: 'Motor determinístico', server: 'Motor do servidor', hybrid: 'Motor híbrido', verified: 'LLM verificado',
    demonstration: 'Fila demonstrativa: este protocolo não representa atendimento humano ativo.',
    advanced: 'Configurações avançadas', send: 'Enviar pergunta' },
  en: { newChat: 'New conversation', memory: 'Messages in this session', you: 'You',
    sources: 'Evidence', processing: 'Checking documents and verifying the answer…',
    offline: 'Deterministic engine', server: 'Server engine', hybrid: 'Hybrid engine', verified: 'Verified LLM',
    demonstration: 'Demonstration queue: this protocol is not active human support.',
    advanced: 'Advanced settings', send: 'Send question' },
  es: { newChat: 'Nueva conversación', memory: 'Mensajes en esta sesión', you: 'Tú',
    sources: 'Fundamentación', processing: 'Consultando documentos y verificando la respuesta…',
    offline: 'Motor determinista', server: 'Motor del servidor', hybrid: 'Motor híbrido', verified: 'LLM verificado',
    demonstration: 'Cola demostrativa: este protocolo no implica atención humana activa.',
    advanced: 'Configuración avanzada', send: 'Enviar pregunta' }
} as const;

export default function ChatInterface({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].chat;
  const homeT = DICTIONARIES[locale].home;
  const labels = LABELS[locale];
  const [pergunta, setPergunta] = useState('');
  const [showByom, setShowByom] = useState(false);
  const [byomMode, setByomMode] = useState<ByomMode>('native');
  const [byomKey, setByomKey] = useState('');
  const [dataAplicacao, setDataAplicacao] = useState('');
  const [kycDocs, setKycDocs] = useState<string[]>([]);
  const [bloqueioJudicial, setBloqueioJudicial] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTurns([]);
    try { sessionStorage.removeItem(`lexora-chat-${locale}`); } catch { /* storage may be unavailable */ }
  }, [locale]);

  function newConversation() {
    setTurns([]); setErro(null); setPergunta('');
    setDataAplicacao(''); setKycDocs([]); setBloqueioJudicial(false);
    inputRef.current?.focus();
  }

  async function submitQuestion(textToSend?: string, overrideDocs?: string[]) {
    if (loading) return;
    const q = (textToSend ?? pergunta).trim();
    if (!q) { setErro(t.emptyError); return; }
    setLoading(true); setErro(null);
    const docsToSend = overrideDocs ?? (kycDocs.length ? kycDocs : undefined);
    const recentTurns = turns.slice(-6);
    const introduction = turns.find((turn) => /\b(?:meu nome [ée]|me chamo|sou o|sou a)\s+\p{L}+/iu.test(turn.pergunta));
    const historyTurns = /\b(?:meu nome|como me chamo|my name|mi nombre)\b/i.test(q)
      && introduction && !recentTurns.includes(introduction)
      ? [introduction, ...turns.slice(-5)] : recentTurns;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (byomMode !== 'native' && byomKey.trim()) {
      headers['x-lexora-byom-provider'] = byomMode;
      headers['x-lexora-byom-key'] = byomKey.trim();
    }
    try {
      const res = await fetch('/api/ask', {
        method: 'POST', headers,
        body: JSON.stringify({
          pergunta: q, locale,
          historico: historyTurns.map((turn) => ({
            pergunta: turn.pergunta, resposta: turn.resultado.resposta.slice(0, 350),
            citacoes: turn.resultado.citacoes.map((citation) => citation.ref)
          })),
          contexto: {
            data_aplicacao: dataAplicacao || null,
            documentos_enviados: docsToSend ?? null,
            bloqueio_judicial: bloqueioJudicial || null
          }
        })
      });
      const data = (await res.json()) as RespostaPipeline & { error?: string };
      if (!res.ok) { setErro(data.error ?? t.fallbackApiError); return; }
      setPergunta('');
      setTurns((previous) => {
        const next = [...previous, { pergunta: q, resultado: data }].slice(-20);
        return next;
      });
    } catch { setErro(t.networkError); }
    finally { setLoading(false); }
  }

  return <div className="chat-shell">
    {turns.length === 0 && <section className="chat-welcome" aria-label={t.examplesTitle}>
      <h3>{t.examplesTitle}</h3>
      <p>{locale === 'pt-BR'
        ? 'Pergunte em português simples. Consulto as fontes disponíveis, aplico as regras calculáveis e mostro como a resposta foi fundamentada.'
        : locale === 'en'
          ? 'Ask in plain language. I check available sources, apply calculable rules and show the evidence behind each answer.'
          : 'Pregunte con palabras sencillas. Consulto fuentes, aplico reglas calculables y muestro la evidencia de cada respuesta.'}</p>
      <div className="chat-suggestions">{t.examples.map((ex) =>
        <button key={ex.label} type="button" className="btn-secondary" disabled={loading}
          onClick={() => { if (ex.kycDocs) setKycDocs(ex.kycDocs); void submitQuestion(ex.pergunta, ex.kycDocs); }}>
          {ex.label}
        </button>)}</div>
    </section>}

    <div className="section-title">
      <div>
        <span>{homeT.sectionIndex}</span>
        <h3>{homeT.sectionTitle}</h3>
      </div>
      <span className="section-note">{homeT.sectionNote}</span>
    </div>

    <header className="chat-header">
      <div className="chat-heading">
        {LEXORA_FEATURES.linaMascot && <LinaAvatar pose="ola" size={54} />}
        <div><h2>Lexora Compliance</h2><p>{labels.memory}: {turns.length}</p></div>
      </div>
      <button type="button" className="btn-secondary" onClick={newConversation} disabled={!turns.length && !pergunta}>
        <Trash2 size={15} aria-hidden="true" /> {labels.newChat}
      </button>
    </header>

    <div className="chat-timeline" aria-live="polite" aria-relevant="additions">
      {turns
        .map((turn, index) => ({ turn, index }))
        .reverse()
        .map(({ turn, index }) => {
        const result = turn.resultado;
        const mechanism = result.mecanismo === 'hibrido' ? labels.hybrid
          : result.mecanismo === 'llm_verificado' ? labels.verified : labels.offline;
        return <div className="chat-exchange" key={index}>
          <div className="chat-message chat-message-user">
            <span className="chat-speaker">{labels.you}</span>
            <div className="chat-bubble chat-bubble-user">{turn.pergunta}</div>
          </div>
          <article className="chat-message chat-message-assistant">
            {LEXORA_FEATURES.linaMascot && <LinaAvatar pose={pickLinaPose(result.veredito, result.encaminharHumano, result.intencao)} size={46} />}
            <div className="chat-answer">
              <div className="chat-answer-head"><strong>Lexora</strong>
                <span className="badge">{mechanism}{result.modeloUtilizado ? ` · ${result.modeloUtilizado}` : ''}</span>
                <VerdictBadge veredito={result.veredito} degradada={result.degradada} locale={locale} />
              </div>
              <div className="chat-bubble chat-bubble-assistant">
                <SafeMarkdown text={result.resposta} citations={result.citacoes} anchorPrefix={`citation-${index}`} />
              </div>
              {result.degradada && result.motivoDegradacao && <p className="chat-note">{t.degradedNoticeLabel} {result.motivoDegradacao}</p>}
              {result.encaminharHumano && <p className="chat-note" role="note">
                {labels.demonstration} {result.protocoloEncaminhamento && <code>{result.protocoloEncaminhamento}</code>}
              </p>}
              {LEXORA_FEATURES.linaGlossary && <LinaGlossaryCard text={`${turn.pergunta} ${result.resposta}`} locale={locale} />}
              {result.citacoes.length > 0 && <section className="chat-evidence" aria-label={labels.sources}>
                <h3>{labels.sources} · {result.citacoes.length}</h3>
                {result.citacoes.map((citation, n) =>
                  <CitationCard key={citation.ref} citation={citation} number={n + 1}
                    anchorId={`citation-${index}-${n + 1}`} locale={locale} />)}
              </section>}
              <WhyPanel painel={result.painelPorque} locale={locale} mechanism={mechanism}
                model={result.modeloUtilizado}
                abstentionReason={result.painelPorque.motivoAbstencao ?? (result.encaminharHumano ? result.motivoDegradacao : undefined)} />
            </div>
          </article>
        </div>;
      })}
      {loading && <div className="chat-processing" role="status"><span className="chat-spinner" />{labels.processing}</div>}
    </div>

    {erro && <div className="error-box" role="alert">{erro}</div>}
    <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); void submitQuestion(); }}>
      <label className="sr-only" htmlFor="pergunta-input">{t.inputLabel}</label>
      <textarea id="pergunta-input" ref={inputRef} rows={2} maxLength={500} value={pergunta}
        onChange={(e) => setPergunta(e.target.value)} placeholder={t.placeholder}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (!loading) void submitQuestion();
        }}
        enterKeyHint="send" />
      <div className="chat-composer-actions">
        <span className="chat-count"><History size={14} aria-hidden="true" /> {turns.length} · {pergunta.length}/500</span>
        <div className="chat-action-group">
          {LEXORA_FEATURES.voiceInput && <VoiceInput locale={locale}
            onTranscript={(spoken) => setPergunta((prev) => `${prev ? `${prev} ` : ''}${spoken}`.slice(0, 500))} />}
          <button type="submit" className="btn" disabled={loading || !pergunta.trim()} aria-label={labels.send}>
            <Send size={17} aria-hidden="true" /> {t.submitIdle}
          </button>
        </div>
      </div>
      <details className="chat-advanced"><summary><Settings2 size={15} aria-hidden="true" /> {labels.advanced}</summary>
        <div className="chat-advanced-content">
          {LEXORA_FEATURES.byomSelector && <div className="byom-panel">
            <button type="button" className="tool-chip" onClick={() => setShowByom((value) => !value)}>
              <Cpu size={15} aria-hidden="true" /> {byomMode === 'native' ? labels.server : byomMode.toUpperCase()}
            </button>
            {showByom && <div className="grid-2" style={{ marginTop: 12 }}>
              <label>Motor opcional<select value={byomMode} onChange={(e) => setByomMode(e.target.value as ByomMode)}>
                <option value="native">{labels.server}</option><option value="groq">Groq</option>
                <option value="gemini">Gemini</option><option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </select></label>
              {byomMode !== 'native' && <label>Chave de API nesta sessão
                <input type="password" autoComplete="off" value={byomKey} onChange={(e) => setByomKey(e.target.value)} />
              </label>}
            </div>}
          </div>}
          <div className="context-box">
            <label htmlFor="data-aplicacao">{t.applicationDateLabel}</label>
            <input id="data-aplicacao" type="date" value={dataAplicacao} onChange={(e) => setDataAplicacao(e.target.value)} />
            <strong>{t.kycDocsLabel}</strong>
            {t.kycOptions.map((option) => <label key={option.id}>
              <input type="checkbox" checked={kycDocs.includes(option.id)}
                onChange={() => setKycDocs((old) => old.includes(option.id)
                  ? old.filter((id) => id !== option.id) : [...old, option.id])} /> {option.label}
            </label>)}
            <label><input type="checkbox" checked={bloqueioJudicial}
              onChange={(e) => setBloqueioJudicial(e.target.checked)} /> {t.judicialBlockLabel}</label>
          </div>
        </div>
      </details>
    </form>
  </div>;
}
