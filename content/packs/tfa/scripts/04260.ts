// Yithian Presence (The City of Archives) — in your threat area: while a [[Yithian]] enemy is at your location, you
// cannot investigate it or trigger [action] abilities on encounter cards, this one's included. Its action (discard 2
// cards from your hand to discard it) is data.
import {
  card,
  type CardScript,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";
import { yithianHere } from "./04237";

export default {
  modifiers(game: GameContext, id: InstId) {
    const c = card(game, id);
    if (c.zone !== ZONE.Threat || !c.controller || !yithianHere(game, c.controller)) return [];
    return [
      { target: c.controller, mod: { flag: "cannotInvestigate" as const } },
      { target: c.controller, mod: { flag: "cannotUseEncounterActions" as const } },
    ];
  },
} satisfies CardScript;
