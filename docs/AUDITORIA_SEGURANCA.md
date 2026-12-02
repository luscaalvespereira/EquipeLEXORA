# Auditoria de Segurança de Aplicação — Lexora Compliance (`v0.4.0`)

Esta auditoria documenta os 5 pilares críticos de segurança verificados diretamente no código-fonte antes da publicação em produção na Vercel, registrando tanto as proteções implementadas quanto o estado aprovado de cada controle.

---

## Matriz de Defesas Verificadas e Aprovadas

| Pilar de Segurança | Controle Verificado | Onde Está no Código | Status |
| :--- | :--- | :--- | :---: |
| **1. Isolamento de Dados e Anti-IDOR** | `GET /api/queue` exige `Authorization: Bearer $LEXORA_ADMIN_TOKEN` no servidor (retorna HTTP `403` sem token). Logs nunca armazenam perguntas brutas em texto livre e aplicam máscara PII (CPF, e-mail, telefone). | `src/app/api/queue/route.ts`, `src/lib/logging/auditLog.ts`, `src/lib/security/guard.ts` | **Aprovado** |
| **2. Permissões e Gates no Servidor** | Limite de payload em streaming de `8 KB` (**HTTP 413**), teto de `500` caracteres (**HTTP 400**), rate limit por IP anonimizado com salt (**HTTP 429**) e trava `x-lexora-eval-token` para modos `A`/`B` (**HTTP 403**) executam exclusivamente no back-end (imune a manipulação via DevTools/F12). | `src/app/api/ask/route.ts`, `src/lib/security/guard.ts` | **Aprovado** |
| **3. Zero Segredos Expostos** | Nenhuma chave de API (`OPENAI`, `GEMINI`, `GROQ`, `ANTHROPIC`) ou token administrativo hardcoded no repositório. `.env*` bloqueado no `.gitignore`. Única variável `NEXT_PUBLIC_` permitida é `NEXT_PUBLIC_PRODUCT_NAME`. Chave BYOM opcional fica apenas em memória de sessão do navegador e nunca é gravada em log. | `.env.example`, `.gitignore`, `src/lib/config.ts`, `src/lib/llm/client.ts` | **Aprovado** |
| **4. Sanitização de Inputs (XSS, XML, Links e Zero Upload)** | Zero ocorrências de `dangerouslySetInnerHTML`. Delimitadores XML (`<contexto_normativo>`, `<dados_usuario>`, `[SYSTEM]`) neutralizados por `sanitizeDelimiters()`. Links externos filtrados por `SafeExternalLink.tsx` (allowlist HTTPS em 3 níveis, política *Zero-Ad*, remoção de `utm_*`/`ref`, `rel="noopener noreferrer"`). **Zero upload de arquivos ou imagens na interface pública** (`cameraAndPrintInput: false`), eliminando vetores de malware, arquivos polyglot e *prompt injection* visual em contexto financeiro. | `src/lib/llm/prompt.ts`, `src/lib/security/safeUrl.ts`, `src/components/SafeExternalLink.tsx`, `src/lib/features.ts` | **Aprovado** |
| **5. Governança de Licenças & CI/CD** | Auditoria automatizada (`npm run check:licenses`) confirma **0 licenças copyleft** (GPL/LGPL/AGPL) em todas as dependências transitivas (`sharp` neutralizada via stub MIT em `stubs/sharp/` + `images.unoptimized: true`; Python usa `pypdf` BSD-3-Clause). Pipeline `.github/workflows/ci.yml` bloqueia deploys com erro de lint, tipo, teste ou licença antes de chegar à Vercel. | `scripts/check-licenses.ts`, `stubs/sharp/`, `next.config.ts`, `.github/workflows/ci.yml` | **Aprovado** |

---

## Headers HTTP de Segurança (`next.config.ts`)

- `poweredByHeader: false` (remove `X-Powered-By` para não expor a stack)
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (HSTS ponta a ponta)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), geolocation=(), payment=(), usb=(), microphone=(self)` (bloqueia câmera/upload/geolocalização no navegador)
- `Content-Security-Policy` restritiva (`default-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, com liberação exclusiva dos domínios oficiais do VLibras Gov.br).
- **Credenciais em cabeçalho + comparação segura:** `LLM_API_KEY` enviada exclusivamente via header `x-goog-api-key` (nunca em query string `?key=`), erros sanitizados contra vazamento de token e autenticação administrativa em `/api/queue` via `crypto.timingSafeEqual`.

---

## Comandos Reprodutíveis de Verificação

```powershell
npm run check:licenses
npm run typecheck
npm test
npm run eval:ablation && npm run eval:official
npm run build
```
