// Canals of Tenochtitlán (The Boundary Beyond) — Forced, after it enters play: 4 resources on it; at the end of the
// round: 1 resource off it (data). It gets +1 shroud for each resource on it.
import { card, type CardScript, type GameContext, type InstId } from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, id: InstId) {
    const c = card(game, id);
    return c.zone === "location" && c.resources
      ? [{ target: id, mod: { stat: "shroud" as const, value: c.resources } }]
      : [];
  },
} satisfies CardScript;
