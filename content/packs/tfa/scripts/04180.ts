// Canals of Tenochtitlán (The Boundary Beyond) — each enemy here gets +2 evade (data). While there is an exhausted enemy
// here, it gets −3 shroud.
import {
  card,
  type CardScript,
  enemiesAt,
  type GameContext,
  type InstId,
} from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, id: InstId) {
    if (card(game, id).zone !== "location") return [];
    return enemiesAt(game, id).some((e) => e.exhausted)
      ? [{ target: id, mod: { stat: "shroud" as const, value: -3 } }]
      : [];
  },
} satisfies CardScript;
