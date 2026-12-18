// The Doom of Eztli (the scenario reference card): the token table's condition and function, here so that Return to The
// Doom of Eztli, which plays with this card, finds them. [skull] −3 (−4) instead with doom on your location; [elder_thing]
// places 1 doom on your location (on a failure, Easy / Standard).
import {
  cardIf,
  type CardScript,
  type EffCtx,
  type GameContext,
  inv,
  invIf,
  queue,
  type ScriptRun,
  placeDoom,
} from "../../../../src/engine/api";

/** the location of the investigator testing (the context's), if any */
const yourLocation = (game: GameContext, you: string | null | undefined) =>
  (you && invIf(game, you)?.location) || null;

export default {
  conditions: {
    doomOnYourLocation(game: GameContext, ctx: EffCtx) {
      const loc = yourLocation(game, ctx.you);
      return !!loc && (cardIf(game, loc)?.doom ?? 0) > 0;
    },
  },
  fns: {
    doomOnYourLocation(game: GameContext, run: ScriptRun) {
      const loc = inv(game, run.you).location;
      if (loc) queue(game, placeDoom({ card: loc, n: 1 }));
    },
  },
} satisfies CardScript;
