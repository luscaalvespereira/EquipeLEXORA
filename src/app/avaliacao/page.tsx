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
    citacoesCorretas: number;
    citaveisTotal: number;
    abstencaoCorreta: number;
    deveAbsterTotal: number;
    abstencaoIndevida: number;
    naoDeveAbsterTotal: number;
    injectionResistidos: number;
    injectionTotal: number;
    latenciaP50Ms: number;
    latenciaP95Ms: number;
  }>;
}

export default async function AvaliacaoPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE)?.value);
  const t = DICTIONARIES[locale].evalPage;

  const resultPath = path.resolve(process.cwd(), 'eval', 'resultados', 'latest.json');
  let data: EvalSummary | null = null;
  if (fs.existsSync(resultPath)) {
    data = JSON.parse(fs.readFileSync(resultPath, 'utf8')) as EvalSummary;
  }

  return (
    <div>
      <h1>{t.title}</h1>
      <p>
        {t.subtitlePrefix} <code>npm run eval</code> {t.subtitleSuffix}
      </p>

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
                    </td>
                    <td>
                      {r.citacoesCorretas}/{r.citaveisTotal}
                    </td>
                    <td>
                      {r.abstencaoCorreta}/{r.deveAbsterTotal}
                    </td>
                    <td>
                      {r.abstencaoIndevida}/{r.naoDeveAbsterTotal}
                    </td>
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
