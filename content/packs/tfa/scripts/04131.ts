// Alejandro's Prison (Threads of Fate, act 3c) — while Alejandro Vela is attached to a location, that location gets +2
// shroud. Objective (the scenario's check): Alejandro attached to a location with no clues left. Back, Alejandro Is
// Found: the investigator nearest to him takes control of him; the "c/d" deck is done (04113).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { ALEJANDRO, storyAtLocation } from "./04113";

export default {
  modifiers(game: GameContext) {
    const at = storyAtLocation(game, ALEJANDRO);
    return at ? [{ target: at, mod: { stat: "shroud" as const, value: 2 } }] : [];
  },
} satisfies CardScript;
