// Snakescourge (Yig's Venom) — into your threat area, with surge if you are poisoned. Each of your non-weakness [[Item]]
// assets is treated as if its text box were blank. Forced: at the end of the round, discard it.
import {
  card,
  type CardScript,
  controlled,
  def,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";

export default {
  abilities: [
    {
      kind: "revelation",
      effects: [
        { op: "putInThreatArea" },
        {
          op: "chooseOne",
          options: [{ label: "Surge", condition: { poisoned: true }, effects: [{ op: "surge" }] }],
        },
      ],
    },
    { kind: "forced", trigger: "roundEnds", effects: [{ op: "discardSelf" }] },
  ],
  blanks(game: GameContext, cardId: InstId) {
    const c = card(game, cardId);
    if (c.zone !== ZONE.Threat || !c.controller) return [];
    return controlled(game, c.controller)
      .filter(
        (x) =>
          def(game, x.id).type === "asset" &&
          def(game, x.id).traits.includes("Item") &&
          !def(game, x.id).subtype,
      )
      .map((x) => x.id);
  },
} satisfies CardScript;
