// Temples of Tenochtitlán (The Boundary Beyond) — Forced, after it enters play: each investigator here takes 1 direct
// damage (data). While you are investigating it with 3 or fewer remaining health, it gets −2 shroud.
import { type CardScript, type GameContext, type InstId } from "../../../../src/engine/api";
import { investigatorOf, printedRemaining } from "./04183";

export default {
  modifiers(game: GameContext, id: InstId) {
    const who = investigatorOf(game, id);
    return who && printedRemaining(game, who, "health") <= 3
      ? [{ target: id, mod: { stat: "shroud" as const, value: -2 } }]
      : [];
  },
} satisfies CardScript;
