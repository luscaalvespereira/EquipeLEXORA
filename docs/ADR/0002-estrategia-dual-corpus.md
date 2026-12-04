# ADR 0002: Separação Estrita Dual-Corpus (Fictício vs. Oficial)

- **Status:** Aceito (`v0.3.0`)
- **Contexto:** O Desafio 07 exige base controlada e declaradamente fictícia (`docs-fiction/`), enquanto o domínio real brasileiro exige referências oficiais (BCB 279, Lei 14.754/2023, CVM 30/2021, Lei 9.613/1998).
- **Decisão:** Isolar `docs-fiction/` (24 itens, base da ablação A/B/C) de `corpus/documents.json` (13 fontes reais, 19 trechos em 4 pilares), com scripts de avaliação separados (`eval:ablation` vs. `eval:official`).
- **Consequência:** Evita que métricas do cenário fictício sejam confundidas com validação jurídica sobre legislação real.
