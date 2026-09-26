"""Constructions are run to check them and drawn from where their steps put everything."""

from __future__ import annotations

import pytest

from app.domains.artefacts.core.domain.construction.field import construct
from app.domains.artefacts.core.domain.part_fields import PartInvalidError
from app.domains.artefacts.core.domain.parts import PartSchema
from app.shared.tikz_svg import tikz_available, tikz_problem

LINE = [
    {"say": "Draw a straight line AB.", "point": "A", "at": [0, 0]},
    {"say": "", "point": "B", "at": [8, 0]},
    {"say": "", "line": ["A", "B"]},
    {"say": "Mark C on AB.", "point": "C", "on": ["A", "B"]},
    {
        "say": "With centre C, draw an arc to cut AB at D and E.",
        "arc": "a1",
        "centre": "C",
        "radius": 2,
    },
    {"say": "", "point": "D", "meet": ["a1", ["A", "B"]], "side": "left"},
    {"say": "", "point": "E", "meet": ["a1", ["A", "B"]], "side": "right"},
]


def _right_angle(radius: object) -> list[dict[str, object]]:
    return [
        *LINE,
        {
            "say": "With centre D, draw an arc above AB.",
            "arc": "a2",
            "centre": "D",
            "radius": radius,
        },
        {
            "say": "With centre E and the same radius, cut it at F.",
            "arc": "a3",
            "centre": "E",
            "radius": radius,
        },
        {"say": "", "point": "F", "meet": ["a2", "a3"], "side": "above"},
        {"say": "Join CF.", "line": ["C", "F"]},
    ]


def test_a_construction_that_works_is_stored_with_its_procedure_and_drawing() -> None:
    stored, wrong = construct(
        {"steps": _right_angle(3), "result": [{"angle": ["F", "C", "B"], "is": 90}]}
    )

    assert wrong == []
    assert stored["procedure"][0] == "Draw a straight line AB."
    assert "\\begin{tikzpicture}" in str(stored["drawing"])
    assert "arc[start angle=" in str(stored["drawing"])


def test_arcs_that_meet_only_on_the_line_are_refused_with_the_reason() -> None:
    _stored, wrong = construct({"steps": _right_angle(["D", "C"]), "result": []})

    assert wrong == [
        "step 10: a2 and a3 meet only at C, which is already there: open the compasses wider"
    ]


@pytest.mark.parametrize(
    ("result", "problem"),
    [
        ([{"angle": ["F", "C", "B"], "is": 60}], "angle FCB is 90.0°, not 60°"),
        ([{"equal": [["D", "C"], ["C", "F"]]}], "not equal"),
        ([{"angle": ["F", "Z", "B"], "is": 90}], "there is no point Z yet"),
    ],
)
def test_a_result_the_construction_does_not_make_is_refused(
    result: list[dict[str, object]], problem: str
) -> None:
    _stored, wrong = construct({"steps": _right_angle(3), "result": result})

    assert len(wrong) == 1 and problem in wrong[0]


def test_a_construction_must_state_the_result_it_makes() -> None:
    _stored, wrong = construct({"steps": _right_angle(3), "result": []})

    assert wrong == ["state the result the construction makes, so it can be checked"]


ANGLE = [
    {"say": "Draw an angle ABC.", "point": "B", "at": [0, 0]},
    {"say": "", "point": "A", "at": [1, 4]},
    {"say": "", "point": "C", "at": [4, 0]},
    {"say": "With centre B, cut BA at D and BC at E.", "arc": "a1", "centre": "B", "radius": 2},
    {"say": "", "point": "D", "meet": ["a1", ["B", "A"]]},
    {"say": "", "point": "E", "meet": ["a1", ["B", "C"]]},
    {"say": "With centre D, draw an arc.", "arc": "a2", "centre": "D", "radius": 2},
    {"say": "With centre E, cut it at F.", "arc": "a3", "centre": "E", "radius": 2},
]


def test_an_arc_meets_a_line_where_it_cuts_the_part_drawn() -> None:
    steps = [*ANGLE, {"say": "", "point": "F", "meet": ["a2", "a3"], "side": "right"}]

    stored, wrong = construct(
        {
            "steps": [*steps, {"say": "Join BF.", "line": ["B", "F"]}],
            "result": [{"equal": [["A", "B", "F"], ["F", "B", "C"]]}],
        }
    )

    assert wrong == []
    assert "\\draw (0,0) -- (1,4);" in str(stored["drawing"])


@pytest.mark.parametrize(
    ("side", "problem"),
    [
        (None, "step 6: F can fall in two places: say which side, above or below"),
        ("left", "step 6: F: both meeting points are equally left; say above or below"),
    ],
)
def test_a_meeting_in_two_places_is_refused_with_the_sides_that_pick_one(
    side: str | None, problem: str
) -> None:
    arcs = [
        *LINE[:3],
        {"say": "", "arc": "a1", "centre": "A", "radius": 5},
        {"say": "", "arc": "a2", "centre": "B", "radius": 5},
    ]
    meet: dict[str, object] = {"say": "", "point": "F", "meet": ["a1", "a2"]}
    if side:
        meet["side"] = side

    _stored, wrong = construct({"steps": [*arcs, meet], "result": []})

    assert wrong == [problem]


def test_equal_angles_are_compared_and_a_length_is_not_an_angle() -> None:
    steps = [*ANGLE, {"say": "", "point": "F", "meet": ["a2", "a3"], "side": "right"}]

    _stored, wrong = construct(
        {
            "steps": steps,
            "result": [
                {"equal": [["A", "B", "E"], ["F", "B", "C"]]},
                {"equal": [["B", "F"], ["F", "B", "C"]]},
            ],
        }
    )

    assert wrong == [
        "the angles are 75.96 and 37.98, not equal",
        "compare a length with a length, or an angle with an angle",
    ]


def test_a_result_about_points_placed_by_hand_is_refused() -> None:
    steps = [
        *LINE[:3],
        {"say": "Mark C so that angle ABC is 45 degrees.", "point": "C", "at": [3, 3]},
    ]

    _stored, wrong = construct({"steps": steps, "result": [{"angle": ["C", "A", "B"], "is": 45}]})

    assert wrong == [
        "the result angle C, A, B rests only on points placed by hand: construct the point it "
        "is about with arcs or a set square, and name it"
    ]


def test_an_angle_of_a_set_size_placed_by_hand_is_refused() -> None:
    steps = [
        {"say": "Draw an angle ABC.", "point": "B", "at": [0, 0]},
        {"say": "", "point": "A", "at": [2, 3.4641016]},
        {"say": "", "point": "C", "at": [4, 0]},
        {"say": "", "line": ["B", "A"]},
        {"say": "", "line": ["B", "C"]},
        *ANGLE[3:],
        {"say": "", "point": "F", "meet": ["a2", "a3"], "side": "right"},
    ]

    _stored, wrong = construct({"steps": steps, "result": [{"angle": ["F", "B", "C"], "is": 30}]})

    assert wrong == [
        "angle ABC is exactly 60° only because of where its points were placed by hand: "
        "construct it with arcs, or if it is any angle, place the points elsewhere"
    ]


@pytest.mark.parametrize("say", ["Place A at (0, 0).", "Draw AB along the x-axis."])
def test_a_step_that_tells_the_class_the_app_s_coordinates_is_refused(say: str) -> None:
    steps = [{**LINE[0], "say": say}, *LINE[1:]]

    _stored, wrong = construct({"steps": steps, "result": [{"equal": [["C", "D"], ["C", "E"]]}]})

    assert wrong == [
        "step 1: say only what the class does; the coordinates and axes are for the app's drawing"
    ]


ARM = [
    {"say": "Draw a line BA.", "point": "B", "at": [0, 0]},
    {"say": "", "point": "A", "at": [6, 0]},
]


@pytest.mark.parametrize(
    ("size", "side", "result"),
    [
        (60, "above", [{"angle": ["C", "B", "A"], "is": 60}]),
        (90, "below", [{"angle": ["C", "B", "A"], "is": 90}]),
        (120, "above", [{"angle": ["C", "B", "A"], "is": 120}]),
    ],
)
def test_an_angle_the_class_knows_is_constructed_in_one_step(
    size: int, side: str, result: list[dict[str, object]]
) -> None:
    step = {"say": f"Construct an angle of {size}° at B.", "angle": size, "arm": ["B", "A"]}

    stored, wrong = construct(
        {"steps": [*ARM, {**step, "point": "C", "side": side}], "result": result}
    )

    assert wrong == []
    assert stored["procedure"] == ["Draw a line BA.", f"Construct an angle of {size}° at B."]
    assert str(stored["drawing"]).count("arc[start angle=") >= 3


@pytest.mark.parametrize(("size", "half"), [(60, 30), (90, 45)])
def test_an_angle_is_halved_by_bisecting_a_known_one(size: int, half: int) -> None:
    steps = [
        *ARM,
        {
            "say": f"Construct {size}° at B.",
            "angle": size,
            "arm": ["B", "A"],
            "point": "C",
            "side": "above",
        },
        {"say": "Bisect angle ABC.", "bisect": ["A", "B", "C"], "point": "F"},
    ]

    _stored, wrong = construct({"steps": steps, "result": [{"angle": ["F", "B", "A"], "is": half}]})

    assert wrong == []


def test_a_line_is_halved_by_bisecting_it() -> None:
    steps = [*ARM, {"say": "Bisect BA at M.", "bisect": ["B", "A"], "point": "M"}]

    stored, wrong = construct({"steps": steps, "result": [{"equal": [["B", "M"], ["M", "A"]]}]})

    assert wrong == []
    assert "\\draw (3,2.94) -- (3,-2.94);" in str(stored["drawing"])


@pytest.mark.parametrize(
    ("step", "problem"),
    [
        ({"angle": 75, "arm": ["B", "A"], "point": "C", "side": "above"}, "a 75° angle is not"),
        ({"angle": 60, "arm": ["B", "A"], "point": "C"}, "C can fall in two places"),
        ({"bisect": ["A", "B", "D"], "point": "F"}, "ABD is a straight angle"),
    ],
)
def test_a_known_construction_that_cannot_be_done_is_refused(
    step: dict[str, object], problem: str
) -> None:
    straight = {"say": "", "point": "D", "at": [-6, 0]}

    _stored, wrong = construct({"steps": [*ARM, straight, {"say": "", **step}], "result": []})

    assert len(wrong) == 1 and problem in wrong[0]


@pytest.mark.parametrize(
    ("radius", "problem"),
    [
        (1, "a2 and a3 do not meet: their centres are 4.0 apart and the radii add to 2.0"),
        ({"centre": "C"}, "a step does one of: point, arc, line"),
    ],
)
def test_a_step_that_cannot_be_done_says_what_to_change(radius: object, problem: str) -> None:
    steps = _right_angle(radius) if isinstance(radius, int) else [*LINE, {"say": "", **radius}]

    _stored, wrong = construct({"steps": steps, "result": []})

    assert len(wrong) == 1 and problem in wrong[0]


def test_an_angle_the_procedure_names_is_checked() -> None:
    steps = [
        *ARM,
        {"say": "", "angle": 60, "arm": ["B", "A"], "point": "C", "side": "above"},
        {"say": "Bisect angle ABC, giving a 45° angle.", "bisect": ["A", "B", "C"], "point": "F"},
    ]

    _stored, wrong = construct(
        {"steps": steps, "result": [{"equal": [["A", "B", "F"], ["F", "B", "C"]]}]}
    )

    assert wrong == [
        'the procedure says 45° but no result checks it: add a result such as {"angle": '
        '["A", "B", "C"], "is": 45} naming the angle it makes'
    ]


def test_a_result_that_rests_on_where_a_point_was_marked_is_refused() -> None:
    steps = [
        *ARM,
        {"say": "", "angle": 60, "arm": ["B", "A"], "point": "C", "side": "above"},
        {"say": "Mark D on BA and E on BC.", "point": "D", "on": ["B", "A"]},
        {"say": "", "point": "E", "on": ["B", "C"]},
        {"say": "With centre D, draw an arc.", "arc": "a1", "centre": "D", "radius": 3},
        {"say": "With centre E, cut it at F.", "arc": "a2", "centre": "E", "radius": 3},
        {"say": "", "point": "F", "meet": ["a1", "a2"], "side": "right"},
    ]

    _stored, wrong = construct({"steps": steps, "result": [{"angle": ["F", "B", "A"], "is": 30}]})

    assert [problem.split(" was")[0] for problem in wrong] == [
        "the result holds only because of where D",
        "the result holds only because of where E",
    ]


@pytest.mark.skipif(not tikz_available(), reason="TeX draws the figure")
def test_a_known_construction_draws() -> None:
    steps = [
        *ARM,
        {"say": "", "angle": 90, "arm": ["B", "A"], "point": "C", "side": "above"},
        {"say": "", "bisect": ["A", "B", "C"], "point": "F"},
    ]

    stored, _ = construct({"steps": steps, "result": []})

    assert tikz_problem(str(stored["drawing"])) is None


def test_a_step_said_twice_is_refused() -> None:
    steps = [*LINE[:2], {**LINE[2], "say": "Draw a straight line AB."}, *LINE[3:]]

    _stored, wrong = construct({"steps": steps, "result": [{"equal": [["C", "D"], ["C", "E"]]}]})

    assert wrong == ["step 3: it repeats step 1; say each step once"]


def test_a_line_a_construction_works_against_is_ruled() -> None:
    steps = [step for step in _right_angle(3) if step.get("line") != ["A", "B"]]

    stored, _ = construct({"steps": steps, "result": [{"angle": ["F", "C", "B"], "is": 90}]})

    assert "\\draw (0,0) -- (8,0);" in str(stored["drawing"])


def test_a_set_square_draws_a_parallel_through_a_point() -> None:
    steps = [
        *LINE[:3],
        {"say": "Mark P above AB.", "point": "P", "at": [3, 2.5]},
        {
            "say": "Slide the set square along the ruler to P and draw PQ.",
            "parallel": "PQ",
            "to": ["A", "B"],
            "through": "P",
        },
    ]

    _stored, wrong = construct({"steps": steps, "result": [{"parallel": [["A", "B"], "PQ"]}]})

    assert wrong == []


@pytest.mark.skipif(not tikz_available(), reason="TeX draws the figure")
def test_the_drawing_draws() -> None:
    stored, _ = construct({"steps": _right_angle(3), "result": []})

    assert tikz_problem(str(stored["drawing"])) is None


def test_a_construction_field_is_checked_and_its_drawing_found() -> None:
    schema = PartSchema.from_record(
        [{"name": "construction", "description": "The construction", "type": "construction"}]
    )

    right = [{"angle": ["F", "C", "B"], "is": 90}]
    stored = schema.validate({"construction": {"steps": _right_angle(3), "result": right}})

    assert [path for path, _ in schema.drawings(stored)] == ["construction.drawing"]
    with pytest.raises(PartInvalidError, match="construction: step 10: a2 and a3 meet only at C"):
        schema.validate({"construction": {"steps": _right_angle(["D", "C"]), "result": right}})
