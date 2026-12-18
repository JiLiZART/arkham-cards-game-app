// Timeline Destabilization (The Boundary Beyond) — Revelation: test [willpower] (1), +1 difficulty for each [[Ancient]]
// location in play; a failure: 1 damage and 1 horror, and it is shuffled into the exploration deck.
import {
  type CardScript,
  def,
  type GameContext,
  locations,
  queue,
  resolveEffects,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  abilities: [{ kind: "revelation", effects: [{ op: "script", fn: "destabilize" }] }],
  fns: {
    destabilize(game: GameContext, run: ScriptRun) {
      const ancient = locations(game).filter((l) =>
        def(game, l.id).traits.includes("Ancient"),
      ).length;
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "willpower",
              difficulty: 1 + ancient,
              onFail: [
                { op: "takeDamage", amount: 1 },
                { op: "takeHorror", amount: 1 },
                { op: "shuffleIntoExploration", card: "self" },
              ],
            },
          ],
          ctx: { ...run.ctx, you: run.you, source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
