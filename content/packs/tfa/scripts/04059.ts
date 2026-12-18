// Escape the Ruins (The Doom of Eztli, act 3) — while there are 3 or more vengeance points in the victory display, each
// [[Serpent]] enemy gets +1 evade. Objective: each undefeated investigator has resigned (the scenario's script advances
// it once every investigator is out). Back, Avoiding Doom: R1 if an investigator resigned with the Relic of Ages under
// their control, else R3.
import {
  type CardScript,
  def,
  endScenario,
  enemies,
  flags,
  type GameContext,
  queue,
  turnOrder,
  vengeanceInVictory,
} from "../../../../src/engine/api";
import { RELIC } from "./04058";

/** an investigator resigned with the Relic of Ages under their control */
export const resignedWithRelic = (game: GameContext) =>
  turnOrder(game).some((i) => flags.resignedWith.get(game, i)?.includes(RELIC));

export default {
  modifiers(game: GameContext) {
    if (vengeanceInVictory(game) < 3) return [];
    return enemies(game)
      .filter((e) => def(game, e.id).traits.includes("Serpent"))
      .map((e) => ({ target: e.id, mod: { stat: "evade" as const, value: 1 } }));
  },
  fns: {
    avoidingDoom(game: GameContext) {
      queue(game, endScenario({ id: resignedWithRelic(game) ? "R1" : "R3" }));
    },
  },
} satisfies CardScript;
