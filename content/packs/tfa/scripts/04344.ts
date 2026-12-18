// Turn Back Time (the scenario reference card): the token table's function, here so that Return to Turn Back Time,
// which plays with this card, finds it. [elder_thing]: 1 doom on your location (on a failure; Hard / Expert always).
import {
  type CardScript,
  type GameContext,
  inv,
  placeDoom,
  queue,
  type ScriptRun,
} from "../../../../src/engine/api";

export default {
  fns: {
    doomOnYourLocation(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      if (here) queue(game, placeDoom({ card: here, n: 1 }));
    },
  },
} satisfies CardScript;
