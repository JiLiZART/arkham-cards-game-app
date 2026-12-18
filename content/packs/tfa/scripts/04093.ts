// Ancestral Fear (Forgotten Ruins) — Peril, Surge (data). Place 1 doom on your location and discard it, or place it in
// the victory display (Vengeance 1).
import {
  type CardScript,
  type GameContext,
  inv,
  queue,
  type ScriptRun,
  placeDoom,
} from "../../../../src/engine/api";

export default {
  abilities: [
    {
      kind: "revelation",
      effects: [
        {
          op: "chooseOne",
          options: [
            { label: "Place 1 doom on your location", effects: [{ op: "script", fn: "doomHere" }] },
            {
              label: "Place Ancestral Fear in the victory display",
              effects: [{ op: "addSelfToVictory" }],
            },
          ],
        },
      ],
    },
  ],
  fns: {
    doomHere(game: GameContext, run: ScriptRun) {
      const loc = inv(game, run.you).location;
      if (loc) queue(game, placeDoom({ card: loc, n: 1 }));
    },
  },
} satisfies CardScript;
