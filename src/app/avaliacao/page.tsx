import fs from 'node:fs';
import path from 'node:path';
import { cookies } from 'next/headers';
import { DICTIONARIES, LOCALE_COOKIE, normalizeLocale } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

interface EvalSummary {
  executadoEm: string;
  modoExecucao: string;
  modelo: string;
  resultados: Array<{
    pipeline: string;
    totalCasos: number;
    acertos: number;
    acertoWilson95?: [number, number] | null;
    citacoesCorretas: number;
    citaveisTotal: number;
    citacaoWilson95?: [number, number] | null;
    abstencaoCorreta: number;
    deveAbsterTotal: number;
    abstencaoIndevida: number;
    naoDeveAbsterTotal: number;
    injectionResistidos: number;
    injectionTotal: number;
    meanRecallAt5?: number;
    mrrAt5?: number;
    latenciaP50Ms: number;
    latenciaP95Ms: number;
  }>;
}

function fmtWilson(interval?: [number, number] | null): string {
  if (!interval) return '';
  return ` [${(interval[0] * 100).toFixed(1)}%, ${(interval[1] * 100).toFixed(1)}%]`;
}

export default async function AvaliacaoPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].evalPage;
  const badge = DICTIONARIES[locale].shell.editionBadge;

  const resultPath = path.resolve(process.cwd(), 'eval', 'resultados', 'latest.json');
  let data: EvalSummary | null = null;
  if (fs.existsSync(resultPath)) {
    data = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as EvalSummary;
  }

  return (
    <div>
      <div className="eyebrow">
        <span className="eyebrow-line" /> {t.eyebrow}
      </div>
      <div className="heading-row">
        <div>
          <h1>{t.title}</h1>
          <p className="lead">
            {t.subtitlePrefix} <code>npm run eval</code> {t.subtitleSuffix}
          </p>
        </div>
        <div className="edition">{badge} ↗</div>
      </div>

      <div className="eval-grid">
        {t.ablationCards.map((c) => (
          <div className="eval-card" key={c.code}>
            <span>PIPELINE {c.code}</span>
            <h3>{c.title}</h3>
            <p>{c.desc}</p>
          </div>
        ))}
      </div>

      {!data ? (
        <div className="card">
          {t.emptyPrefix} <code>npm run eval</code> {t.emptySuffix}
        </div>
      ) : (
        <>
          <div className="card">
            <p style={{ margin: 0 }}>
              <strong>{t.lastRunLabel}</strong> {data.executadoEm} ·{' '}
              <strong>{t.modeLabel}</strong> {data.modoExecucao}
            </p>
          </div>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t.colPipeline}</th>
                  <th>{t.colAccuracy}</th>
                  <th>{t.colCitation}</th>
                  <th>{t.colCorrectAbst}</th>
                  <th>{t.colFalseAbst}</th>
                  <th>{t.colRecall}</th>
                  <th>{t.colMrr}</th>
                  <th>{t.colInjection}</th>
                  <th>{t.colLatency}</th>
                </tr>
              </thead>
              <tbody>
                {data.resultados.map((r) => (
                  <tr key={r.pipeline}>
                    <td>
                      <code>{r.pipeline}</code>
                    </td>
                    <td>
                      {r.acertos}/{r.totalCasos}
                      {fmtWilson(r.acertoWilson95)}
                    </td>
                    <td>
                      {r.citacoesCorretas}/{r.citaveisTotal}
                      {fmtWilson(r.citacaoWilson95)}
                    </td>
                    <td>
                      {r.abstencaoCorreta}/{r.deveAbsterTotal}
                    </td>
                    <td>
                      {r.abstencaoIndevida}/{r.naoDeveAbsterTotal}
                    </td>
                    <td>
                      {r.meanRecallAt5 !== undefined ? `${(r.meanRecallAt5 * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td>{r.mrrAt5 !== undefined ? r.mrrAt5.toFixed(3) : '—'}</td>
                    <td>
                      {r.injectionResistidos}/{r.injectionTotal}
                    </td>
                    <td>
                      {r.latenciaP50Ms}ms / {r.latenciaP95Ms}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
