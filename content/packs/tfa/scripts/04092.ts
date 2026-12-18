// Ill Omen (Forgotten Ruins) — Peril (data). Choose a location with at least 1 investigator: 1 doom on it, and each
// investigator there takes 1 horror.
import {
  activeInvs,
  type CardScript,
  type GameContext,
  inv,
  invsAt,
  queue,
  type ScriptRun,
  dealDamage,
  placeDoom,
} from "../../../../src/engine/api";

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "omen" }] }],
  fns: {
    omen(game: GameContext, run: ScriptRun) {
      const places = [...new Set(activeInvs(game).flatMap((i) => inv(game, i).location ?? []))];
      if (!places.length) return;
      const loc = run.chooseCard(places, { text: "Place 1 doom where?", key: "illOmen" });
      queue(
        game,
        placeDoom({ card: loc, n: 1 }),
        ...invsAt(game, loc).map((i) =>
          dealDamage({ inv: i, damage: 0, horror: 1, direct: false, source: run.source }),
        ),
      );
    },
  },
} satisfies CardScript;
