// Town Hall (Threads of Fate) — Downtown is connected to it (the scenario's connections). Forced, after you enter it
// with 4 or more cards in your hand: choose and discard cards until you have 3 (data: the condition).
import {
  type CardScript,
  type GameContext,
  inv,
  queue,
  resolveEffect,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  fns: {
    downToThree(game: GameContext, run: ScriptRun) {
      const over = inv(game, run.you).hand.length - 3;
      if (over > 0)
        queue(
          game,
          resolveEffect({
            effect: { op: "discardFromHand", amount: over },
            ctx: { ...run.ctx, you: run.you },
          }),
        );
    },
  },
} satisfies CardScript;
