// The Guarded Ruins (The Untamed Wilds, act 3a, having fought Ichtaca) — each Eztli Guardian gets +1 fight and +1
// evade; each Arrows from the Trees gains surge (its script reads this act). Only the investigators at the Ruins of
// Eztli spend the clues (data). Back: (→R2).
import { type CardScript, enemies, type GameContext } from "../../../../src/engine/api";
import { EZTLI_GUARDIAN } from "./04048";

export default {
  modifiers(game: GameContext) {
    return enemies(game)
      .filter((e) => e.code === EZTLI_GUARDIAN)
      .flatMap((e) => [
        { target: e.id, mod: { stat: "fight" as const, value: 1 } },
        { target: e.id, mod: { stat: "evade" as const, value: 1 } },
      ]);
  },
} satisfies CardScript;
