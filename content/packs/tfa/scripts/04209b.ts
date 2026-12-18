// The Winged Serpent (Heart of the Elders, Part 1: the back of act 1, Search for the Pattern) — Spawn: Mouth of K'n-yan.
// Alert, Hunter, Massive (data). Cannot be defeated (no printed health) and makes no attacks of opportunity (data).
// Forced, after a pillar token is placed on the Mouth of K'n-yan: it exhausts and does not ready in the upkeep phase
// this round (`wingedSerpentRests`, called by Opening the Maw's action, which places the pillars).
import {
  type CardScript,
  exhaust,
  flags,
  type GameContext,
  enemies,
} from "../../../../src/engine/api";

export const WINGED_SERPENT = "04209b";

export function wingedSerpentRests(game: GameContext) {
  for (const e of enemies(game).filter((x) => x.code === WINGED_SERPENT)) {
    exhaust(game, e.id);
    flags.noReady.set(game, e.id, true);
  }
}

export default {
  abilities: [
    {
      kind: "constant",
      modifiers: [{ flag: "noAttacksOfOpportunity", scope: "self" }],
    },
  ],
} satisfies CardScript;
