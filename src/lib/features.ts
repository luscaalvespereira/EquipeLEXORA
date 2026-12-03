/**
 * Feature flags modulares do Lexora Compliance (v0.4.0).
 *
 * Qualquer adição abaixo pode ser desativada individualmente diretamente pelo
 * editor web do GitHub (trocando `true` por `false`) sem quebrar TypeScript,
 * testes, GitHub Actions nem o deploy na Vercel.
 */
export const LEXORA_FEATURES = {
  /** Exibe as poses oficiais da mascote Lina na interface */
  linaMascot: true,
  /** Exibe o glossário inline em linguagem simples (ISO 24495-1) */
  linaGlossary: true,
  /** Ativa o widget oficial gratuito de Libras (VLibras Gov.br) */
  vlibrasWidget: false,
  /** Aplica validação de allowlist + política Zero-Ad nos links externos */
  safeExternalLinks: true,
  /** Ativa o botão de entrada por voz (Web Speech API PT/EN/ES) */
  voiceInput: true,
  /** Desativado por segurança financeira: bloqueia upload/anexo de arquivos e imagens (anti-malware / anti-injection visual) */
  cameraAndPrintInput: false,
  /** Exibe o seletor opcional "Traga sua Própria IA" (BYOM) no chat */
  byomSelector: true,
  /** Exibe os créditos da equipe (fotos, GitHub e LinkedIn) no rodapé */
  teamCredits: true,
  /** Ativa o roteamento declarativo de Compliance Skills com Progressive Disclosure no WhyPanel */
  complianceSkills: true
} as const;
