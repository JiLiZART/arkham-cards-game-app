// Moment of Doom (Turn Back Time, act 3) — the Relic of Ages gains an [action] (data, on this act, for the Relic's
// controller): test [willpower] or [intellect] (4); on a success a clue controlled by an investigator at your location
// turns to its doom side onto your location, then Yig takes 3 damage. Objective: Yig defeated (the scenario script).
// Its back, Yig's Fall, is R1.
import {
  activeInvs,
  addCounter,
  type CardScript,
  damageEnemy,
  emit,
  findByCode,
  type GameContext,
  inv,
  invName,
  placeDoom,
  queue,
  type ScriptRun,
  EVENT,
  ZONE,
} from "../../../../src/engine/api";
import { YIG } from "./04346";

export default {
  fns: {
    momentOfDoom(game: GameContext, run: ScriptRun) {
      const here = inv(game, run.you).location;
      const holders = activeInvs(game).filter(
        (i) => inv(game, i).location === here && inv(game, i).clues > 0,
      );
      if (here && holders.length) {
        const who = run.chooseInvestigator(holders, {
          text: "Whose clue turns to doom?",
          key: "clueToDoom",
        });
        addCounter(game, who, "clues", -1);
        emit(game, EVENT.Clues, `${invName(game, who)}'s clue turns to doom`, { inv: who });
        queue(game, placeDoom({ card: here, n: 1 }));
      }
      const yig = findByCode(game, YIG, [ZONE.Enemy]);
      if (yig)
        queue(game, damageEnemy({ enemy: yig.id, amount: 3, by: run.you, source: run.source }));
    },
  },
} satisfies CardScript;
