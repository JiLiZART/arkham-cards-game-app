// City of the Great Race (The City of Archives, agenda 1) — investigators cannot put [[Item]] assets into play. Its
// back, The Replicator, is data: each investigator searches the top 9 cards of their deck for up to 2 Item assets.
import {
  activeInvs,
  card,
  type CardScript,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";

export default {
  modifiers(game: GameContext, id: InstId) {
    if (card(game, id).zone !== ZONE.Agenda) return [];
    return activeInvs(game).map((i) => ({
      target: i,
      mod: { flag: "cannotPlay" as const, filter: { type: "asset" as const, trait: "Item" } },
    }));
  },
} satisfies CardScript;
