// Bright Canyon (The Depths of Yoth) — Forced: after you enter it poisoned, 1 damage (data). [action] With binoculars,
// discover 2 clues here (group limit once each depth level: the condition here).
import { type CardScript, flags, type GameContext } from "../../../../src/engine/api";
import { depthOf } from "./04277";

const used = (game: GameContext) => `brightCanyon:${depthOf(game)}`;

export default {
  conditions: {
    canyonUnused(game: GameContext) {
      return !flags.named(game, used(game));
    },
  },
  fns: {
    canyonUsed(game: GameContext) {
      flags.setNamed(game, used(game), true);
    },
  },
} satisfies CardScript;
