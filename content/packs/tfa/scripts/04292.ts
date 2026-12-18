// Bridge over N'kai (The Depths of Yoth) — +1 shroud for each vengeance point in the victory display.
import { type CardScript, type GameContext, vengeanceInVictory } from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, cardId: string) {
    const n = vengeanceInVictory(game);
    return n ? [{ target: cardId, mod: { stat: "shroud" as const, value: n } }] : [];
  },
} satisfies CardScript;
