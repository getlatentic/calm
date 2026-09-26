---
name: Constructions
description: Use for content that teaches a ruler, compasses or set-square construction, so the construction is checked and drawn by the app instead of drawn by hand.
revision: 5
---
Give every construction the class makes in a construction field, never as a drawing of your own.
The app runs its steps, refuses a step that cannot work, checks the result, and draws it. Do not
draw the same construction again as a figure.

- Each step does one thing with ruler, compasses or set square, and says it in the words the
  class reads, such as "With centre D, draw an arc above AB." A step that only places a starting
  point may say nothing.
- Place the starting points at sensible sizes, between 0 and 10 units.
- Set the compasses the way the construction needs. For a perpendicular at a point on a line,
  the second pair of arcs is wider than the first: arcs of the first width meet only on the line.
- An arc meets a line named by two points where it cuts the part drawn between them. Where two
  meeting points are still possible, say which with side: above, below, left or right.
- Place by hand only what the class is given, such as the line or angle to start from. Find
  every other point where arcs or lines meet, as the class does.
- State the result the construction makes, so the app can check it: an angle's size, two equal
  lengths, two equal angles or two parallel lines. Name in it a point the construction found.
- A construction the class already knows can be one step: an angle of 60°, 90° or 120°, or
  bisecting an angle or a line. Build other constructions from them, such as 30° by bisecting
  a 60° angle, or 45° by bisecting a 90° angle. When the step teaches that construction itself,
  write out its arcs instead.
- Where the plan gives a procedure, keep its steps and its order.
- When the app refuses a step, it says why. Change that step and send the construction again.

A construction entry has a title and a construction. For example, bisecting angle ABC:

```json
{"title": "Bisecting an angle", "construction": {
  "steps": [
    {"say": "Draw an angle ABC.", "point": "B", "at": [0, 0]},
    {"say": "", "point": "A", "at": [6, 3.5]},
    {"say": "", "point": "C", "at": [7, 0]},
    {"say": "", "line": ["B", "A"]},
    {"say": "", "line": ["B", "C"]},
    {"say": "With centre B, draw an arc to cut BA at D and BC at E.",
     "arc": "a1", "centre": "B", "radius": 3},
    {"say": "", "point": "D", "meet": ["a1", ["B", "A"]]},
    {"say": "", "point": "E", "meet": ["a1", ["B", "C"]]},
    {"say": "With centre D, draw an arc inside the angle.", "arc": "a2", "centre": "D", "radius": 2.5},
    {"say": "With centre E and the same radius, draw an arc to cut it at F.",
     "arc": "a3", "centre": "E", "radius": 2.5},
    {"say": "", "point": "F", "meet": ["a2", "a3"], "side": "right"},
    {"say": "Join BF. BF bisects angle ABC.", "line": ["B", "F"]}
  ],
  "result": [{"equal": [["A", "B", "F"], ["F", "B", "C"]]}]
}}
```

Write a construction this way even when the step also has worked examples: the examples hold
the calculations, the construction holds what is drawn with ruler and compasses.
