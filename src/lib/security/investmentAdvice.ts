const ACTION = /\b(comprar|compra|vender|venda|investir|aplicar|escolher|escolha|indicar|indique|buy|sell|choose|invest|elegir|indicar)\b/i;
const PERSONAL = /\b(devo|deveria|vale a pena|para mim|meu perfil|minha carteira|me recomenda|me indique|recomende|qual (?:ativo|a[cç][aã]o|fundo|etf|bdr|investimento)|melhor (?:ativo|a[cç][aã]o|fundo|etf|bdr|investimento)|should i|for me|my portfolio|me conviene|mi cartera)\b/i;
const ASSET = /\b(investimento|ativo|a[cç][aã]o|a[cç][oõ]es|fundo|etf|bdr|t[ií]tulo|renda fixa|cripto|bitcoin|d[oó]lar|stock|fund|bond|investment|acci[oó]n|inversi[oó]n)\b/i;

/** Detecta pedido de decisão individual, preservando perguntas sobre regras e tributos. */
export function requestsInvestmentAdvice(question: string): boolean {
  return ASSET.test(question) && PERSONAL.test(question) && (ACTION.test(question) || /\bqual|melhor\b/i.test(question));
}

export function containsInvestmentRecommendation(answer: string): boolean {
  return ASSET.test(answer) && /\b(recomendo|recomendamos|sugiro|voc[eê] deve|você deveria|compre|venda|invista|aplique|i recommend|you should buy|you should sell|te recomiendo|deber[ií]as comprar)\b/i.test(answer);
}
