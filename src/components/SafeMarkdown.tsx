import type { ReactNode } from 'react';
import type { RespostaPipeline } from '@/lib/types';

type Citation = RespostaPipeline['citacoes'][number];

function inline(text: string, anchorPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\[\d+\])/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    const citation = part.match(/^\[(\d+)\]$/);
    if (citation) return <a className="chat-citation-mark" key={index} href={`#${anchorPrefix}-${citation[1]}`}
      aria-label={`Fonte ${citation[1]}`}>[{citation[1]}]</a>;
    const markdownLink = part.match(/^\[([^\]]+)\]\([^)]+\)$/);
    if (markdownLink) return <span key={index}>{markdownLink[1]}</span>;
    return part;
  });
}

function annotate(text: string, citations: Citation[]): string {
  if (!citations.length) return text;
  let result = text;
  citations.forEach((citation, index) => {
    const marker = `[${index + 1}]`;
    result = result.replaceAll(`[${citation.ref}]`, marker).replaceAll(citation.ref, marker);
  });
  if (!/\[\d+\]/.test(result)) {
    const firstSentenceEnd = result.search(/[.!?](?:\s|$)/);
    if (firstSentenceEnd >= 0) result = result.slice(0, firstSentenceEnd + 1) +
      ` [1]` + result.slice(firstSentenceEnd + 1);
    else result += ' [1]';
  }
  return result;
}

/** React escapes all content. Only a small, safe Markdown subset is rendered; model links stay inert. */
export default function SafeMarkdown({ text, citations, anchorPrefix = 'citation' }: {
  text: string; citations: Citation[]; anchorPrefix?: string;
}) {
  const lines = annotate(text, citations).split('\n');
  return <div className="chat-markdown">{lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <div className="chat-paragraph-gap" key={index} />;
    if (/^#{1,3}\s/.test(trimmed)) return <h4 key={index}>{inline(trimmed.replace(/^#{1,3}\s+/, ''), anchorPrefix)}</h4>;
    if (/^(?:[-*•]|\d+[.)])\s/.test(trimmed)) {
      return <p className="chat-list-line" key={index}>• {inline(trimmed.replace(/^(?:[-*•]|\d+[.)])\s+/, ''), anchorPrefix)}</p>;
    }
    return <p key={index}>{inline(line, anchorPrefix)}</p>;
  })}</div>;
}
