'use client';

import { ExternalLink, ShieldCheck } from 'lucide-react';
import type React from 'react';
import { sanitizeSafeExternalUrl } from '@/lib/security/safeUrl';

export default function SafeExternalLink({
  href,
  children,
  orgaoOficial,
  className = ''
}: {
  href: string;
  children: React.ReactNode;
  orgaoOficial?: string;
  className?: string;
}) {
  const safe = sanitizeSafeExternalUrl(href);

  if (!safe.allowed || !safe.cleanUrl) {
    return (
      <span
        className={`safe-link-blocked ${className}`.trim()}
        title="Domínio externo fora da lista oficial verificada"
      >
        {children} (link externo não verificado)
      </span>
    );
  }

  const tierLabel =
    safe.tier === 'glina'
      ? 'Portal institucional Glina verificado'
      : safe.tier === 'government'
        ? `Portal governamental oficial (${orgaoOficial || safe.hostname})`
        : 'Agência pública verificada sem publicidade';

  return (
    <a
      href={safe.cleanUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`safe-external-link ${className}`.trim()}
      title={tierLabel}
    >
      <ShieldCheck size={14} aria-hidden="true" />
      <span>{children}</span>
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}
