"""One document per lesson: what each condition was given, what it wrote, what it scored.

The per-condition pages trace layers. This is the reader's view: C0's input and
the pack it produced, then C1's, then the rubric — so the difference between the
two conditions can be read off the page rather than inferred from a table.
"""

from __future__ import annotations

from html import escape

from .assemble import ConditionTrace
from .render import CSS, _fields, _section_html
from .scores import DIMENSIONS, LABELS, RunScores

REPORT_CSS = (
    CSS
    + """
h1 { font-size: 19pt; }
.cond { page-break-before: always; }
.cond h2 { font-size: 13pt; text-transform: none; letter-spacing: 0; border-bottom-width: 1.6pt; }
.cond h2 .tag { font: 600 9pt "SF Mono", Menlo, monospace; color: #666; margin-left: 3mm; }
h3.part { margin-top: 5mm; font-size: 10.5pt; color: #1a1a1a; }
.sub + .sub { margin-top: 0; }
.delta-pos { color: #1a6b2f; font-weight: 600; }
.delta-neg { color: #a11; font-weight: 600; }
.delta-zero { color: #777; }
td.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
"""
)


def _delta(value: float) -> str:
    klass = "delta-pos" if value > 0 else "delta-neg" if value < 0 else "delta-zero"
    return f'<span class="{klass}">{value:+.2f}</span>'


def _input_block(item: ConditionTrace) -> str:
    out = [
        '<h3 class="part">Input — what the model was sent</h3>',
        f'<p class="sub">Contract <span class="mono">{escape(item.contract)}</span>, declaring '
        f'<span class="mono">{escape(", ".join(item.input_fields))}</span>.</p>',
        "<h3>Lesson context — shared by every section</h3>",
        _fields(item.lesson_context),
    ]
    for index, unit in enumerate(item.units, start=1):
        out.append(
            f'<div class="unit"><h3>Objective {index} — {escape(unit.objective_text[:110])}</h3>'
        )
        out.append(_fields(unit.inputs.get("unit_context", {})))
        for key in item.input_fields:
            if key in ("lesson_context", "artefact_spec", "unit_context"):
                continue
            out.append(_fields({key: unit.inputs.get(key)}, (key,)))
        if unit.withheld:
            out.append(
                '<p class="note"><b>Withheld from this payload:</b> '
                f'<span class="mono">{escape(", ".join(unit.withheld))}</span>.</p>'
            )
        out.append("</div>")
    return "".join(out)


def _output_block(item: ConditionTrace, repeat: int) -> str:
    out = [f'<h3 class="part">Output — the pack it produced (draw {repeat})</h3>']
    for index, unit in enumerate(item.units, start=1):
        out.append(f'<div class="sec"><p class="sub">Objective {index}</p>')
        out.append(_section_html(unit.section))
        out.append("</div>")
    return "".join(out)


def _results_block(lesson: str, scores: RunScores, repeat: int, base: str, treat: str) -> str:
    base_draw, treat_draw = scores.draw(lesson, base, repeat), scores.draw(lesson, treat, repeat)
    base_mean, treat_mean = scores.cell_mean(lesson, base), scores.cell_mean(lesson, treat)
    draws = scores.draws_in(lesson, treat)
    passes = len(scores.passes)
    if not (base_draw and treat_draw and base_mean and treat_mean):
        return '<p class="sub">No judged scores for this lesson in this run.</p>'
    rows = ""
    for dim in DIMENSIONS:
        rows += (
            f"<tr><td>{escape(LABELS[dim])}</td>"
            f'<td class="n">{base_draw[dim]:.2f}</td><td class="n">{treat_draw[dim]:.2f}</td>'
            f'<td class="n">{_delta(treat_draw[dim] - base_draw[dim])}</td>'
            f'<td class="n">{_delta(treat_mean[dim] - base_mean[dim])}</td></tr>'
        )
    return (
        f'<p class="sub">Scores are 1–5, each the mean of {passes} judge pass(es) on the same '
        f"packet. The first three columns are the packs shown above (draw {repeat}); the last is "
        f"the lesson's mean over its {draws} draws per condition — the study's number.</p>"
        f"<table><tr><th>Rubric</th><th>{base}</th><th>{treat}</th>"
        f"<th>{treat} − {base}, shown packs</th>"
        f"<th>{treat} − {base}, mean of {draws} draws</th></tr>"
        f"{rows}</table>"
    )


def lesson_html(
    lesson: str,
    plan_title: str,
    traces: list[ConditionTrace],
    scores: RunScores | None,
    *,
    repeat: int,
    conditions: tuple[str, str] = ("C0", "C1"),
) -> str:
    by_code = {t.condition: t for t in traces}
    base, treat = conditions
    body = [
        f"<h1>{escape(lesson)} — {escape(plan_title)}</h1>",
        f'<p class="sub">Run <span class="mono">{escape(scores.run if scores else "?")}</span> · '
        f"conditions {base} and {treat} · the pack shown is draw {repeat} of each.</p>",
    ]
    for code in conditions:
        item = by_code[code]
        body.append(
            f'<div class="cond"><h2>{code}<span class="tag">{escape(item.intent)}</span></h2>'
        )
        body.append(_input_block(item))
        body.append(_output_block(item, repeat))
        body.append("</div>")
    body.append('<div class="cond"><h2>Result — per rubric dimension</h2>')
    body.append(
        _results_block(lesson, scores, repeat, base, treat)
        if scores
        else '<p class="sub">This run has no judged scores.</p>'
    )
    body.append("</div>")
    return f"<style>{REPORT_CSS}</style>" + "".join(body)
