'use client';

import { AlertTriangle, BookOpen, HelpCircle, Search, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Locale } from '@/lib/i18n';

export interface FaqItem {
  id: number;
  categoria: string;
  pergunta: string;
  resposta_simples: string;
  base_normativa: string[];
  requer_humano: boolean;
}

const UI_COPY: Record<Locale, {
  totalQuestions: string;
  totalCategories: string;
  humanFlagCount: string;
  searchPlaceholder: string;
  allCategories: string;
  onlyHuman: string;
  normativeLabel: string;
  humanBadge: string;
  openQueue: string;
  askAssistant: string;
  emptyState: string;
}> = {
  'pt-BR': {
    totalQuestions: 'Perguntas no FAQ',
    totalCategories: 'Blocos temáticos',
    humanFlagCount: 'Com análise humana',
    searchPlaceholder: 'Buscar por tema, norma (ex: 14.754, CBE, W-8BEN, IOF, BDR)...',
    allCategories: 'Todas (50)',
    onlyHuman: 'Requer análise humana',
    normativeLabel: 'Base normativa de referência:',
    humanBadge: 'Limite / Encaminhamento humano',
    openQueue: 'Simular encaminhamento',
    askAssistant: 'Consultar no Assistente',
    emptyState: 'Nenhuma pergunta encontrada para este filtro.'
  },
  en: {
    totalQuestions: 'FAQ Questions',
    totalCategories: 'Topic groups',
    humanFlagCount: 'Require human review',
    searchPlaceholder: 'Search by topic or rule (e.g., 14.754, CBE, W-8BEN, IOF, BDR)...',
    allCategories: 'All (50)',
    onlyHuman: 'Requires human review',
    normativeLabel: 'Reference rules:',
    humanBadge: 'Boundary / Human handoff',
    openQueue: 'Simulate handoff',
    askAssistant: 'Ask Assistant',
    emptyState: 'No questions matched this filter.'
  },
  es: {
    totalQuestions: 'Preguntas en el FAQ',
    totalCategories: 'Bloques temáticos',
    humanFlagCount: 'Requieren revisión humana',
    searchPlaceholder: 'Buscar por tema o norma (ej: 14.754, CBE, W-8BEN, IOF, BDR)...',
    allCategories: 'Todas (50)',
    onlyHuman: 'Requiere revisión humana',
    normativeLabel: 'Base normativa de referencia:',
    humanBadge: 'Límite / Derivación humana',
    openQueue: 'Simular derivación',
    askAssistant: 'Consultar en Asistente',
    emptyState: 'No se encontraron preguntas para este filtro.'
  }
};

export default function FaqExplorer({ locale, items }: { locale: Locale; items: FaqItem[] }) {
  const copy = UI_COPY[locale];
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [onlyHuman, setOnlyHuman] = useState(false);

  const categories = Array.from(new Set(items.map((it) => it.categoria)));
  const humanCount = items.filter((it) => it.requer_humano).length;
  const q = query.trim().toLowerCase();

  const filtered = items.filter((it) => {
    if (selectedCategory !== 'ALL' && it.categoria !== selectedCategory) return false;
    if (onlyHuman && !it.requer_humano) return false;
    if (!q) return true;
    return (
      it.pergunta.toLowerCase().includes(q) ||
      it.resposta_simples.toLowerCase().includes(q) ||
      it.categoria.toLowerCase().includes(q) ||
      it.base_normativa.some((ref) => ref.toLowerCase().includes(q))
    );
  });

  return (
    <div>
      <div className="stat-row">
        <div className="stat">
          <HelpCircle size={20} color="#a0805a" />
          <div>
            <strong>{items.length}</strong>
            <span>{copy.totalQuestions}</span>
          </div>
        </div>
        <div className="stat">
          <BookOpen size={20} color="#a0805a" />
          <div>
            <strong>{categories.length}</strong>
            <span>{copy.totalCategories}</span>
          </div>
        </div>
        <div className="stat">
          <ShieldCheck size={20} color="#a0805a" />
          <div>
            <strong>{humanCount}</strong>
            <span>{copy.humanFlagCount}</span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Search size={18} color="#a0805a" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--ink)'
            }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={selectedCategory === 'ALL' ? 'badge badge-ok' : 'badge'}
            style={{ cursor: 'pointer', border: '1px solid var(--border)' }}
          >
            {copy.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={selectedCategory === cat ? 'badge badge-ok' : 'badge'}
              style={{ cursor: 'pointer', border: '1px solid var(--border)' }}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyHuman((v) => !v)}
            className={onlyHuman ? 'badge badge-warn' : 'badge'}
            style={{ cursor: 'pointer', border: '1px solid var(--border)' }}
          >
            {copy.onlyHuman}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <p>{copy.emptyState}</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map((item) => (
            <article key={item.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                <span className="badge">{`#${item.id} · ${item.categoria}`}</span>
                {item.requer_humano && (
                  <span className="badge badge-warn" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <AlertTriangle size={13} />
                    {copy.humanBadge}
                  </span>
                )}
              </div>

              <h2 style={{ fontSize: '1.08rem', margin: '4px 0 8px' }}>{item.pergunta}</h2>
              <p style={{ margin: '0 0 10px', lineHeight: 1.55 }}>{item.resposta_simples}</p>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                <strong style={{ color: 'var(--muted)' }}>{copy.normativeLabel}</strong>
                {item.base_normativa.map((ref) => (
                  <span key={ref} className="badge">
                    {ref}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 10, fontSize: '0.86rem' }}>
                <Link href="/" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                  {copy.askAssistant} →
                </Link>
                {item.requer_humano && (
                  <Link href="/fila" style={{ color: 'var(--muted)', fontWeight: 600 }}>
                    {copy.openQueue} →
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
