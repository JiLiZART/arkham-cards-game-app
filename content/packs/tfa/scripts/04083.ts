// Brood of Yig (Agents of Yig) — Hunter (data); +1 fight for each vengeance point in the victory display.
import { type CardScript, type GameContext, vengeanceInVictory } from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, cardId: string) {
    const n = vengeanceInVictory(game);
    return n ? [{ target: cardId, mod: { stat: "fight" as const, value: n } }] : [];
  },
} satisfies CardScript;
