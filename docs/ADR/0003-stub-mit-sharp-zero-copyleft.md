# ADR 0003: Stub Local MIT para `sharp` e Auditoria Zero-Copyleft

- **Status:** Aceito (`v0.3.0`)
- **Contexto:** O Next.js referencia `sharp` (`@img/sharp-*`, licença `LGPL-3.0-or-later`), violando a trava de zero copyleft em auditorias automáticas.
- **Decisão:** Configurar `overrides` em `package.json` apontando `sharp` para `file:./stubs/sharp` (licença MIT), somado a `images: { unoptimized: true }` em `next.config.ts` e verificação automática via `npm run check:licenses`.
- **Consequência:** 63 pacotes auditados com **0 licenças copyleft** e build limpo na Vercel.
