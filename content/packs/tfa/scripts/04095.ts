// Brotherhood Cultist (Pnakotic Brotherhood) — Hunter (data); +1 fight and +1 evade for each doom on it. Forced: when
// you initiate an attack against it, 1 doom on it (before anything is committed).
import { card, type CardScript, type GameContext, type InstId } from "../../../../src/engine/api";

export default {
  abilities: [
    {
      kind: "forced",
      trigger: "attackInitiated",
      effects: [{ op: "placeTokens", on: "self", doom: 1 }],
    },
  ],
  modifiers(game: GameContext, cardId: InstId) {
    const n = card(game, cardId).doom;
    return n
      ? [
          { target: cardId, mod: { stat: "fight" as const, value: n } },
          { target: cardId, mod: { stat: "evade" as const, value: n } },
        ]
      : [];
  },
} satisfies CardScript;
