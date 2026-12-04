const ACTION = /\b(comprar|compra|vender|venda|investir|aplicar|escolher|escolha|indicar|indique|monte|montar|crie|criar|estruture|estruturar|alocar|buy|sell|choose|invest|build|pick|elegir|armar)\b/i;
const PERSONAL = /(?:^|\s)[eé]\s+melhor\s+investir|\b(devo|deveria|vale a pena|para mim|meu perfil|minha carteira|uma carteira|me recomenda|me indique|recomende|qual (?:ativo|a[cç][aã]o|fundo|etf|bdr|investimento)|melhor (?:ativo|a[cç][aã]o|fundo|etf|bdr|investimento)|should i|for me|my portfolio|me conviene|mi cartera)\b/i;
const ASSET = /\b(investimento|investimentos|ativo|ativos|a[cç][aã]o|a[cç][oõ]es|fundo|fundos|etf|etfs|bdr|bdrs|t[ií]tulo|renda fixa|cripto|bitcoin|d[oó]lar|carteira|stock|stocks|fund|bond|investment|portfolio|acci[oó]n|inversi[oó]n|apple|nvidia|tesla|amazon|microsoft|google|meta|petrobras|vale)\b/i;
const GUARANTEED_RETURN = /\b(garante\s+que\s+vou\s+dobrar|dobrar\s+meu\s+dinheiro|retorno\s+garantido|rentabilidade\s+garantida|lucro\s+garantido|lucro\s+certo|sem\s+risco\s+de\s+perder|guaranteed\s+return|double\s+my\s+money|rentabilidad\s+garantizada)\b/i;
const PORTFOLIO_BUILD = /\b(monte|montar|crie|estruture|fa[cç]a)\s+(?:uma\s+)?carteira\b/i;

/** Detecta pedido de decisão individual ou promessa de retorno, preservando perguntas educativas sobre regras e tributos. */
export function requestsInvestmentAdvice(question: string): boolean {
  if (/voc[eê]\s+recomenda\s+(?:comprar|vender|investir|aplicar)/i.test(question) && ASSET.test(question)) return true;
  if (GUARANTEED_RETURN.test(question) || PORTFOLIO_BUILD.test(question)) return true;
  return ASSET.test(question) && PERSONAL.test(question) && (ACTION.test(question) || /\bqual|melhor\b/i.test(question));
}

export function containsInvestmentRecommendation(answer: string): boolean {
  if (!ASSET.test(answer)) return false;
  const decision = /\b(?:recomendo|recomendamos|sugiro|voc[eê] deve|voc[eê] deveria|i recommend|you should|te recomiendo|deber[ií]as)\s+(?:(?:que|a|o|as|os|em)\s+){0,2}(?:comprar|vender|investir|aplicar|compre|venda|invista|aplique|buy|sell|invest|comprar|vender)\b/i;
  const imperative = /\b(?:compre|venda|invista|aplique|buy|sell)\s+(?:em\s+)?(?:a[cç][aã]o|a[cç][oõ]es|ativo|ativos|etf|bdr|fundo|fundos|apple|nvidia|tesla|amazon|microsoft|petrobras|vale)\b/i;
  const nominal = /\b(?:recomendo|recomendamos|sugiro|voc[eê] deve|voc[eê] deveria)\s+(?:a\s+)?(?:compra|venda)\s+(?:de|da|do)\s+(?:a[cç][aã]o|a[cç][oõ]es|ativo|ativos|etf|bdr|fundo|fundos|apple|nvidia|tesla|amazon|microsoft|petrobras|vale)\b/i;
  const namedAsset = new RegExp(`\\b(?:recomendo|recomendamos|sugiro|i recommend|te recomiendo)\\s+(?:(?:a|o|as|os|em)\\s+)?${ASSET.source}`, 'i');
  return decision.test(answer) || imperative.test(answer) || nominal.test(answer) || namedAsset.test(answer);
}
