import fs from 'node:fs';
import path from 'node:path';
import { computeMrrAtK, computeRecallAtK, nearestRankPercentile } from '../src/lib/metrics';
import { runPipeline } from '../src/lib/pipeline';

interface DevCase { id: string; question: string; sourceRefs: string[]; referenceAnswer: string; criteria: string[]; exceptions: string }

async function main() {
  const file = JSON.parse(fs.readFileSync(path.resolve('eval/official-dev-cases.json'), 'utf8')) as { cases: DevCase[] };
  const rows = [];
  for (const item of file.cases) {
    const result = await runPipeline({ pergunta: item.question, skipLog: true, pipelineOverride: 'C' });
    const retrieved = result.painelPorque.itensRecuperados.map((r) => r.ref);
    const cited = result.citacoes.map((c) => c.ref);
    rows.push({ id: item.id, sourceRefs: item.sourceRefs, retrievedRefs: retrieved, citedRefs: cited,
      citationCoverage: item.sourceRefs.length ? item.sourceRefs.some((ref) => cited.includes(ref)) : null,
      recallAt5: item.sourceRefs.length ? computeRecallAtK(item.sourceRefs, retrieved) : null,
      mrrAt5: item.sourceRefs.length ? computeMrrAtK(item.sourceRefs, retrieved) : null,
      abstained: result.encaminharHumano, latencyMs: result.painelPorque.latenciaMs,
      correctAnswer: null, documentFidelity: null, unsupportedClaims: null });
  }
  const measurable = rows.filter((row) => row.recallAt5 !== null);
  const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const report = { executedAt: new Date().toISOString(), corpusKind: 'official', mode: 'deterministic',
    validationSet: 'development', independentValidation: false, totalCases: rows.length,
    citationCoverage: `${rows.filter((row) => row.citationCoverage).length}/${measurable.length}`,
    meanRecallAt5: average(measurable.map((row) => row.recallAt5!)),
    mrrAt5: average(measurable.map((row) => row.mrrAt5!)),
    latencyP50Ms: nearestRankPercentile(rows.map((row) => row.latencyMs), 0.5),
    latencyP95Ms: nearestRankPercentile(rows.map((row) => row.latencyMs), 0.95), rows };
  const dest = path.resolve('eval/resultados/official-latest.json');
  fs.writeFileSync(dest, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({ totalCases: report.totalCases, citationCoverage: report.citationCoverage,
    meanRecallAt5: report.meanRecallAt5, mrrAt5: report.mrrAt5,
    latencyP50Ms: report.latencyP50Ms, latencyP95Ms: report.latencyP95Ms }));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
