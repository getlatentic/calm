"""The crossed mixed model behind the condition contrasts the dissertation reports.

The declared test reduces every score to six paired lesson differences. That estimator
cannot see the rater term it averages over. This fits all observations at once, crossed by
rater, lesson, objective and pack with a further rater-by-condition term, so the rater
variance is estimated and a condition effect arrives with an interval.

Two traps live in this fit, and each has produced numbers that looked publishable and
were not.

The first is the pack key. ``internal_packet_id`` carries a ``-c1``/``-c2`` copy suffix
that distinguishes the two raters' copies of one pack. Grouping on it splits every pack in
two, collapses the pack term to near zero and pushes that variance into the rater and
objective terms. The pack random effect must group both ratings of a pack together.

The second is convergence. The design is near-singular -- several variance terms sit close
to zero -- so the likelihood surface is flat enough for an optimiser to stop on a ledge and
report from there. On the lesson-context endpoint two optimisers reach -443.22 while two
stop short, one of them 11.6 units away with an interval a fifth wider and a variance
decomposition that inverts the ordering of the terms. Every fit here is therefore attempted
under several optimisers and the converged one with the highest log-likelihood wins; if
none converges it raises rather than returning a number that reads as fine.

Run with::

    uv run python -m experiments.human_rating.mixed_model ratings.xlsx
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

#: Tried in order; the converged fit with the highest log-likelihood is the one reported.
OPTIMISERS: tuple[str, ...] = ("powell", "cg", "lbfgs", "bfgs")

#: Crossed variance components. ``packet`` keys on the pack, not on a rater's copy of it.
VARIANCE_COMPONENTS: dict[str, str] = {
    "rater": "0 + C(rater)",
    "lesson": "0 + C(lesson)",
    "objective": "0 + C(objective)",
    "packet": "0 + C(packet)",
    "rater_by_condition": "0 + C(rater_condition)",
}

#: The criterion column is an index into the printed order of the Part 1 instrument.
LESSON_CONTEXT_CRITERION = 2

_Z_TWO_SIDED = 1.9600
_Z_ONE_SIDED = 1.6449
_Z_POWER = {0.80: 0.8416, 0.90: 1.2816}


class ConvergenceError(RuntimeError):
    """No optimiser reached a converged solution, so no interval is reportable."""


@dataclass(frozen=True)
class Contrast:
    """One condition against the C0 baseline."""

    condition: str
    estimate: float
    low: float
    high: float
    p_value: float
    standard_error: float


@dataclass(frozen=True)
class Fit:
    """A converged fit, with everything the dissertation quotes from it."""

    label: str
    observations: int
    optimiser: str
    log_likelihood: float
    shares: dict[str, float]
    contrasts: list[Contrast]

    def contrast(self, condition: str) -> Contrast:
        for item in self.contrasts:
            if item.condition == condition:
                return item
        raise KeyError(f"no contrast for {condition}")


def scores(path: Path) -> Any:
    """The H1 scores with the keys the model groups on."""
    import openpyxl
    import pandas as pd

    page = openpyxl.load_workbook(path, read_only=True, data_only=True)["H1 scores"]
    rows = list(page.iter_rows(values_only=True))
    frame = pd.DataFrame(rows[1:], columns=[str(head) for head in rows[0]])
    frame = frame[frame["score"].notna()].copy()
    frame["score"] = frame["score"].astype(float)
    frame["objective"] = frame["lesson"] + "/" + frame["lesson_objective_id"].astype(str)
    frame["rater_condition"] = frame["rater"] + ":" + frame["condition"]
    frame["packet"] = frame["internal_packet_id"].str.replace(r"-c\d+$", "", regex=True)
    frame["one"] = 1
    return frame


def fit_crossed(data: Any, formula: str, label: str) -> Fit:
    """Fit under every optimiser and keep the converged solution that fits best."""
    import numpy as np
    import statsmodels.formula.api as smf

    reached = []
    for optimiser in OPTIMISERS:
        model = smf.mixedlm(
            formula, data, groups=data["one"], re_formula="0", vc_formula=VARIANCE_COMPONENTS
        )
        try:
            result = model.fit(reml=True, method=optimiser)
        except np.linalg.LinAlgError:
            # A flat surface can send one optimiser into a singular Hessian while the
            # others land cleanly. One failure is not the fit failing.
            continue
        if result.converged:
            reached.append((result.llf, optimiser, model, result))

    if not reached:
        raise ConvergenceError(
            f"{label}: none of {', '.join(OPTIMISERS)} converged on {len(data)} observations"
        )

    log_likelihood, optimiser, model, result = max(reached, key=lambda found: found[0])
    return Fit(
        label=label,
        observations=len(data),
        optimiser=optimiser,
        log_likelihood=log_likelihood,
        shares=_shares(model, result),
        contrasts=_contrasts(result),
    )


def _shares(model: Any, result: Any) -> dict[str, float]:
    """Each variance component as a share of the total, residual included."""
    parts = dict(zip(model.exog_vc.names, (float(v) for v in result.vcomp), strict=True))
    parts["residual"] = float(result.scale)
    total = sum(parts.values())
    return {name: value / total for name, value in parts.items()}


def _contrasts(result: Any) -> list[Contrast]:
    interval = result.conf_int()
    return [
        Contrast(
            condition=name.split("T.")[-1].rstrip("]"),
            estimate=float(result.params[name]),
            low=float(interval.loc[name][0]),
            high=float(interval.loc[name][1]),
            p_value=float(result.pvalues[name]),
            standard_error=float(result.bse[name]),
        )
        for name in result.params.index
        if name.startswith("C(condition)") and ":" not in name
    ]


def minimum_detectable_effect(
    standard_error: float, *, power: float = 0.80, one_sided: bool = False
) -> float:
    """The smallest effect this design could separate from zero, in scale points."""
    alpha = _Z_ONE_SIDED if one_sided else _Z_TWO_SIDED
    return (alpha + _Z_POWER[power]) * standard_error


def secondary(data: Any) -> Fit:
    """All three criteria pooled, with criterion carried as a fixed effect."""
    return fit_crossed(data, "score ~ C(condition) + C(criterion)", "secondary pooled measure")


def primary(data: Any) -> Fit:
    """Lesson-context alignment alone, which is the dissertation's primary endpoint."""
    endpoint = data[data["criterion"] == LESSON_CONTEXT_CRITERION]
    return fit_crossed(endpoint, "score ~ C(condition)", "primary endpoint")


def report(path: Path) -> None:
    data = scores(path)
    print(f"═══ {len(data)} human scores from {path.name}, {data['packet'].nunique()} packs ═══")

    for fit in (secondary(data), primary(data)):
        print(f"\n── {fit.label}: {fit.observations} observations ──")
        print(f"   {fit.optimiser}, log-likelihood {fit.log_likelihood:.2f}")
        for name, share in sorted(fit.shares.items(), key=lambda part: -part[1]):
            print(f"   {name:22s} {share:6.1%}")
        for item in fit.contrasts:
            print(
                f"   {item.condition} − C0 = {item.estimate:+.3f}"
                f"   95% CI [{item.low:+.3f}, {item.high:+.3f}]   p = {item.p_value:.3f}"
            )
        error = fit.contrast("C3").standard_error
        print(f"   SE of C3 − C0 {error:.4f}")
        print(f"   minimum detectable effect {minimum_detectable_effect(error):.2f} scale points")
        print(f"   one-sided {minimum_detectable_effect(error, one_sided=True):.2f}")


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    report(Path(sys.argv[1]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
