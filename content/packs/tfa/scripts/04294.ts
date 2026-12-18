// Abandoned Site (The Depths of Yoth) — shroud X, X the current depth level (printed shroud 0 in cards.json).
import { type CardScript, type GameContext } from "../../../../src/engine/api";
import { depthOf } from "./04277";

export default {
  modifiers(game: GameContext, cardId: string) {
    const n = depthOf(game);
    return n ? [{ target: cardId, mod: { stat: "shroud" as const, value: n } }] : [];
  },
} satisfies CardScript;
