// Search for the Ruins (The Untamed Wilds, act 3a, Ichtaca leading the way) — each Eztli Guardian cannot attack or be
// attacked; the effects of each Arrows from the Trees are ignored (its script reads this act). Only the investigators at
// the Ruins of Eztli spend the clues (data). Back: (→R1).
import { activeInvs, type CardScript, enemies, type GameContext } from "../../../../src/engine/api";

export const EZTLI_GUARDIAN = "04086";

export default {
  modifiers(game: GameContext) {
    return [
      ...enemies(game)
        .filter((e) => e.code === EZTLI_GUARDIAN)
        .map((e) => ({ target: e.id, mod: { flag: "cannotMakeAttacks" as const } })),
      ...activeInvs(game).map((i) => ({
        target: i,
        mod: { flag: "cannotAttack" as const, filter: { code: EZTLI_GUARDIAN } },
      })),
    ];
  },
} satisfies CardScript;
