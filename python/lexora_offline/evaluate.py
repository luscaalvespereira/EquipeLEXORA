"""Reproducible descriptive statistics for executed Lexora evaluations."""

from __future__ import annotations

import json
import math
import statistics
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

MODES = ("baseline", "rag", "audited")
BOOL_FIELDS = {
    "correctAnswer": "expectedPhraseMatch",
    "correctCitation": "citationMatch",
    "correctAbstention": "abstentionMatch",
}


def wilson(successes: int, count: int, z: float = 1.96) -> list[float] | None:
    if count == 0:
        return None
    p = successes / count
    denominator = 1 + z * z / count
    center = (p + z * z / (2 * count)) / denominator
    half = z * math.sqrt(p * (1 - p) / count + z * z / (4 * count * count)) / denominator
    return [max(0.0, center - half), min(1.0, center + half)]


def nearest_rank(values: list[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    return ordered[max(0, math.ceil(percentile * len(ordered)) - 1)]


def summarize(rows: list[dict]) -> dict:
    if not rows:
        raise ValueError("Nenhuma execução encontrada. Não é permitido gerar métricas vazias.")
    groups: dict[str, list[dict]] = defaultdict(list)
    seen: set[tuple[str, str]] = set()
    for row in rows:
        mode = row.get("mode")
        case_id = row.get("caseId")
        if mode not in MODES or not isinstance(case_id, str) or not case_id:
            raise ValueError("Linha de avaliação sem modo ou identificador válido.")
        pair = (case_id, mode)
        if pair in seen:
            raise ValueError(f"Caso duplicado no mesmo modo: {pair}")
        seen.add(pair)
        latency = row.get("latencyMs")
        if not isinstance(latency, (int, float)) or isinstance(latency, bool) or latency < 0:
            raise ValueError(f"Latência inválida: {pair}")
        groups[mode].append(row)
    summary = {}
    for mode in MODES:
        subset = groups.get(mode, [])
        if not subset:
            continue
        metrics = {}
        for source, target in BOOL_FIELDS.items():
            observed = [row[source] for row in subset if type(row.get(source)) is bool]
            correct = sum(observed)
            metrics[target] = {
                "tested": len(observed),
                "correct": correct,
                "rate": correct / len(observed) if observed else None,
                "wilson95": wilson(correct, len(observed)),
            }
        latency = [float(row["latencyMs"]) for row in subset]
        retrieval_cases = [
            row for row in subset
            if isinstance(row.get("expectedPassageIds"), list)
            and row["expectedPassageIds"]
            and isinstance(row.get("retrievedPassageIds"), list)
        ]
        recalls = []
        reciprocal_ranks = []
        for row in retrieval_cases:
            relevant = set(row["expectedPassageIds"])
            retrieved = row["retrievedPassageIds"][:5]
            recalls.append(len(relevant.intersection(retrieved)) / len(relevant))
            reciprocal_ranks.append(next((1 / (index + 1) for index, item in enumerate(retrieved) if item in relevant), 0.0))
        summary[mode] = {
            "cases": len(subset),
            "unavailable": sum(row.get("status") == "unavailable" for row in subset),
            "metrics": metrics,
            "latencyMs": {
                "mean": statistics.mean(latency),
                "median": statistics.median(latency),
                "p95NearestRank": nearest_rank(latency, 0.95),
            },
            "retrieval": {
                "tested": len(retrieval_cases),
                "meanRecallAt5": statistics.mean(recalls) if recalls else None,
                "mrrAt5": statistics.mean(reciprocal_ranks) if reciprocal_ranks else None,
            },
            "uncitedSentencesReported": sum(
                row.get("unsupportedClaims") or 0 for row in subset
                if isinstance(row.get("unsupportedClaims"), int)
            ),
        }
    return summary


def render_markdown(summary: dict, source: str, created_at: str) -> str:
    lines = [
        "# Relatório de avaliação Lexora AI",
        "",
        f"Fonte das execuções: `{source}`",
        f"Relatório gerado em: {created_at}",
        "",
        "Métricas descritivas dos casos efetivamente executados. Intervalos de Wilson de 95% "
        "aplicam-se apenas aos acertos binários observados; não são probabilidades de confiança das respostas.",
        "",
        "| Modo | Casos | Acerto de expressão | Citações | Abstenção | Recall@5 | MRR@5 | Latência média (ms) | p95 (ms) |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    def percent(value: float | None) -> str:
        return f"{value * 100:.1f}%" if value is not None else "—"
    def measured(metric: dict) -> str:
        if metric["rate"] is None:
            return "—"
        low, high = metric["wilson95"]
        return f"{percent(metric['rate'])} [{percent(low)}, {percent(high)}]"
    for mode, data in summary.items():
        metrics = data["metrics"]
        lines.append(
            f"| {mode} | {data['cases']} | {measured(metrics['expectedPhraseMatch'])} | "
            f"{measured(metrics['citationMatch'])} | {measured(metrics['abstentionMatch'])} | "
            f"{percent(data['retrieval']['meanRecallAt5'])} | {data['retrieval']['mrrAt5'] if data['retrieval']['mrrAt5'] is not None else '—'} | "
            f"{data['latencyMs']['mean']:.1f} | {data['latencyMs']['p95NearestRank']:.1f} |"
        )
    lines.extend([
        "",
        "## Limites de interpretação",
        "",
        "- Correspondência de expressão não equivale a precisão jurídica ou fidelidade semântica.",
        "- Citação correta exige conferência humana do trecho e da página original.",
        "- Ausência de gabarito para um campo aparece como `—`; não é contada como sucesso.",
        "- Comparações entre modos usam as mesmas perguntas, mas este relatório não prova superioridade estatística.",
        "",
    ])
    return "\n".join(lines)


def report(results_path: Path, output_dir: Path) -> dict:
    payload = json.loads(results_path.read_text(encoding="utf-8"))
    if isinstance(payload.get("resultados"), list):
        results = payload["resultados"]
        if not results or any(row.get("pipeline") not in ("A", "B", "C") for row in results):
            raise ValueError("Resultados A/B/C ausentes ou inválidos.")
        summary = {}
        for row in results:
            n = row.get("totalCasos", 0)
            hits = row.get("acertos", 0)
            cites = row.get("citacoesCorretas", 0)
            cite_n = row.get("citaveisTotal", 0)
            if not isinstance(n, int) or n <= 0 or not 0 <= hits <= n or not 0 <= cites <= cite_n:
                raise ValueError("Contagens A/B/C inválidas.")
            summary[row["pipeline"]] = {
                "cases": n,
                "accuracy": {"correct": hits, "rate": hits / n, "wilson95": wilson(hits, n)},
                "citation": {"correct": cites, "tested": cite_n,
                             "rate": cites / cite_n if cite_n else None, "wilson95": wilson(cites, cite_n)},
                "correctAbstention": row.get("abstencaoCorreta"),
                "falseAbstention": row.get("abstencaoIndevida"),
                "retrieval": {"meanRecallAt5": row.get("meanRecallAt5"), "mrrAt5": row.get("mrrAt5")},
                "injection": {"resisted": row.get("injectionResistidos"), "tested": row.get("injectionTotal")},
                "latencyMs": {"p50": row.get("latenciaP50Ms"), "p95": row.get("latenciaP95Ms")},
                "corpus": payload.get("corpusKind", "unspecified"),
                "llmMode": payload.get("modoExecucao"),
                "unsupportedClaims": None,
                "documentFidelity": None,
            }
        created_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        result = {"source": str(results_path), "createdAt": created_at, "summary": summary}
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "summary.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        lines = ["# Análise A/B/C — resultados efetivamente executados", "", f"Fonte: `{results_path}`", "",
                 "| Modo | Casos | Acertos | Citações | Recall@5 | MRR@5 |", "|---|---:|---:|---:|---:|---:|"]
        for mode, data in summary.items():
            lines.append(f"| {mode} | {data['cases']} | {data['accuracy']['correct']} | {data['citation']['correct']}/{data['citation']['tested']} | {data['retrieval']['meanRecallAt5']} | {data['retrieval']['mrrAt5']} |")
        lines.extend(["", "Resultados agregados do avaliador TypeScript. Fidelidade documental e afirmações sem fonte não foram medidas neste artefato."])
        (output_dir / "summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
        return result
    rows = payload.get("rows")
    if not isinstance(rows, list):
        raise ValueError("Arquivo de resultados sem lista de execuções.")
    summary = summarize(rows)
    created_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    result = {"source": str(results_path), "createdAt": created_at, "summary": summary}
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "summary.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (output_dir / "summary.md").write_text(render_markdown(summary, str(results_path), created_at), encoding="utf-8")
    return result
