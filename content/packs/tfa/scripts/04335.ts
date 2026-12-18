// Valusia (Shattered Aeons) — its [action] (data, group limit once per game, `threeCultists` on 04314) heals 2 damage and
// 2 horror and sets its shroud to 0 for the rest of the game (`valusiaRestored`: a modifier taking the shroud to 0).
import { type CardScript, flags, type GameContext, type InstId } from "../../../../src/engine/api";

const RESTORED = "saValusiaRestored";

export default {
  fns: {
    valusiaRestored(game: GameContext) {
      flags.scenarioCounter.set(game, RESTORED, 1);
    },
  },
  modifiers: (game: GameContext, id: InstId) =>
    flags.scenarioCounter.get(game, RESTORED)
      ? [{ target: id, mod: { stat: "shroud" as const, value: -100 } }]
      : [],
} satisfies CardScript;
