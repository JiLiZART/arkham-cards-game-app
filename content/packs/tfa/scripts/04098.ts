// Fang of Yig (Yig's Venom) — Prey: poisoned investigator; Retaliate (data). While engaged with a poisoned investigator,
// that investigator cannot play cards or commit cards to skill tests.
import {
  card,
  type CardScript,
  type GameContext,
  type InstId,
  poisoned,
} from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, cardId: InstId) {
    const who = card(game, cardId).engagedWith;
    return who && poisoned(game, who)
      ? [{ target: who, mod: { flag: "cannotPlayOrCommit" as const } }]
      : [];
  },
} satisfies CardScript;
