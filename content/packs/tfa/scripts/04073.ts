// Circuitous Trail (Rainforest) — as an additional cost to investigate or explore here, if no investigator here has a
// compass (campaign supplies), you spend 3 resources: without them the action is not offered.
import { type CardScript, checkCondition, type GameContext, inv } from "../../../../src/engine/api";

export default {
  extraResourceCost(game: GameContext, cardId: string, i: string, designator: string) {
    if (designator !== "investigate" && designator !== "explore") return 0;
    if (inv(game, i).location !== cardId) return 0;
    const compass = checkCondition(
      game,
      { hasSupply: { supply: "compass", who: "atYourLocation" } },
      { you: i },
    );
    return compass ? 0 : 3;
  },
} satisfies CardScript;
