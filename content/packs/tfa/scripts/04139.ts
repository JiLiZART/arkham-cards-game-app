// Strange Occurrences (Threads of Fate, act 3e) — while you are at any of "Ichtaca's destinations", the first treachery
// you draw from the encounter deck each round gains surge. Objective (the scenario's check): no clues left on each of
// them. Back, Uncovering the Conspiracy: Ichtaca to the investigator nearest her destination (04113).
import {
  type CardScript,
  currentRound,
  def,
  flags,
  type GameContext,
  inv,
  type ScriptRun,
} from "../../../../src/engine/api";
import { named } from "./04113";

export default {
  fns: {
    strangeOccurrence(game: GameContext, run: ScriptRun) {
      const who = run.ctx.inv;
      const drawn = run.ctx.card;
      if (!who || !drawn || def(game, drawn).type !== "treachery") return;
      const here = inv(game, who).location;
      if (!here || !named(game, "ichtacasDestinations").includes(here)) return;
      const first = `strangeOccurrences:${who}:${currentRound(game)}`;
      if (flags.named(game, first)) return;
      flags.setNamed(game, first, true);
      flags.surge.set(game, drawn, true);
    },
  },
} satisfies CardScript;
