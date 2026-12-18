// The Temple Warden (The Doom of Eztli, agenda 2) — +1 [per_investigator] doom threshold (data). Back, Catastrophic
// Ruin: each investigator who has not resigned is defeated (the scenario's script reads the defeat and the act).
import {
  activeInvs,
  type CardScript,
  defeatInvestigator,
  type GameContext,
  queue,
} from "../../../../src/engine/api";

export default {
  fns: {
    catastrophicRuin(game: GameContext) {
      queue(game, ...activeInvs(game).map((inv) => defeatInvestigator({ inv, by: "effect" })));
    },
  },
} satisfies CardScript;
