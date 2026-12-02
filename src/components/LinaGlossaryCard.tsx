'use client';

import { BookOpen } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import LinaAvatar from './LinaAvatar';

interface GlossaryEntry {
  term: string;
  pattern: RegExp;
  def: Record<Locale, string>;
}

const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    term: 'Compliance',
    pattern: /\bcompliance\b|conformidade/i,
    def: {
      'pt-BR': 'Conjunto de regras e checagens que garantem que uma operação segue as normas vigentes.',
      en: 'Set of rules and checks ensuring an operation follows active regulations.',
      es: 'Conjunto de reglas y controles que garantizan el cumplimiento normativo vigente.'
    }
  },
  {
    term: 'KYC',
    pattern: /\bkyc\b|conheça seu cliente|cadastral/i,
    def: {
      'pt-BR': 'Processo obrigatório de identificação e verificação documental do cliente antes de operar.',
      en: 'Mandatory Know Your Customer identity and document verification process.',
      es: 'Proceso obligatorio de identificación y verificación documental del cliente.'
    }
  },
  {
    term: 'Carência',
    pattern: /car[eê]ncia|30 dias|60 dias|resgate/i,
    def: {
      'pt-BR': 'Prazo mínimo contado desde a aplicação antes que o resgate possa ser solicitado.',
      en: 'Minimum holding period counted from subscription before redemption is permitted.',
      es: 'Plazo mínimo contado desde la suscripción antes de poder solicitar el rescate.'
    }
  },
  {
    term: 'Cota Tokenizada',
    pattern: /cota|tokenizad/i,
    def: {
      'pt-BR': 'Fração digital que representa a participação do investidor na estrutura regulamentada.',
      en: 'Digital unit representing the investor participation in the regulated structure.',
      es: 'Fracción digital que representa la participación del inversor en la estructura.'
    }
  },
  {
    term: 'CBE',
    pattern: /\bcbe\b|capitais brasileiros no exterior/i,
    def: {
      'pt-BR': 'Declaração de Capitais Brasileiros no Exterior exigida pelo Banco Central acima do piso legal.',
      en: 'Brazilian Capitals Abroad declaration required by the Central Bank above the legal threshold.',
      es: 'Declaración de Capitales Brasileños en el Exterior exigida por el Banco Central.'
    }
  },
  {
    term: 'Offshore',
    pattern: /\boffshore\b|exterior/i,
    def: {
      'pt-BR': 'Estrutura ou conta mantida legalmente em jurisdição fora do país de residência fiscal.',
      en: 'Legal structure or account held in a jurisdiction outside the tax residence country.',
      es: 'Estructura o cuenta mantenida legalmente fuera del país de residencia fiscal.'
    }
  },
  {
    term: 'IOF',
    pattern: /\biof\b|c[aâ]mbio/i,
    def: {
      'pt-BR': 'Imposto federal sobre operações de crédito, câmbio e seguro; a cotação varia na liquidante.',
      en: 'Brazilian federal tax on credit, FX, and insurance operations; FX rates vary at settlement.',
      es: 'Impuesto federal brasileño sobre operaciones de cambio; la cotización varía al liquidar.'
    }
  },
  {
    term: 'W-8BEN',
    pattern: /w-?8ben/i,
    def: {
      'pt-BR': 'Formulário oficial do IRS (EUA) que declara residência fiscal estrangeira para fins de retenção.',
      en: 'Official US IRS certificate declaring foreign tax status for withholding purposes.',
      es: 'Formulario oficial del IRS (EE. UU.) que declara residencia fiscal extranjera.'
    }
  }
];

const TITLES: Record<Locale, string> = {
  'pt-BR': 'Glossário da Lina (Linguagem Simples · ISO 24495-1)',
  en: 'Lina Glossary (Plain Language · ISO 24495-1)',
  es: 'Glosario de Lina (Lenguaje Claro · ISO 24495-1)'
};

export default function LinaGlossaryCard({ text, locale }: { text: string; locale: Locale }) {
  const matched = GLOSSARY_ENTRIES.filter((entry) => entry.pattern.test(text)).slice(0, 3);
  if (matched.length === 0) return null;

  return (
    <div className="lina-glossary" role="note" aria-label={TITLES[locale]}>
      <LinaAvatar pose="explicando" size={54} />
      <div style={{ flex: 1 }}>
        <div className="lina-glossary-title">
          <BookOpen size={14} />
          <span>{TITLES[locale]}</span>
        </div>
        <ul className="lina-glossary-list">
          {matched.map((item) => (
            <li key={item.term}>
              <strong>{item.term}:</strong> {item.def[locale]}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
