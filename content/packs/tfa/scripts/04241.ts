// Exploring Pnakotus (The City of Archives, act 1) — each copy of Yithian Observer gains aloof while this is the act. The rest of the
// card is data.
import {
  card,
  type CardScript,
  enemies,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";
import { OBSERVER } from "./04237";

export default {
  modifiers(game: GameContext, id: InstId) {
    if (card(game, id).zone !== ZONE.Act) return [];
    return enemies(game)
      .filter((e) => e.code === OBSERVER)
      .map((e) => ({ target: e.id, mod: { keyword: "aloof" as const } }));
  },
} satisfies CardScript;
