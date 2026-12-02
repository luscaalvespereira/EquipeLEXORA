'use client';

import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    VLibras?: {
      Widget: new (url: string) => unknown;
    };
    __lexoraVLibrasInit?: boolean;
  }
}

export default function VLibrasWidget() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    rootRef.current?.setAttribute('vw', 'true');
    btnRef.current?.setAttribute('vw-access-button', 'true');
    wrapperRef.current?.setAttribute('vw-plugin-wrapper', 'true');

    if (typeof window === 'undefined' || window.__lexoraVLibrasInit) return;

    const initWidget = () => {
      if (window.VLibras && !window.__lexoraVLibrasInit) {
        window.__lexoraVLibrasInit = true;
        try {
          new window.VLibras.Widget('https://vlibras.gov.br/app');
        } catch {
          // Falha silenciosa se o serviço externo estiver indisponível
        }
      }
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-lexora-vlibras="true"]');
    if (existing) {
      initWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
    script.async = true;
    script.defer = true;
    script.dataset.lexoraVlibras = 'true';
    script.onload = initWidget;
    document.body.appendChild(script);
  }, []);

  return (
    <div ref={rootRef} className="enabled">
      <div ref={btnRef} className="active" />
      <div ref={wrapperRef}>
        <div className="vw-plugin-top-wrapper" />
      </div>
    </div>
  );
}
