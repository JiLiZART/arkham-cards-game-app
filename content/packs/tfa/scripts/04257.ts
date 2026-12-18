// Keeper of the Great Library (The City of Archives) — once an investigator has remembered either of its two facts, it loses aloof and gains
// hunter.
import {
  card,
  type CardScript,
  type GameContext,
  type InstId,
  rememberedCount,
  ZONE,
} from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, id: InstId) {
    if (card(game, id).zone !== ZONE.Enemy) return [];
    if (!rememberedCount(game, ["foundTheProcess", "realizedWhatYearItIs"])) return [];
    return [
      { target: id, mod: { flag: "notAloof" as const } },
      { target: id, mod: { keyword: "hunter" as const } },
    ];
  },
} satisfies CardScript;
