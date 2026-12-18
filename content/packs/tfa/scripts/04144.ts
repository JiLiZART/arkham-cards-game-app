// The Secret Must Be Kept (Threads of Fate) — Peril (data). Test [willpower] (3): a failure deals 1 damage and 1 horror;
// for each act deck the investigators have completed, the test gets +1 difficulty and a failure +1 damage and +1 horror.
import {
  type CardScript,
  type GameContext,
  queue,
  resolveEffects,
  type ScriptRun,
} from "../../../../src/engine/api";
import { decksCompleted } from "./04113";

export default {
  fns: {
    theSecretMustBeKept(game: GameContext, run: ScriptRun) {
      const n = decksCompleted(game);
      queue(
        game,
        resolveEffects({
          effects: [
            {
              op: "skillTest",
              skill: "willpower",
              difficulty: 3 + n,
              onFail: [
                { op: "takeDamage", amount: 1 + n },
                { op: "takeHorror", amount: 1 + n },
              ],
            },
          ],
          ctx: { ...run.ctx, you: run.you, source: run.source },
        }),
      );
    },
  },
} satisfies CardScript;
