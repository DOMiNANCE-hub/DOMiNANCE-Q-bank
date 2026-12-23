# Companions

`agents.js` decides which picture shows and how it moves. `data/agents.json` is the only file that names pictures. What they say and when is in `app.js` (Agent DMC), `cards.js` (Agent NOVA), `data/comments.json` and `data/nova.json`.

**To add or replace art:** put the files in `img/agents/<id>/`, name them in `data/agents.json`, and bump `CACHE` in `sw.js`. No other change is needed.

| Slot | Shown at | File size | Keep clear |
|---|---|---|---|
| `landing` | 104 × 126 px on phones (84 on very narrow ones), 140 × 170 on wide screens | 495 × 602 px | Face inside the middle 70% of the width and the top 55%. The figure stands on the bottom edge and may be cut by it |
| `reaction` | 52 px circle | 240 × 240 px | Face inside a centred circle of 200 px; corners are cut |

Transparent WebP, up to 60 KB for landing and 15 KB for reaction. All frames of one slot must share size, position and scale, so a blink does not jump.

Agent DMC is shown as the peregrine falcon in `img/agents/dmc/`, approved as a temporary look. It has the `idle` picture only, so every other state uses it. Agent NOX has no art yet and is not shown anywhere.

States: `idle` (required), `blink`, `glasses`, `arrive`, `approve`, `encourage`, `milestone`, `results`. A missing state uses `idle`. With no `idle`, or when a file fails, a name badge stands in the same space.

Rules in code: nothing in simulations, nothing before marking, nothing that moves during a question, all art hidden from screen readers, no movement with reduced motion, at most three blinks after a page opens. Agent DMC turned off removes the landing figure, the comments and the result line. After three misses in a row a practical next step stands under the line.
