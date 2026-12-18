// Lake Xochimilco (The Boundary Beyond) — Forced, after it enters play: each investigator here takes 1 direct horror
// (data). While you are investigating it with 3 or fewer remaining sanity, it gets −2 shroud. Here too the helpers the
// Tenochtitlán locations' shroud modifiers share.
import {
  card,
  type CardScript,
  currentTest,
  def,
  type GameContext,
  type InstId,
  inv,
  type InvId,
} from "../../../../src/engine/api";

/** the investigator investigating this location now, if any */
export function investigatorOf(game: GameContext, id: InstId): InvId | null {
  const t = currentTest(game);
  return t?.kind === "investigate" && t.target === id ? t.inv : null;
}

/** remaining health or sanity from the printed values (a modified one would read the modifiers being gathered) */
export function printedRemaining(game: GameContext, who: InvId, of: "health" | "sanity") {
  const i = inv(game, who);
  const printed = def(game, i.cardId)[of] ?? 0;
  return printed - (of === "health" ? i.damage : i.horror);
}

/** the location's own counter, for a modifier that reads its tokens */
export const resourcesOn = (game: GameContext, id: InstId) => card(game, id).resources;

export default {
  modifiers(game: GameContext, id: InstId) {
    const who = investigatorOf(game, id);
    return who && printedRemaining(game, who, "sanity") <= 3
      ? [{ target: id, mod: { stat: "shroud" as const, value: -2 } }]
      : [];
  },
} satisfies CardScript;
