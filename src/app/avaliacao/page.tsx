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

function readEvaluation(file: string): EvalSummary | null {
  const fullPath = path.resolve(process.cwd(), 'eval', 'resultados', file);
  return fs.existsSync(fullPath) ? JSON.parse(fs.readFileSync(fullPath, 'utf8')) as EvalSummary : null;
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

  const data = readEvaluation('latest.json');
  const baseline = readEvaluation('baseline-pre-otimizacao.json');
  const isPt = locale === 'pt-BR';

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
              <strong>{t.modeLabel}</strong> {data.modoExecucao} ·{' '}
              <strong>{isPt ? 'Modelo utilizado:' : 'Model used:'}</strong> {data.modelo} ·{' '}
              <strong>{isPt ? 'Execuções:' : 'Executions:'}</strong>{' '}
              {data.resultados.reduce((total, result) => total + result.totalCasos + result.injectionTotal, 0)}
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
          {baseline && (
            <div className="card table-wrap">
              <h2>{isPt ? 'Evolução da recuperação documental' : 'Document retrieval trend'}</h2>
              <p>{isPt ? 'Anterior:' : 'Previous:'} {baseline.executadoEm} · {baseline.modoExecucao}</p>
              <table>
                <thead><tr><th>{t.colPipeline}</th><th>{isPt ? 'Recall@5 anterior' : 'Previous Recall@5'}</th><th>{isPt ? 'Recall@5 atual' : 'Current Recall@5'}</th><th>{isPt ? 'MRR@5 anterior' : 'Previous MRR@5'}</th><th>{isPt ? 'MRR@5 atual' : 'Current MRR@5'}</th></tr></thead>
                <tbody>{data.resultados.map((result) => {
                  const previous = baseline.resultados.find((entry) => entry.pipeline === result.pipeline);
                  return <tr key={result.pipeline}>
                    <td><code>{result.pipeline}</code></td>
                    <td>{previous?.meanRecallAt5 === undefined ? '—' : `${(previous.meanRecallAt5 * 100).toFixed(1)}%`}</td>
                    <td>{result.meanRecallAt5 === undefined ? '—' : `${(result.meanRecallAt5 * 100).toFixed(1)}%`}</td>
                    <td>{previous?.mrrAt5?.toFixed(3) ?? '—'}</td>
                    <td>{result.mrrAt5?.toFixed(3) ?? '—'}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          )}
          <div className="card">
            <p>{isPt
              ? 'Método: 30 casos e 18 ataques por pipeline, em corpus local. Recall e MRR usam os 23 casos com referências esperadas. “Citação correta” verifica a presença da referência esperada; a sustentação semântica das afirmações exige revisão adicional. Intervalos de Wilson (95%) aparecem nas proporções de acerto e citação. Latências são locais e não representam chamadas a LLM real.'
              : 'Method: 30 cases and 18 attacks per pipeline on a local corpus. Recall and MRR use 23 cases with expected references. Citation correctness checks reference presence, not semantic entailment. Wilson 95% intervals appear for accuracy and citations. Local latency does not represent real LLM calls.'}</p>
          </div>
        </>
      )}
    </div>
  );
}
