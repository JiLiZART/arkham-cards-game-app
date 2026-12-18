// Formless Spawn (Shattered Aeons) — Spawn - Nexus of N'kai and Massive are data; it cannot move (a `cannotMove` flag,
// data). +1 fight and +1 evade for each doom on each card in the Nexus of N'kai, the Nexus included.
import {
  cardIf,
  type CardScript,
  findByCode,
  type GameContext,
  type InstId,
  ZONE,
} from "../../../../src/engine/api";
import { doomIn } from "./04328";
import { NEXUS } from "./04314";

export default {
  modifiers: (game: GameContext, id: InstId) => {
    const nexus = findByCode(game, NEXUS, [ZONE.Location]);
    const n = nexus && cardIf(game, id)?.zone === ZONE.Enemy ? doomIn(game, nexus.id) : 0;
    return n
      ? [
          { target: id, mod: { stat: "fight" as const, value: n } },
          { target: id, mod: { stat: "evade" as const, value: n } },
        ]
      : [];
  },
} satisfies CardScript;
