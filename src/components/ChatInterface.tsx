'use client';

import { ClipboardPaste, Cpu, History, Settings2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import type { RespostaPipeline } from '@/lib/types';
import CameraCapture, {
  type CapturedImageMeta,
  compressImageToVolatileMemory
} from './CameraCapture';
import CitationCard from './CitationCard';
import LinaAvatar, { pickLinaPose } from './LinaAvatar';
import LinaGlossaryCard from './LinaGlossaryCard';
import VerdictBadge from './VerdictBadge';
import VoiceInput from './VoiceInput';
import WhyPanel from './WhyPanel';

type ByomMode = 'native' | 'groq' | 'gemini' | 'openai' | 'anthropic';

export default function ChatInterface({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].chat;
  const conversationLabels = {
    'pt-BR': {
      count: 'mensagens nesta sessão',
      fresh: 'Nova conversa',
      you: 'Você',
      memoryBadge: 'Memória de sessão ativa'
    },
    en: {
      count: 'messages in this session',
      fresh: 'New conversation',
      you: 'You',
      memoryBadge: 'Session memory active'
    },
    es: {
      count: 'mensajes en esta sesión',
      fresh: 'Nueva conversación',
      you: 'Tú',
      memoryBadge: 'Memoria de sesión activa'
    }
  }[locale];

  const [pergunta, setPergunta] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [showByom, setShowByom] = useState(false);
  const [byomMode, setByomMode] = useState<ByomMode>('native');
  const [byomKey, setByomKey] = useState('');
  const [capturedImage, setCapturedImage] = useState<CapturedImageMeta | null>(null);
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
    } catch {
      /* sessão sem armazenamento disponível */
    }
  }, [locale]);

  async function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    if (!LEXORA_FEATURES.cameraAndPrintInput) return;
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item && item.type.startsWith('image/')) {
        event.preventDefault();
        const blob = item.getAsFile();
        if (blob) {
          try {
            const meta = await compressImageToVolatileMemory(blob, 'clipboard');
            setCapturedImage(meta);
          } catch {
            // Ignora falha de leitura da imagem da área de transferência
          }
        }
        return;
      }
    }
  }

  async function submitQuestion(textToSend?: string, overrideDocs?: string[]) {
    const q = (textToSend ?? pergunta).trim();
    if (!q) {
      setErro(t.emptyError);
      return;
    }

    setLoading(true);
    setErro(null);

    const docsToSend = overrideDocs ?? (kycDocs.length > 0 ? kycDocs : undefined);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (byomMode !== 'native' && byomKey.trim()) {
      headers['x-lexora-byom-provider'] = byomMode;
      headers['x-lexora-byom-key'] = byomKey.trim();
    }

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          pergunta: q,
          locale,
          historico: turns
            .slice(-3)
            .map((turn) => ({ pergunta: turn.pergunta, resposta: turn.resultado.resposta.slice(0, 1200) })),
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
        setCapturedImage(null);
        setTurns((previous) => {
          const next = [...previous, { pergunta: q, resultado: data }].slice(-20);
          try {
            sessionStorage.setItem(`lexora-chat-${locale}`, JSON.stringify(next));
          } catch {
            /* opcional */
          }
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '0.85rem' }}>
          {LEXORA_FEATURES.linaMascot && <LinaAvatar pose="ola" size={62} />}
          <div>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--ink)' }}>{t.examplesTitle}</p>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
              Motor determinístico autônomo ativo (1–2 ms · custo R$ 0) — aceita texto, voz (PT/EN/ES), foto da câmera ou print via Ctrl+V.
            </p>
          </div>
        </div>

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
            onPaste={(e) => void handlePaste(e)}
            placeholder={t.placeholder}
          />

          <div className="input-toolbar">
            {LEXORA_FEATURES.voiceInput && (
              <VoiceInput
                locale={locale}
                onTranscript={(spoken) =>
                  setPergunta((prev) => `${prev ? `${prev} ` : ''}${spoken}`.slice(0, 500))
                }
              />
            )}
            {LEXORA_FEATURES.cameraAndPrintInput && (
              <>
                <CameraCapture
                  locale={locale}
                  onCapture={(meta) => {
                    setCapturedImage(meta);
                    if (!pergunta.trim()) {
                      setPergunta(
                        'Verifique este documento fotografado contra as regras vigentes de carência e cadastro (KYC).'
                      );
                    }
                  }}
                />
                <span className="tool-chip" style={{ cursor: 'default' }} title="Cole um print com Ctrl+V diretamente na caixa de texto">
                  <ClipboardPaste size={15} />
                  <span>Colar print (Ctrl+V)</span>
                </span>
              </>
            )}
            {LEXORA_FEATURES.byomSelector && (
              <button
                type="button"
                className={`tool-chip ${showByom ? 'tool-chip-active' : ''}`}
                onClick={() => setShowByom((v) => !v)}
                title="Motor nativo gratuito por padrão; opcionalmente conecte sua própria IA"
              >
                <Settings2 size={15} />
                <span>{byomMode === 'native' ? 'Motor Nativo (Grátis)' : `IA: ${byomMode.toUpperCase()}`}</span>
              </button>
            )}
            <span
              className="tool-chip"
              style={{ cursor: 'default' }}
              title="Mantém o contexto das últimas mensagens desta sessão no navegador (sem login e sem salvar no servidor)"
            >
              <History size={15} />
              <span>
                {conversationLabels.memoryBadge} ({turns.length})
              </span>
            </span>
          </div>

          {capturedImage && (
            <div className="capture-preview">
              <img
                src={capturedImage.previewUrl}
                alt="Captura em memória volátil"
                style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 6 }}
              />
              <div style={{ flex: 1 }}>
                <strong>
                  {capturedImage.source === 'camera' ? 'Foto capturada pela câmera' : 'Print colado da área de transferência'}
                </strong>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>
                  Comprimida em memória volátil ({capturedImage.width}×{capturedImage.height}px · {capturedImage.sizeKb} KB &lt; 150 KB). Descartada automaticamente após o envio (LGPD).
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setCapturedImage(null)}
                aria-label="Remover imagem capturada"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )}

          {showByom && (
            <div className="byom-panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 6 }}>
                <Cpu size={15} />
                <span>Soberania de IA — Padrão Autônomo ou Traga sua Própria IA (Opcional)</span>
              </div>
              <p style={{ margin: '0 0 8px 0', color: 'var(--muted)', fontSize: '0.82rem' }}>
                O Lexora funciona 100% sozinho sem chave externa. Se desejar, escolha um provedor apenas para redação; o cálculo das regras e o verificador V1–V7 permanecem determinísticos no servidor e sua chave nunca é salva.
              </p>
              <div className="grid-2">
                <div>
                  <label htmlFor="byom-provider" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                    Motor ativo
                  </label>
                  <select
                    id="byom-provider"
                    value={byomMode}
                    onChange={(e) => setByomMode(e.target.value as ByomMode)}
                  >
                    <option value="native">Nativo Lexora (Autônomo · 1–2 ms · R$ 0)</option>
                    <option value="groq">Groq (Llama 3.3 70B)</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI (GPT)</option>
                    <option value="anthropic">Anthropic (Claude)</option>
                  </select>
                </div>
                {byomMode !== 'native' && (
                  <div>
                    <label htmlFor="byom-key" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
                      Chave de API (somente nesta sessão)
                    </label>
                    <input
                      id="byom-key"
                      type="password"
                      autoComplete="off"
                      placeholder="Cole sua chave temporária..."
                      value={byomKey}
                      onChange={(e) => setByomKey(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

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
          <span>
            {turns.length} {conversationLabels.count}
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setTurns([]);
              try {
                sessionStorage.removeItem(`lexora-chat-${locale}`);
              } catch {
                /* opcional */
              }
            }}
          >
            {conversationLabels.fresh}
          </button>
        </div>
      )}

      <div aria-live="polite">
        {turns.map((turn, turnIndex) => {
          const linaPose = pickLinaPose(
            turn.resultado.veredito,
            turn.resultado.encaminharHumano,
            turn.resultado.intencao
          );
          return (
            <section className="card" key={turnIndex} style={{ marginBottom: '0.75rem' }}>
              <strong style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>{conversationLabels.you}</strong>
              <p style={{ marginTop: '0.25rem', marginBottom: '0.85rem', fontWeight: 500 }}>{turn.pergunta}</p>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', marginBottom: '0.75rem' }}>
                {LEXORA_FEATURES.linaMascot && <LinaAvatar pose={linaPose} size={72} />}
                <div style={{ flex: 1 }}>
                  <div style={{ marginBottom: '0.6rem' }}>
                    <VerdictBadge
                      veredito={turn.resultado.veredito}
                      degradada={turn.resultado.degradada}
                      locale={locale}
                    />
                  </div>
                  <p style={{ fontSize: '1.05rem', margin: 0, whiteSpace: 'pre-line' }}>{turn.resultado.resposta}</p>
                </div>
              </div>

              {turn.resultado.degradada && (
                <p style={{ fontSize: '0.85rem', color: '#78350f' }}>
                  <strong>{t.degradedNoticeLabel}</strong> {turn.resultado.motivoDegradacao}
                </p>
              )}

              {turn.resultado.encaminharHumano && turn.resultado.protocoloEncaminhamento && (
                <p style={{ fontSize: '0.9rem' }}>
                  {t.protocolNoticePrefix} <a href="/fila">{t.queueLinkLabel}</a>:{' '}
                  <code>{turn.resultado.protocoloEncaminhamento}</code>.
                </p>
              )}

              {LEXORA_FEATURES.linaGlossary && (
                <LinaGlossaryCard text={`${turn.pergunta} ${turn.resultado.resposta}`} locale={locale} />
              )}

              {turn.resultado.citacoes.length > 0 && (
                <div>
                  <h3 style={{ marginBottom: '0.3rem', fontSize: '1rem' }}>{t.sourcesTitle}</h3>
                  {turn.resultado.citacoes.map((c) => (
                    <CitationCard key={c.ref} citation={c} locale={locale} />
                  ))}
                </div>
              )}

              <WhyPanel painel={turn.resultado.painelPorque} locale={locale} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
