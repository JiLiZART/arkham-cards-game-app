// Find the Relic (Threads of Fate, act 3a) — while the Relic of Ages is attached to a location, that location gets +2
// shroud. Objective (the scenario's check): the relic attached to a location with no clues left. Back, The Relic Is
// Found: the investigator nearest to it takes control of the relic; the "a/b" deck is done (04113).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { RELIC, storyAtLocation } from "./04113";

export default {
  modifiers(game: GameContext) {
    const at = storyAtLocation(game, RELIC);
    return at ? [{ target: at, mod: { stat: "shroud" as const, value: 2 } }] : [];
  },
} satisfies CardScript;
