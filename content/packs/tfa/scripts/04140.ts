// The Brotherhood Is Revealed (Threads of Fate, act 3e) — "Ichtaca's prey" each get +1 fight, +1 [per_investigator]
// health and +1 evade while at a location with no clues. Objective (the scenario's check): each of her prey out of play.
// Back, Close Call: Ichtaca to the investigator nearest the Black Cave, or to Maria DeSilva (04113).
import {
  cardIf,
  type CardScript,
  type GameContext,
  playerCount,
  ZONE,
} from "../../../../src/engine/api";
import { named } from "./04113";

export default {
  modifiers(game: GameContext) {
    return named(game, "ichtacasPrey").flatMap((id) => {
      const e = cardIf(game, id);
      const at = e?.zone === ZONE.Enemy && e.location ? cardIf(game, e.location) : undefined;
      if (!at || at.clues > 0) return [];
      return [
        { target: id, mod: { stat: "fight" as const, value: 1 } },
        { target: id, mod: { stat: "enemyHealth" as const, value: playerCount(game) } },
        { target: id, mod: { stat: "evade" as const, value: 1 } },
      ];
    });
  },
} satisfies CardScript;
