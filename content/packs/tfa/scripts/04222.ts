// Vast Passages (K'n-yan) — as an additional cost for you to explore while here, check your supplies: if no investigator
// here has binoculars, you must spend 1 additional action.
import {
  card,
  type CardScript,
  checkCondition,
  type GameContext,
  type InstId,
  inv,
  type InvId,
} from "../../../../src/engine/api";

export default {
  extraActionCost(game: GameContext, id: InstId, i: InvId, designator: string) {
    if (designator !== "explore" || card(game, id).zone !== "location") return 0;
    if (inv(game, i).location !== id) return 0;
    const binoculars = checkCondition(
      game,
      { hasSupply: { supply: "binoculars", who: "atYourLocation" } },
      { you: i, source: id },
    );
    return binoculars ? 0 : 1;
  },
} satisfies CardScript;
