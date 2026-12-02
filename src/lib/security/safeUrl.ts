export type SafeUrlTier = 'glina' | 'government' | 'public_news';

export interface SafeUrlResult {
  allowed: boolean;
  cleanUrl?: string;
  hostname?: string;
  tier?: SafeUrlTier;
  reason?: string;
}

const GLINA_DOMAINS = ['glina.tech', 'hacklabglina.com'];

const GOVERNMENT_DOMAINS = [
  'planalto.gov.br',
  'bcb.gov.br',
  'normativos.bcb.gov.br',
  'cvm.gov.br',
  'conteudo.cvm.gov.br',
  'gov.br',
  'normas.receita.fazenda.gov.br',
  'receita.fazenda.gov.br',
  'irs.gov',
  'sec.gov',
  'fatf-gafi.org',
  'iso.org',
  'genai.owasp.org',
  'w3.org'
];

const PUBLIC_NEWS_DOMAINS = ['agenciabrasil.ebc.com.br'];

const PROMO_PATH_PATTERN = /\/(promo|promocao|oferta|ofertas|afiliado|affiliate|ads|anuncio|landing-vendas|checkout)\b/i;

const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'affiliate',
  'aff',
  'fbclid',
  'gclid'
];

function matchesDomain(hostname: string, allowed: string[]): boolean {
  const host = hostname.toLowerCase();
  return allowed.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function sanitizeSafeExternalUrl(rawHref: string): SafeUrlResult {
  if (!rawHref || typeof rawHref !== 'string') {
    return { allowed: false, reason: 'URL ausente.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawHref.trim());
  } catch {
    return { allowed: false, reason: 'URL inválida.' };
  }

  if (parsed.protocol !== 'https:') {
    return { allowed: false, reason: 'Protocolo HTTPS obrigatório.' };
  }

  if (PROMO_PATH_PATTERN.test(parsed.pathname)) {
    return { allowed: false, reason: 'Páginas promocionais ou publicitárias são bloqueadas.' };
  }

  let tier: SafeUrlTier | undefined;
  if (matchesDomain(parsed.hostname, GLINA_DOMAINS)) {
    tier = 'glina';
  } else if (matchesDomain(parsed.hostname, GOVERNMENT_DOMAINS)) {
    tier = 'government';
  } else if (matchesDomain(parsed.hostname, PUBLIC_NEWS_DOMAINS)) {
    tier = 'public_news';
  }

  if (!tier) {
    return {
      allowed: false,
      hostname: parsed.hostname,
      reason: 'Domínio fora da lista oficial verificada.'
    };
  }

  for (const param of TRACKING_PARAMS) {
    parsed.searchParams.delete(param);
  }

  return {
    allowed: true,
    cleanUrl: parsed.toString(),
    hostname: parsed.hostname,
    tier
  };
}
