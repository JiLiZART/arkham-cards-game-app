// Underground Ruins (The Doom of Eztli) — while an enemy is in it, it is considered to be in the victory display, for
// its Vengeance 1 (data). Forced, after an enemy in it leaves play: 1 doom on it (a defeat here; the Harbinger's
// vanishing places its own).
import {
  type CardScript,
  type GameContext,
  placeDoom,
  queue,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  fns: {
    enemyLeft(game: GameContext, run: ScriptRun) {
      if (run.ctx.from === run.source) queue(game, placeDoom({ card: run.source, n: 1 }));
    },
  },
} satisfies CardScript;
