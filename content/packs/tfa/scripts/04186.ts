// Padma Amrita (The Boundary Beyond) — Alert, Retaliate, Hunter (data). While she is ready, clues cannot be discovered
// from each [[Ancient]] location. Forced, after she attacks you: 1 of your clues flipped to its doom side (onto the
// agenda), else 3 horror (`padmasEmbrace`, the reference card's).
import {
  card,
  type CardScript,
  def,
  type GameContext,
  type InstId,
  locations,
} from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, id: InstId) {
    const me = card(game, id);
    if (me.zone !== "enemy" || me.exhausted) return [];
    return locations(game)
      .filter((l) => def(game, l.id).traits.includes("Ancient"))
      .map((l) => ({ target: l.id, mod: { flag: "cannotDiscoverClues" as const } }));
  },
} satisfies CardScript;
