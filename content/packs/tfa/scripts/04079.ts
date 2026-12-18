// Boa Constrictor (Serpents) — Hunter (data). Forced: after it attacks you, your exhausted cards cannot ready during
// the next upkeep phase: each card you control that is exhausted then skips its next ready.
import {
  allCards,
  type CardScript,
  flags,
  type GameContext,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  abilities: [
    { kind: "forced", trigger: "enemyAttacked", effects: [{ op: "script", fn: "squeeze" }] },
  ],
  fns: {
    squeeze(game: GameContext, run: ScriptRun) {
      const who = run.ctx.inv ?? run.you;
      for (const c of allCards(game))
        if (c.controller === who && c.exhausted) flags.noReady.set(game, c.id, true);
    },
  },
} satisfies CardScript;
